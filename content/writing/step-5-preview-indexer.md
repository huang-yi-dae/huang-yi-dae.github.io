---
title: "Step-5-Preview 技术解读：Indexer 的效率与精度权衡"
date: "2026-12-25"
category: "技术笔记"
lang: "zh"
share: true
---

本文主要介绍 Step-5-preview 中的稀疏注意力机制（Sparse GQA）， 从 Indexer 的基本工作原理出发， 讨论 StepFun 如何降低长上下文场景下的索引计算开销， 以及如何在索引颗粒度、计算效率和模型效果之间做取舍。

[TOC]

## 一、从稀疏注意力到 Indexer

随着上下文长度的增加，传统 Dense Attention 在 Prefill 阶段的注意力计算开销呈二次方增长；自回归 Decode 阶段，每生成一个 Token 的注意力计算开销则随历史上下文长度线性增长。为降低开销，一种思路是只让部分相关或重要的历史 Token 参与 Attention 计算。

### 1.1 BigBird：预定义稀疏连接

一种常见方式是 Sliding Window Attention（SWA），即每个 Query 只直接关注窗口内最近的若干 Token。它降低了单层注意力的计算量，但窗口之外的远距离历史信息无法通过该层直接访问，仍可能经过多层间接传递。

为了更好地保持和利用历史信息，BigBird 提出了一种结合 Local、Global 和 Random Attention 的稀疏注意力机制。

Local Attention 用于捕获局部信息，Global Attention 通过少量全局 Token 建立长距离的信息传递路径，而 Random Attention 则通过随机选择，让不同位置的 Token 能够更直接地交换信息。（图中每一行代表一个 Query，彩色格表示该 Query 可直接关注的 Key。）

![图 1｜BigBird 式稀疏连接（Decoder-only 简化示意）。横轴为 Key Token 位置，纵轴为 Query Token 位置；每个彩色格表示该 Query 可关注的 Key。蓝色为 Local，紫色为 Global，橙色为 Random；浅灰为未选中的历史位置，深灰为因果掩码禁止访问的未来位置。第 1、7 列仅为预设全局 Key 的示例，图中未展示全局 Query 的额外历史连接。](/article-assets/step-5-preview-indexer/07_bigbird_global_columns.png)

不过，这种选择方式存在一定的局限性：连接模式是预先设定的，无法根据当前 Query 与历史 Token 之间的相关性动态调整。

那么，能否在正式进行 Attention 计算之前，先低成本地估计历史 Token 的重要程度？

### 1.2 Quest：基于数值统计的动态选择

Quest 提出了一种无需重新训练模型、根据 Query 动态选择 KV Page 的推理方法，主要用于降低长上下文 Decode 时的 KV Cache 读取开销。

它将若干个历史 Token 的 Key 向量划分为一组， 记为一个 KV Page，并记录其中每个维度的最大值和最小值。计算 Page 重要性分数时，如果当前 Query 的某个维度为正数，就选该维度的最大值；如果为负数，则选最小值。随后将每个维度的 Query 值与所选极值相乘并求和，得到 Page 分数。

通过这种方式，可以在不读取全部历史 Key 的情况下，得到每个 Page 内最大点积的上界，并选择得分最高的若干 Page 进行 Attention 计算。

![图 2｜Quest 的 Page 分数上界计算。K1、K2、K3 为同一 KV Page 的三个 Key 向量，Q 为当前 Query；绿色边框标记根据 Q 各维度的正负号所选极值。第 1 维取 max=4，第 2 维取 min=−2，点积上界为 10，而实际最大点积为 6。示例为构造数据，并非实测。](/article-assets/step-5-preview-indexer/08_quest.png)

但由于各个维度的极值可能来自不同的 Token，这个上界与实际最大点积之间可能存在较大的差距，从而影响最终的选择结果。

### 1.3 DeepSeek DSA：可学习的 Indexer

与采用数值统计方法估计相关性不同，DeepSeek V3.2 引入了一个可训练的轻量级索引模块——Lightning Indexer。训练时，Indexer 通过 KL 散度损失学习逼近由主注意力各 Head 聚合而成的 Token 重要性分布，从而学习哪些 Token 更值得保留。

对于当前 Token，Indexer 根据其 Hidden State 生成多个 Index Query 及对应的权重（每个 Index Query 对应一个 Indexer Head）；对于每个历史 Token，则生成一个由所有 Indexer Head 共享的 Index Key。Indexer 的 Q、K 属于独立的索引路径，与主注意力的 Q、K 不同。

