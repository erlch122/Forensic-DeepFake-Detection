// src/tests/unit/auth.test.js
import { loadUsers, saveUsers, hashPassword } from "../../auth";

beforeEach(() => {
  localStorage.clear();
});

describe("auth.js utilities", () => {
  test("loadUsers returns empty object when nothing saved", () => {
    expect(loadUsers()).toEqual({});
  });

  test("saveUsers stores and loadUsers retrieves the same object", () => {
    const users = {
      "john": { username: "John", passwordHash: "abc123", createdAt: 12345 },
    };
    saveUsers(users);
    const loaded = loadUsers();
    expect(loaded).toEqual(users);
  });

  test("hashPassword produces a consistent SHA-256 hex string", async () => {
    const pw = "mySecretPassword";
    const hash1 = await hashPassword(pw);
    const hash2 = await hashPassword(pw);

    // Both should be identical
    expect(hash1).toBe(hash2);
    // Should be a hex string 64 characters long (SHA-256 = 32 bytes = 64 hex chars)
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  test("loadUsers handles invalid JSON gracefully", () => {
    localStorage.setItem("users_db", "not-json");
    const loaded = loadUsers();
    expect(loaded).toEqual({});
  });
});

