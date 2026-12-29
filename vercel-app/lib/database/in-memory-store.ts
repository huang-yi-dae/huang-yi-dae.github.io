export type MockUser = {
  id: string;
  email: string;
  emailLower: string;
  name: string;
  passwordHash: string;
};

export type MockProfile = {
  authUserId: string;
  lastName: string;
  nickname: string;
  handle: string;
  handleUpdatedAt?: Date;
};

export type MockVerification = {
  id: string;
  emailLower: string;
  purpose: string;
  code: string;
  attempts: number;
  expiresAt: number;
};

function createMemoryStore() {
  return {
    users: new Map<string, MockUser>(),
    usersByEmail: new Map<string, string>(),
    profiles: new Map<string, MockProfile>(),
    favorites: new Map<string, Set<string>>(),
    verifications: new Map<string, MockVerification>(),
    attempts: [] as Array<{ ip: string; emailLower?: string; kind: string; at: number }>,
  };
}

// Next may load the API routes and server components in separate module graphs.
// The local preview needs a single, process-local store shared by both.
const scope = globalThis as typeof globalThis & { daePreviewStore?: ReturnType<typeof createMemoryStore> };
export const memoryStore = scope.daePreviewStore ??= createMemoryStore();
