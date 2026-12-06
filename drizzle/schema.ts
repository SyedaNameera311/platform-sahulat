import { boolean, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/** Core account table backed by the platform's verified Manus OAuth identity. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const providerApplications = mysqlTable("provider_applications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  category: varchar("category", { length: 120 }).notNull(),
  experience: varchar("experience", { length: 60 }).notNull(),
  about: text("about").notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const serviceListings = mysqlTable("service_listings", {
  id: int("id").autoincrement().primaryKey(),
  serviceKey: varchar("serviceKey", { length: 80 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  category: varchar("category", { length: 120 }).notNull(),
  provider: varchar("provider", { length: 160 }).notNull(),
  providerUserId: int("providerUserId"),
  city: varchar("city", { length: 100 }).notNull(),
  price: int("price").notNull(),
  duration: varchar("duration", { length: 60 }).notNull(),
  rating: varchar("rating", { length: 12 }).notNull().default("5.0"),
  reviews: int("reviews").notNull().default(0),
  description: text("description").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const bookings = mysqlTable("bookings", {
  id: int("id").autoincrement().primaryKey(),
  reference: varchar("reference", { length: 24 }).notNull().unique(),
  userId: int("userId").notNull(),
  serviceKey: varchar("serviceKey", { length: 80 }).notNull(),
  serviceName: varchar("serviceName", { length: 180 }).notNull(),
  category: varchar("category", { length: 120 }).notNull(),
  providerName: varchar("providerName", { length: 160 }).notNull(),
  providerUserId: int("providerUserId"),
  city: varchar("city", { length: 100 }).notNull(),
  amount: int("amount").notNull(),
  scheduledFor: varchar("scheduledFor", { length: 40 }).notNull(),
  address: text("address").notNull(),
  notes: text("notes").notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "rejected", "completed"]).default("pending").notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["cash", "online"]).default("cash").notNull(),
  paymentStatus: mysqlEnum("paymentStatus", ["due", "paid", "refunded"]).default("due").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type ProviderApplication = typeof providerApplications.$inferSelect;
export type ServiceListing = typeof serviceListings.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