不同 Indexer Head 分别计算 Index Query 与 Index Key 的点积，再经过 ReLU 和加权求和，最终为当前 Query 与每个历史 Token 得到一个 Index Score。DeepSeek V3.2 从因果可见的上下文中最多选择 2048 个得分最高的 Token；在 MLA 的 MQA 计算模式下，主注意力的所有 Query Head 共享这份选择结果。

![图 3｜DeepSeek DSA 的 Lightning Indexer 打分流程。t 表示当前 Query Token 的位置，s 表示历史 Token 的位置，h 表示 Indexer Head；qₜ,ₕ 为 Index Query，kₛ 为各 Indexer Head 共享的 Index Key，wₜ,ₕ 为对应权重，Iₜ,ₛ 为聚合后的索引分数。ReLU 为激活函数；Top-k 根据分数选出历史 Token，交给主 Attention。蓝色表示 Query/主注意力路径，绿色表示历史 Key/选择路径，黄色为打分聚合。](/article-assets/step-5-preview-indexer/09_dsa.png)

由于 Indexer 的打分头数较少、打分向量维度较低且可以采用 FP8 计算，单次相关性打分通常比主 Attention 的完整计算更轻量。然而，Indexer 仍需扫描整个因果可见的历史上下文。

当上下文长度为 N、选择预算 k 固定时，仅考虑打分及注意力核心计算，Indexer 在 Prefill 阶段的计算复杂度为 `O(N^2)`，而稀疏主 Attention 为 `O(Nk)`；Decode 单步则分别为 `O(N)` 和 `O(k)`（此处省略固定的头数、维度、投影和 Top-k 等开销）。

因此，随着上下文增长，Indexer 仍可能成为新的性能瓶颈。

![图 4｜DeepSeek V3.2 单层 Decode 延迟随上下文长度变化。横轴为上下文 Token 数量（K 表示千级 Token），纵轴为单层各 Kernel 延迟（ms）；绿色为 Indexer Scan，橙色为 Top-k 选择，蓝色为 Sparse Attention。数据为 Dilbaz 等（2026）Multi-layer Indexer Fig. 1(a) 图中近似读数重绘；H100、单请求、独立 Kernel 测时，非端到端延迟或 StepFun 实测。](/article-assets/step-5-preview-indexer/10_dsa_indexer_latency.png)

例如，上图在 128K 上下文时，Indexer Scan 约需 1.28 ms，而稀疏主 Attention 约需 0.52 ms。StepFun 官方博客的 Sparse GQA 部分也指出了这类瓶颈，并在 Fig. 3 中分析不同 Block Size 和 Token Budget 的索引开销与主路径延迟。这正是下文讨论 StepFun 设计取舍的出发点。

## 二、Step-5-Preview：Sparse GQA

### 2.1 降低 Indexer 开销的两种方案

Step-5-Preview 在 Gated SWA 与 Sparse GQA 层之间采用 3:1 的交错设计。对于负责全局信息检索的 Sparse GQA 层，为缓解长上下文下的索引瓶颈，StepFun 考虑了两种优化方案：

- 让不同的 GQA Group 共享 Indexer。
- 将多个相邻历史 Token 的 Index Key 压缩成一个 Block 表征，减少索引对象的数量。

### 2.2 为什么不在不同 KV Group 之间共享 Indexer？

不同于 DeepSeek V3.2 采用的 MLA，Step-5-Preview 的 Sparse Attention 建立在 GQA 架构之上。

在 GQA 中，不同 KV Group 拥有独立的 K、V 投影矩阵，而组内多个 Query Head 共享同一份 KV。

StepFun 将 Indexer 同样划分为多个 Group，并与主注意力机制中的 KV Group 一一对应。不同 Indexer Group 共享 Index Key，但拥有各自独立的 Index Query 和 Weight，并在组内完成分数聚合与 Top-k 选择。

![图 5｜Step-5-Preview Sparse GQA 的分组关系。Shared Block Index Keys 是整层共享的压缩索引键；每组 Q1–Q4 表示 4 个独立 Index Query Head，经组内加权聚合与 Top-k 后，为该组 16 个主注意力 Query Head 提供一份 Block 选择结果。4 个 Group 共 16 个 Indexer Head、64 个主注意力 Query Head、4 个主 KV Head。蓝色为 Index Query，绿色为共享 Index Key，黄色为组内选择，灰色为主注意力组。配置来源：官方推理实现（见参考资料中的模型源码）。](/article-assets/step-5-preview-indexer/01_sparse_gqa_groups.png)

