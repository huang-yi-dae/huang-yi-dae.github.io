import { createFavoriteHandler } from "@/lib/api/favorite-handler";
import { currentUserId } from "@/lib/auth/session";
import { accountRepository } from "@/lib/database/account-repository";

const handler = createFavoriteHandler({
  getSession: async () => {
    const id = await currentUserId();
    return id ? { user: { id } } : null;
  },
  toggle: accountRepository.toggleFavorite
});

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  return handler(request, slug);
}

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const userId = await currentUserId();
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const favorited = userId ? await accountRepository.isFavorite(userId, slug) : false;
    return Response.json({ loggedIn: !!userId, favorited }, { headers });
  } catch {
    return Response.json({ error: "暂时无法读取收藏。" }, { status: 503, headers });
  }
}
