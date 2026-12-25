---
title: "为什么绑定一个文件夹不算沙箱"
date: "2026.12"
category: "技术笔记"
lang: "zh"
share: true
tags:
  - Agent Sandboxes
  - Linux
series: "Agent 沙箱：Linux 底层"
episode: 1
---

# 为什么绑定一个文件夹不算沙箱

> 系列「Agent 沙箱：Linux 底层」（Agent Sandboxes: Linux Under the Hood）第 1 篇。原文发表于 2026-12-06（北京时间 17:52）：[X 帖子](https://x.com/Daekcmo/status/2129514367377129962) · [X 文章](https://x.com/i/article/2129492347423719424)。[封面图](https://pbs.twimg.com/media/HY2NdjQaQAE_y4w.jpg)。

## 系列开篇

从今天开始我会把我学习关于 Agent 当中关于沙箱相关的知识，暂定为「Agent沙箱:Linux底层」。其实也是跟风，一个经常看的博主在做这个系列的内容，但是我又有时候看不下去，所以就自己边学边写文章吧。

内容肯定会有 AI 的部分，不过我尽量减少一点吧。除了技术相关的、比如这篇文章里面提到的 WSL 特意提供的集成这些官方的不能出错的，其他的内容我还是手写吧。

Grok 写出来一版之后，整体的脉络还是蛮通顺的。不过问题其实和很多 AI 文章一样，就是很水，读完之后好像读了点什么，但是又什么没读一样。我觉得发出来也没什么意思，也没啥人看吧。就这样吧，算作这个系列的开头语？

## 挂载表与路径映射

我最开始对于这个的理解就是，把宿主机（比如我的 Windows）上面的文件夹映射到沙箱里面（比如 WSL2）。像是在 Windows 上面的 D:\ 到了 WSL2 上面就会变成 /mnt/d。

第一个问题是，WSL2 除了宿主机映射的路径还会有一些自己的路径，把这些加起来之后就变成了挂载表。挂载表决定了沙箱看到的文件系统具体有哪些路径，也会记录这些路径被挂上了哪些东西（也就是这个路径具体对应哪个磁盘之类的）。

你可以在 Linux 或 WSL2 里跑下面这个命令，看看自己的挂载表是什么样的：

```bash
mount
```

我在 WSL2 里面运行的结果如下，Grok 只从中挑选一些比较重要的，全部列出来的话有点太长了。

```markdown
none on /usr/lib/modules/6.6.87.2-microsoft-standard-WSL2 type overlay (rw,...)
none on /mnt/wsl type tmpfs (rw,relatime)
drivers on /usr/lib/wsl/drivers type 9p (ro,...)
/dev/sdd on / type ext4 (rw,relatime,...)
none on /mnt/wslg type tmpfs (rw,relatime)
/dev/sdd on /mnt/wslg/distro type ext4 (ro,...)
...
C:\ on /mnt/c type 9p (rw,...)
D:\ on /mnt/d type 9p (rw,...)
```

其中每一行都是一条挂载，里面包含四个部分：来源、挂载点路径、类型和选项。以第二行举例，`none` 表示没有对应某个真实磁盘设备，是内核直接创建的。on 是分隔符，紧接着的 `/mnt/wsl` 是挂载路径。type 也是分隔符，tmpfs 以及后面的部分感兴趣的可以自己问问 AI。

在 WSL2 里，Windows 的固定驱动器默认会被挂到 `/mnt/<盘符>`，比如结果的最后两行。这是 WSL 特意提供的集成，能够让进程直接通过这些路径看到 Windows 上的文件。

可以通过 `mount --bind` 命令在这张挂载表里面多添加一条“映射记录”：让两个路径看到同一份数据。

## 为什么还需要路径检查

第二个问题是，现在沙盒只能够看到这些路径，但是不是只能访问到这些路径。简单的一个例子是通过 `..` 或者符号链接来到上一级目录或者外面。

所以我们需要路径检查作为另外一层补充。常见做法是把用户给的路径用 `realpath` 解析成绝对路径，再看它是否以允许的前缀开头。这样可以挡住 `..` 或符号链接往外跳，也就是我们刚刚说的那个例子。

一个最小演示：

```bash
allowed="/home/you/data"
resolved=$(realpath "$user_path" 2>/dev/null)
if [[ "$resolved" == "$allowed"/* ]]; then
  echo "允许"
else
  echo "拒绝"
fi
```

当然还有其他的检查方式，不过在这里就不展开了。

## 总结

到目前为止，我们现在已经知道了挂载表——沙盒的文件系统以及路径检查——阻止沙盒跳出两个概念。这个地方需要注意的一点是，沙盒不能和宿主机共享挂载表，不然沙盒就能直接使用绝对路径碰到宿主机。

这篇文章就到这里了，下一篇可能会关于进程，也可能关于模型是怎么逃离沙箱的（我蛮感兴趣的嘞）。
