import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, bookings, providerApplications, serviceListings, users } from "../drizzle/schema";
import { ENV } from './_core/env';

// Close idle pool connections before the managed database's idle timeout.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({ uri, connectionLimit: 10, maxIdle: 5, idleTimeout: IDLE_TIMEOUT_MS });
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    Object.assign(pool, { [method]: async (...args: unknown[]) => {
      try { return await run(...args); }
      catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    } });
  }
  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = createDb(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      const normalized = user[field] ?? null;
      Object.assign(values, { [field]: normalized });
      updateSet[field] = normalized;
    }
  }
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  values.lastSignedIn ??= new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return rows[0];
}

export async function listListings(includeInactive = false) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(serviceListings).where(includeInactive ? undefined : eq(serviceListings.active, true)).orderBy(desc(serviceListings.createdAt)).limit(200);
}

export async function createListing(input: Omit<typeof serviceListings.$inferInsert, "id" | "createdAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(serviceListings).values(input);
  const rows = await db.select().from(serviceListings).where(eq(serviceListings.serviceKey, input.serviceKey)).limit(1);
  return rows[0];
}

export async function toggleListing(id: number, active: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(serviceListings).set({ active }).where(eq(serviceListings.id, id));
  const rows = await db.select().from(serviceListings).where(eq(serviceListings.id, id)).limit(1);
  return rows[0];
}

export async function findListingByKey(key: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(serviceListings).where(and(eq(serviceListings.serviceKey, key), eq(serviceListings.active, true))).limit(1);
  return rows[0];
}

export async function createBooking(input: typeof bookings.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(bookings).values(input);
  const rows = await db.select().from(bookings).where(eq(bookings.reference, input.reference)).limit(1);
  return rows[0];
}

export async function getCustomerBookings(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookings).where(eq(bookings.userId, userId)).orderBy(desc(bookings.createdAt)).limit(100);
}

export async function getProviderBookings(providerUserId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookings).where(eq(bookings.providerUserId, providerUserId)).orderBy(desc(bookings.createdAt)).limit(100);
}

export async function listBookings() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(200);
}

export async function reviewBooking(id: number, status: "accepted" | "rejected") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const result = await db.update(bookings).set({ status }).where(and(eq(bookings.id, id), eq(bookings.status, "pending")));
  const affectedRows = (result as unknown as [{ affectedRows?: number }])?.[0]?.affectedRows;
  if (affectedRows === 0) throw new Error("Only pending bookings can be accepted or rejected.");
  const rows = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  return rows[0];
}

export async function providerTransitionBooking(id: number, providerUserId: number, status: "accepted" | "completed") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const from = status === "accepted" ? "pending" : "accepted";
  const result = await db.update(bookings).set({ status }).where(and(
    eq(bookings.id, id), eq(bookings.providerUserId, providerUserId), eq(bookings.status, from),
  ));
  const affectedRows = (result as unknown as [{ affectedRows?: number }])?.[0]?.affectedRows;
  if (affectedRows === 0) throw new Error(status === "accepted" ? "Only your pending bookings can be accepted." : "Only your accepted bookings can be completed.");
  const rows = await db.select().from(bookings).where(and(eq(bookings.id, id), eq(bookings.providerUserId, providerUserId))).limit(1);
  if (!rows[0]) throw new Error("Booking not found for this provider.");
  return rows[0];
}

export async function setPaymentStatus(id: number, paymentStatus: "paid" | "refunded") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const current = await db.select({ status: bookings.status, paymentMethod: bookings.paymentMethod, paymentStatus: bookings.paymentStatus }).from(bookings).where(eq(bookings.id, id)).limit(1);
  const row = current[0];
  if (!row) throw new Error("Payment record not found.");
  if (paymentStatus === "paid" && (row.status !== "completed" || row.paymentMethod !== "cash" || row.paymentStatus !== "due")) throw new Error("A cash payment can be recorded only once after the job is completed.");
  if (paymentStatus === "refunded" && row.paymentStatus !== "paid") throw new Error("Only a previously recorded payment can be refunded.");
  const result = await db.update(bookings).set({ paymentStatus }).where(and(eq(bookings.id, id), eq(bookings.paymentStatus, row.paymentStatus)));
  const affectedRows = (result as unknown as [{ affectedRows?: number }])?.[0]?.affectedRows;
  if (affectedRows === 0) throw new Error("Payment status changed; refresh the ledger and try again.");
  const rows = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  return rows[0];
}

export async function submitProviderApplication(input: typeof providerApplications.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(providerApplications).values(input).onDuplicateKeyUpdate({ set: {
    name: input.name, email: input.email, phone: input.phone, city: input.city,
    category: input.category, experience: input.experience, about: input.about,
    status: "pending",
  } });
  const rows = await db.select().from(providerApplications).where(eq(providerApplications.userId, input.userId)).limit(1);
  return rows[0];
}

export async function getApplication(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(providerApplications).where(eq(providerApplications.userId, userId)).limit(1);
  return rows[0];
}

export async function getApprovedApplicationByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(providerApplications).where(and(
    eq(providerApplications.userId, userId), eq(providerApplications.status, "approved"),
  )).limit(1);
  return rows[0];
}

export async function listApplications() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(providerApplications).orderBy(desc(providerApplications.createdAt)).limit(200);
}

export async function setApplicationStatus(id: number, status: "approved" | "rejected") {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(providerApplications).set({ status }).where(eq(providerApplications.id, id));
  const rows = await db.select().from(providerApplications).where(eq(providerApplications.id, id)).limit(1);
  return rows[0];
}
