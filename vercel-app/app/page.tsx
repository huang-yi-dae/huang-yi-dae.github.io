import HaloStage from "@/components/halo-stage";
import { getHalo } from "@/lib/halo";

export default function HomePage() {
  const { seal, nodes } = getHalo();
  return (
    <main>
      <HaloStage seal={seal} nodes={nodes} />
    </main>
  );
}