如果进一步让不同 Group 共享同一份 Top-k 结果，就有机会减少独立的索引路径与选择开销。但如果保留全部 Indexer Head，仅在打分后合并分数，点积打分的总次数不会因此减少。跨组共享还会带来以下问题。

首先，不同 KV Group 可能关注不同的上下文信息。为了保留各组原本需要的信息，可能需要扩大共享的 Token Budget，从而增加主注意力的计算量和 KV Cache 的读取量。

其次，在 Tensor Parallelism 场景下，可以按 KV Group 划分或复制相关参数与缓存，让各 GPU 根据本地组的索引结果完成注意力计算。如果采用跨组聚合分数的共享方案，则可能引入额外的 GPU 通信与同步等待。这里并非所有共享方案都必然需要 All-Reduce，具体开销取决于并行布局。

StepFun 官方消融实验发现，跨组共享会影响模型质量以及 GQA 的并行适配性，因此最终保留了各组独立的索引选择机制。

### 2.3 从 Token-level 到 Block-level

既然不减少独立 Indexer Group 的数目，那么就可以从另一个维度入手：减少每个 Indexer 需要处理的历史对象数量。

DeepSeek DSA 采用 Token-level Indexing，每一个历史 Token 都有对应的 Index Key。而 StepFun 将每 8 个相邻 Token 的 Index Key 压缩成一个 Block Index Key。

![图 6｜Token-level 与 Block-level 索引粒度比较。蓝色方格中的 1–24 为历史 Token 位置；绿色框为相邻 8 个 Token 的压缩索引表征。B 表示 Block Size，B=8 时打分对象从 24 个减至 3 个；在 Indexer Head 数量和向量维度不变的情况下，每个 Head 的点积打分次数为原来的 1/8。示例不包含当前 Block。](/article-assets/step-5-preview-indexer/02_token_to_block.png)

通过这种方式，在相同上下文长度、Indexer Head 数量与打分维度下，历史索引对象数量及核心点积打分量约降至原来的 1/8。官方博客指出，这种压缩也降低了 Top-k 的选择开销；但 1/8 不是整个模型端到端延迟的比例。

需要注意的是，压缩仅发生在 Indexer 路径中。主注意力仍然使用被选中 Block 中原始、未压缩的 K、V。此外，当前 Query 所在 Block 内因果可见的 Token 无须经过筛选，直接参与主注意力计算。

例如当前处于第 28 个 Token 时，前 24 个 Token 属于三个已完成的历史 Block，需要经过 Indexer 选择；第 25 至 28 个 Token 则直接参与主注意力。即使当前 Block 恰好填满，该 Query 仍直接关注当前 Block 内的因果可见位置。

### 2.4 如何压缩 Block Index Key？

StepFun 采用了一种可学习的逐维度加权池化机制（Channel-wise Softmax Pooling）。

对于每个历史 Token，通过 Hidden State 生成 Index Key 向量和压缩权重 logits 向量：

![图 7｜Index Key 与压缩权重的生成公式。xᵢ 为第 i 个 Token 的 Hidden State，Wᴷ、Wᶻ 为可学习的投影矩阵，kᵢ 为 Index Key，zᵢ 为逐维度压缩权重 logits。公式仅展示线性投影，省略实际实现中的归一化、位置编码等处理。](/article-assets/step-5-preview-indexer/03_key_and_logits.png)

随后，在 Block 内沿 Token 维度执行 Softmax，并对每个维度分别加权求和：

![图 8｜Block Index Key 的逐维度 Softmax 池化公式。b 表示 Block，d 表示向量维度，i、j 表示 Block 内 Token 的局部编号，B 表示 Block 中 Token 数量（此处为 8）；zᵢ,ᵈ 为对应的权重 logits，kᵢ,ᵈ 为 Index Key 的第 d 维，k̄ᵦ,ᵈ 为压缩结果。分母在同一维度上对 B 个 Token 归一化。](/article-assets/step-5-preview-indexer/04_channelwise_pooling.png)

由于不同 Token 在不同特征维度上的重要性可能不同，这种方式能够有选择地保留各 Token 在特定维度上的信息，缓解直接平均造成的信息损失。

同时，这一压缩过程与当前 Query 无关，因此压缩后的 Block Index Key 可以提前计算并缓存，供后续多个 Query 和不同 Indexer Group 重复使用。

### 2.5 Block Size 与 Token Budget 的权衡

增大 Block Size 虽然能够降低 Indexer 的开销，但也会降低索引选择的精细程度。

例如，一个 Block 内可能只有少数 Token 与当前 Query 高度相关，而选择整个 Block 会同时引入其他相关性较低的 Token，占用有限的 Token Budget。

