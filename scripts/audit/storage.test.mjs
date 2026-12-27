// This suite uses a fresh in-memory PostgreSQL instance and never connects to Neon.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { authRepository as auth } from "../../vercel-app/lib/database/auth-repository";
import { accountRepository as account } from "../../vercel-app/lib/database/account-repository";

let sql;
vi.mock("@neondatabase/serverless", () => ({ neon: () => sql }));

it("reads the current profile and isolates saved articles using the shipped migrations", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  vi.stubEnv("DATABASE_URL", "local-test-only");
  // Preserve parameter binding and the result shape of the Neon tagged template.
  sql = async (parts, ...args) => {
    const query = parts.reduce((text, part, i) => text + "$" + i + part);
    return (await db.query(query, args)).rows;
  };
  try {
    const folder = fileURLToPath(new URL("../../vercel-app/db/migrations/", import.meta.url));
    for (const name of readdirSync(folder).filter(n => n.endsWith(".sql")).sort()) {
      await db.exec(readFileSync(folder + name, "utf8"));
    }
    const make = name => {
      const email = name + "@example.invalid";
      return auth.create({ email, emailLower: email, name, passwordHash: "unused-test-value" });
    };
    const a = await make("one"), b = await make("two");
    expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await auth.findById(a.id)).toEqual(a);
    const profile = { lastName: "测试", nickname: "星空", handle: "night_sky" };
    await account.updateProfile(a.id, profile);
    expect(await account.getProfile(a.id)).toEqual(profile);
    expect((await auth.findById(a.id))?.name).toBe(profile.nickname);
    await expect(account.updateProfile(a.id, { ...profile, handle: "too_soon" })).rejects.toThrow("HANDLE_CHANGE_LIMIT");
    await expect(account.updateProfile(b.id, profile)).rejects.toThrow("HANDLE_TAKEN");

    const slug = "agent-fundamentals";
    expect(await account.isFavorite(a.id, slug)).toBe(false);
    expect(await account.toggleFavorite(a.id, slug)).toEqual({ favorited: true });
    expect(await account.isFavorite(a.id, slug)).toBe(true);
    expect(await account.listFavorites(a.id)).toEqual([{ slug }]);
    expect(await account.isFavorite(b.id, slug)).toBe(false);
    expect(await account.listFavorites(b.id)).toEqual([]);
    expect(await account.toggleFavorite(a.id, slug)).toEqual({ favorited: false });
    expect(await account.listFavorites(a.id)).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
    await db.close();
  }
}, 30000);
