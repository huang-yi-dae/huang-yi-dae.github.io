import { describe, expect, it, vi } from "vitest";
import { returnPath } from "../lib/account-client";
import { accountRepository } from "../lib/database/account-repository";
import { memoryStore } from "../lib/database/in-memory-store";
import { createFavoriteHandler } from "../lib/api/favorite-handler";

describe("account navigation and state", () => {
  const origin = "https://example.test";
  const dest = (value: string) => returnPath("?next=" + encodeURIComponent(value), origin);
  it("keeps article anchors and parameters through sign-in", () => {
    const target = "/writing/test?from=writing#section-4";
    expect(dest(target)).toBe(target);
    expect(dest("/account/settings")).toBe("/account/settings");
  });
  it("only returns local paths", () => {
    for (const value of ["", "//outside.test", "/\\outside.test", "https://outside.test", "/x/..//outside.test", "other"]) {
      expect(dest(value)).toBe("/account");
    }
  });
  it("reads existing favorites for the current account only", async () => {
    vi.stubEnv("DATABASE_URL", "");
    try {
      expect(await accountRepository.isFavorite("u1", "post")).toBe(false);
      await accountRepository.toggleFavorite("u1", "post");
      expect(await accountRepository.isFavorite("u1", "post")).toBe(true);
      expect(await accountRepository.isFavorite("u2", "post")).toBe(false);
      await accountRepository.toggleFavorite("u1", "post");
      expect(await accountRepository.isFavorite("u1", "post")).toBe(false);
    } finally {
      memoryStore.favorites.delete("u1");
      vi.unstubAllEnvs();
    }
  });
  it("reports failed updates without falsely promising saved changes", async () => {
    const handler = createFavoriteHandler({
      getSession: async () => ({ user: { id: "u1" } }),
      toggle: async () => { throw new Error("unavailable"); }
    });
    const response = await handler(new Request(origin, { method: "POST" }), "post");
    expect(response.status).toBe(503);
  });
  it("does not spend the monthly change on a nickname edit", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const profile = { lastName: "陈", nickname: "风", handle: "bob" };
    try {
      await accountRepository.updateProfile("u1", profile);
      await accountRepository.updateProfile("u1", { ...profile, nickname: "山" });
      await accountRepository.updateProfile("u1", { ...profile, handle: "bob-1" });
      await expect(accountRepository.updateProfile("u1", profile)).rejects.toThrow("HANDLE_CHANGE_LIMIT");
      await expect(accountRepository.updateProfile("u2", { ...profile, handle: "bob-1" })).rejects.toThrow("HANDLE_TAKEN");
    } finally {
      memoryStore.profiles.delete("u1");
      vi.unstubAllEnvs();
    }
  });
});
