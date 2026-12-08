import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { LocalAuthenticatedUser } from "./_core/localAuth";

function createContext(accountType: LocalAuthenticatedUser["accountType"], role: LocalAuthenticatedUser["role"] = accountType === "admin" ? "admin" : "user"): TrpcContext {
  const user: LocalAuthenticatedUser = {
    id: 7,
    openId: "local:test-account",
    email: "test@example.com",
    name: "Test Account",
    loginMethod: "email-password",
    role,
    accountType,
    approvalStatus: "approved",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return { user, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] };
}

describe("role-specific marketplace authorization", () => {
  it("blocks providers from customer booking data", async () => {
    const caller = appRouter.createCaller(createContext("provider"));
    await expect(caller.marketplace.myBookings()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks customers from provider applications", async () => {
    const caller = appRouter.createCaller(createContext("user"));
    await expect(caller.marketplace.myApplication()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks provider accounts from creating customer job requests", async () => {
    const caller = appRouter.createCaller(createContext("provider"));
    await expect(caller.marketplace.createBooking({
      serviceKey: "starter-cleaning",
      scheduledFor: "2026-12-12T10:00",
      address: "123 Test Street, Karachi",
      notes: "",
      paymentMethod: "cash",
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("blocks non-admin account review even when called directly", async () => {
    const caller = appRouter.createCaller(createContext("user"));
    await expect(caller.admin.pendingAccounts()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("does not treat an SQL user mirror as an admin without an admin account role", async () => {
    const caller = appRouter.createCaller(createContext("user", "admin"));
    await expect(caller.admin.pendingAccounts()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
