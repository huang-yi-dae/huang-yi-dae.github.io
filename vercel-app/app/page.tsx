import HaloStage from "@/components/halo-stage";
import SilkScrollShell from "@/components/silk-scroll-shell";
import { getHalo } from "@/lib/halo";

export default function HomePage() {
  const { seal, nodes } = getHalo();
  return (
    <SilkScrollShell variant="halo">
      <HaloStage seal={seal} nodes={nodes} />
    </SilkScrollShell>
  );
}
