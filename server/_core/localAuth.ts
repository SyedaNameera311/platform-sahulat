import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Express, Request, Response } from "express";
import { MongoClient, ObjectId } from "mongodb";
import nodemailer, { type Transporter } from "nodemailer";
import { parse as parseCookies } from "cookie";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";

const scrypt = promisify(scryptCallback);
const COOKIE = "sahulat_session";
const SESSION_MS = 1000 * 60 * 60 * 24 * 14;
const RESET_MS = 1000 * 60 * 30;
const RESET_COOLDOWN_MS = 60_000;
const RESET_APP_URL = (req: Request, path: string) => {
  const origin = req.get("origin");
  const requestOrigin = `${req.protocol}://${req.get("host")}`;
  const safeOrigin = origin && new URL(origin).host === req.get("host") ? origin : requestOrigin;
  return `${safeOrigin}${path}`;
};

type Account = {
  _id?: ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  role: "user" | "admin";
  createdAt: Date;
  updatedAt: Date;
  resetRequestedAt?: Date;
};

let mongoClient: MongoClient | undefined;
let mailer: Transporter | undefined;
const resetRate = new Map<string, number>();

function config(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Required application configuration is missing: ${name}`);
  return value;
}

export async function accounts() {
  if (!process.env.MONGODB_URI) throw new Error("MongoDB is not configured");
  if (!mongoClient) {
    mongoClient = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await mongoClient.connect();
  }
  return mongoClient.db().collection<Account>("sahulat_accounts");
}

function getMailer() {
  if (!mailer) {
    const port = Number(config("SMTP_PORT"));
    mailer = nodemailer.createTransport({
      host: config("SMTP_HOST"), port,
      secure: port === 465,
      auth: { user: config("SMTP_USER"), pass: config("SMTP_PASSWORD") },
      requireTLS: port === 587,
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
  }
  return mailer;
}

export async function sendTransactionalMail(to: string, subject: string, html: string, text: string) {
  return getMailer().sendMail({ from: config("MAIL_FROM"), to, subject, html, text });
}

function cookieOptions(req: Request) {
  return { ...getSessionCookieOptions(req), sameSite: "none" as const, secure: true, httpOnly: true, path: "/" as const };
}

function encode(value: object) { return Buffer.from(JSON.stringify(value)).toString("base64url"); }
function signSession(openId: string) {
  const now = Date.now();
  const body = encode({ sub: openId, iat: now, exp: now + SESSION_MS });
  const mac = createHmac("sha256", config("APP_SESSION_SECRET")).update(body).digest("base64url");
  return `${body}.${mac}`;
}
function verifySession(token: string): string | null {
  const [body, supplied] = token.split(".");
  if (!body || !supplied) return null;
  const expected = createHmac("sha256", config("APP_SESSION_SECRET")).update(body).digest();
  let actual: Buffer;
  try { actual = Buffer.from(supplied, "base64url"); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return typeof parsed.sub === "string" && typeof parsed.exp === "number" && parsed.exp > Date.now() ? parsed.sub : null;
  } catch { return null; }
}

export async function authenticateLocalRequest(req: Request) {
  let token = parseCookies(req.headers.cookie ?? "")[COOKIE];
  const authHeader = req.headers.authorization;
  if (!token && authHeader?.startsWith("Bearer ")) token = authHeader.slice(7);
  if (!token) return null;
  const openId = verifySession(token);
  if (!openId) return null;
  return db.getUserByOpenId(openId) ?? null;
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
async function verifyPassword(password: string, stored: string) {
  const [scheme, saltText, hashText] = stored.split("$");
  if (scheme !== "scrypt" || !saltText || !hashText) return false;
  const expected = Buffer.from(hashText, "base64url");
  const actual = await scrypt(password, Buffer.from(saltText, "base64url"), expected.length) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function upsertAccountMirror(account: Account) {
  if (!account._id) throw new Error("Account identifier missing");
  const openId = `local:${account._id.toHexString()}`;
  await db.upsertUser({ openId, name: account.name, email: account.email, loginMethod: "email-password", role: account.role, lastSignedIn: new Date() });
  const user = await db.getUserByOpenId(openId);
  if (!user) throw new Error("Account profile synchronization failed");
  return { user, token: signSession(openId) };
}

function setSession(res: Response, token: string, req: Request) {
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MS });
}

function clientIp(req: Request) { return req.ip || req.socket.remoteAddress || "unknown"; }
function validPassword(password: unknown): password is string { return typeof password === "string" && password.length >= 12 && password.length <= 200; }
function validEmail(email: unknown): email is string { return typeof email === "string" && email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function escapeHtml(value: string) { return value.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch] || ch)); }

export async function ensureInitialAdmin() {
  const email = config("ADMIN_EMAIL").toLowerCase();
  const collection = await accounts();
  let account = await collection.findOne({ email });
  if (!account) {
    const initialPassword = config("ADMIN_INITIAL_PASSWORD");
    if (!validPassword(initialPassword)) throw new Error("Initial admin password must be at least 12 characters");
    const now = new Date();
    const result = await collection.insertOne({ email, name: "Sahulat Admin", passwordHash: await hashPassword(initialPassword), role: "admin", createdAt: now, updatedAt: now });
    account = await collection.findOne({ _id: result.insertedId });
  } else if (account.role !== "admin") {
    await collection.updateOne({ _id: account._id }, { $set: { role: "admin", updatedAt: new Date() } });
    account = await collection.findOne({ _id: account._id });
  }
  if (account) await upsertAccountMirror(account);
}

const authLimiter = new Map<string, { count: number; expires: number }>();
function allowed(req: Request, bucket: string, limit = 8) {
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  const record = authLimiter.get(key);
  if (!record || record.expires < now) { authLimiter.set(key, { count: 1, expires: now + 60_000 }); return true; }
  record.count++;
  return record.count <= limit;
}

export function registerLocalAuthRoutes(app: Express) {
  app.post("/api/auth/register", async (req, res) => {
    try {
      if (!allowed(req, "register", 5)) return res.status(429).json({ error: "Too many attempts. Try again in a minute." });
      const { name, email: rawEmail, password } = req.body || {};
      const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
      if (typeof name !== "string" || name.trim().length < 2 || name.length > 160 || !validEmail(email) || !validPassword(password)) return res.status(400).json({ error: "Enter your name, a valid email and a password of at least 12 characters." });
      const collection = await accounts();
      const result = await collection.updateOne({ email }, { $setOnInsert: { email, name: name.trim(), passwordHash: await hashPassword(password), role: "user", createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
      if (!result.upsertedId) return res.status(409).json({ error: "An account with that email already exists." });
      const account = await collection.findOne({ _id: result.upsertedId });
      if (!account?._id) throw new Error("Could not load new account");
      const { user, token } = await upsertAccountMirror(account as Account & { _id: ObjectId });
      setSession(res, token, req);
      const adminEmail = process.env.ADMIN_EMAIL;
      if (adminEmail) void sendTransactionalMail(adminEmail, "New Sahulat account", `<p>A new Sahulat account was created for ${escapeHtml(email)}.</p>`, `A new Sahulat account was created for ${email}.`).catch(error => console.error("[Mail] Admin signup notification failed:", error instanceof Error ? error.message : "unknown"));
      res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
      console.error("[Auth] Registration failed:", error instanceof Error ? error.message : "unknown");
      res.status(500).json({ error: "We couldn't create your account. Check server configuration and try again." });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      if (!allowed(req, "login", 10)) return res.status(429).json({ error: "Too many attempts. Try again in a minute." });
      const rawEmail = req.body?.email;
      const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
      const password = req.body?.password;
      if (!validEmail(email) || typeof password !== "string" || password.length > 200) return res.status(400).json({ error: "Enter a valid email and password." });
      const collection = await accounts();
      const account = await collection.findOne({ email });
      if (!account || !(await verifyPassword(password, account.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
      await collection.updateOne({ _id: account._id }, { $set: { updatedAt: new Date() } });
      if (!account._id) throw new Error("Account identifier missing");
      const { user, token } = await upsertAccountMirror(account as Account & { _id: ObjectId });
      setSession(res, token, req);
      res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
      console.error("[Auth] Login failed:", error instanceof Error ? error.message : "unknown");
      res.status(500).json({ error: "Sign-in is temporarily unavailable." });
    }
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie(COOKIE, { httpOnly: true, secure: true, sameSite: "none", path: "/" });
    res.json({ success: true });
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    const generic = { message: "If an account exists for that email, a password reset link has been sent." };
    try {
      if (!allowed(req, "reset", 5)) return res.status(429).json({ error: "Too many requests. Wait a minute and try again." });
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      if (!validEmail(email)) return res.status(200).json(generic);
      const collection = await accounts();
      const account = await collection.findOne({ email });
      const now = Date.now();
      if (!account || (account.resetRequestedAt && now - account.resetRequestedAt.getTime() < RESET_COOLDOWN_MS)) return res.status(200).json(generic);
      const rawToken = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      await collection.updateOne({ _id: account._id }, { $set: { resetTokenHash: tokenHash, resetExpiresAt: new Date(now + RESET_MS), resetRequestedAt: new Date(now) } });
      const link = RESET_APP_URL(req, `/reset-password?token=${encodeURIComponent(rawToken)}`);
      await sendTransactionalMail(account.email, "Reset your Sahulat password", `<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto;color:#20342b"><h2>Reset your password</h2><p>We received a request to reset the password for your Sahulat account.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;background:#24573f;color:white;padding:12px 18px;border-radius:8px;text-decoration:none">Choose a new password</a></p><p>This link expires in 30 minutes and works once. If you didn't request this, you can ignore this email.</p></div>`, `Reset your Sahulat password: ${link}\n\nThis link expires in 30 minutes and works once. If you did not request this, ignore this email.`);
      res.json(generic);
    } catch (error) {
      console.error("[Mail] Password reset email failed:", error instanceof Error ? error.message : "unknown");
      res.json(generic);
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const token = req.body?.token;
      const password = req.body?.password;
      if (typeof token !== "string" || token.length < 30 || !validPassword(password)) return res.status(400).json({ error: "The reset link or new password is invalid." });
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const collection = await accounts();
      const account = await collection.findOneAndUpdate({ resetTokenHash: tokenHash, resetExpiresAt: { $gt: new Date() } }, { $set: { passwordHash: await hashPassword(password), updatedAt: new Date() }, $unset: { resetTokenHash: "", resetExpiresAt: "", resetRequestedAt: "" } }, { returnDocument: "after" });
      if (!account) return res.status(400).json({ error: "This reset link is invalid or expired. Request a new one." });
      await collection.updateMany({ _id: { $ne: account._id }, email: account.email }, { $unset: { resetTokenHash: "", resetExpiresAt: "", resetRequestedAt: "" } });
      res.json({ success: true });
    } catch (error) {
      console.error("[Auth] Password reset failed:", error instanceof Error ? error.message : "unknown");
      res.status(500).json({ error: "We couldn't update your password. Request a new reset link." });
    }
  });

  app.post("/api/auth/test-email", async (req, res) => {
    try {
      const user = await authenticateLocalRequest(req);
      if (!user || user.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      await getMailer().verify();
      const result = await sendTransactionalMail(user.email || config("ADMIN_EMAIL"), "Sahulat password reset email test", `<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto;color:#20342b"><h2>Email delivery test passed</h2><p>Sahulat's SMTP connection accepted a test message. Password reset notifications are ready to be sent to account email addresses.</p><p>This is a delivery-path test, not a password reset link.</p></div>`, "Sahulat SMTP delivery test passed. Password reset notifications are ready to be sent to account email addresses.");
      res.json({ success: true, accepted: result.accepted?.length ?? 0, messageId: result.messageId });
    } catch (error) {
      console.error("[Mail] Admin test email failed:", error instanceof Error ? error.message : "unknown");
      res.status(503).json({ error: "SMTP test failed. Verify the saved mail-provider settings." });
    }
  });
}
