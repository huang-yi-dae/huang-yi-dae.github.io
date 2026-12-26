import { currentUserId } from "@/lib/auth/session";
import { authRepository } from "@/lib/database/auth-repository";

export const runtime = "nodejs";

export async function GET() {
  const id = await currentUserId();
  const user = id ? await authRepository.findById(id) : null;
  return Response.json({ user }, { headers: { "Cache-Control": "private, no-store" } });
}