为此，StepFun 在增大 Block Size 的同时，也扩大了 Token Budget。

![图 9｜Block Size 与 Token Budget 的取舍。B 为每个 Block 包含的 Token 数量，k 为选中的历史 Token 预算；灰色为 B=1、k=2048 的基准，绿色为 B=8、k=4096 的最终方案。79.09%、78.06% 是 StepFun 官方 Fig. 3 报告的 Token Coverage；1/8 是理论索引点积打分量之比，2× 为 Token 预算之比，−1.03 为覆盖率下降的百分点数。](/article-assets/step-5-preview-indexer/05_coverage_tradeoff.png)

最终，Step-5-Preview 选择了 Block Size 为 8、Token Budget 为 4096 的配置，即每组 Indexer 最多选择 512 个历史 Block。

StepFun 的官方实验报告指出，随着上下文长度增加，估算的索引节省能够抵消扩大 Token Budget 带来的额外主路径成本，同时保持接近逐 Token 选择的覆盖率。该结论来自特定配置的消融实验，并非所有硬件与序列长度下的固定延迟收益。

### 2.6 进一步提高 GPU 利用率

稀疏注意力还有一个工程层面的问题：不同 Query Token 选择的历史 Block 不完全相同，导致注意力计算较为零散，难以充分利用 GPU 的并行计算能力。

考虑到相邻 Query Token 的语义通常具有一定的连续性，它们选中的历史 Block 往往存在较大程度的重叠。

因此，在 Prefill 阶段，StepFun 将相邻 Query 的 Top-k 结果取并集，并将存在重叠的计算任务组织在一起。

![图 10｜相邻 Query 的 Top-k 并集。数字 1–8 为历史 Block 编号；蓝色表示各 Query 独立选中的 Block，绿色表示联合加载范围，灰色为未选中的 Block。示例中两个 Query 各选 4 块，重叠 3 块，并集共 5 块；理想情况下可复用其中重叠的 KV，每个 Query 仍用自身 Mask。示例为构造数据，不是实测读取量。](/article-assets/step-5-preview-indexer/06_topk_union.png)

这种方式一方面有利于减少 KV 数据的重复读取，另一方面也能够将零散的小规模计算组织成更大的计算任务，提高 GPU 的数据复用率和计算资源利用率。在 SGLang 的实现中，合并后的计算仍使用每个 Query 自己的 Mask，保留原有的索引选择与因果约束；并集大小表示共同的数据加载范围，并非实际 HBM 读取量的保证。

## 三、总结

总结一下，StepFun 提出 Sparse GQA，主要是为了缓解 DSA 中随着上下文长度增加，Indexer 开销可能逐渐超过主注意力计算开销的问题。

其核心思路是将相邻 Token 的 Index Key 压缩为一个 Block 表征，从而减少 Indexer 需要打分的对象数量。与此同时，考虑到 GQA 中不同 KV Group 对上下文信息的关注存在差异，StepFun 保留了各组独立的索引选择机制。

最后，通过消融实验衡量不同 Block Size 和 Token Budget 对索引开销、主注意力计算量及模型效果的影响，在三者之间取得平衡。

## 四、参考资料

- [Big Bird: Transformers for Longer Sequences](https://arxiv.org/abs/2007.14062)
- [QUEST: Query-Aware Sparsity for Efficient Long-Context LLM Inference](https://arxiv.org/abs/2406.10774)
- [DeepSeek-V3.2: Pushing the Frontier of Open Large Language Models](https://arxiv.org/abs/2512.02556)
- [Multi-layer Indexer: Overlapping Selection and Attention in DeepSeek Sparse Attention](https://arxiv.org/abs/2611.03768)（Fig. 1(a)：DSA 的 Decode 延迟分解）
- [Inside Step 5 Preview — Sparse GQA](https://platform.stepfun.com/blog/inside-step-5-preview?utm_source=chatgpt.com)：架构设计及消融实验。
- [Step-5-Preview — inference/kernel.py](https://huggingface.co/stepfun-ai/Step-5-Preview/blob/main/inference/kernel.py?utm_source=chatgpt.com)：Index Key 压缩与索引计算的具体实现。
- [Step-5-Preview — inference/model.py](https://huggingface.co/stepfun-ai/Step-5-Preview/blob/main/inference/model.py)：Indexer 与 KV Group 的分组配置。
- [SGLang — Step 5 Preview Day-0 Support](https://www.sglang.io/blog/step-5-preview-day0-support)：稀疏 Prefill、Decode 及逐 Query Mask 的实现说明。
