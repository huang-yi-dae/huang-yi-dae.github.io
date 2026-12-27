import { sceneResponse } from "@/lib/scene-response";

export const dynamic = "force-static";

export function GET() {
  return sceneResponse("projects");
}
