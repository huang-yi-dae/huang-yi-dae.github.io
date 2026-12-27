import { sceneResponse } from "@/lib/scene-response";

export const dynamic = "force-static";
export const revalidate = 3600;

export function GET() {
  return sceneResponse("home");
}
