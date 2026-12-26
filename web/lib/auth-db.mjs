import { MongoClient, ObjectId } from "mongodb";
import { randomUUID, createHash } from "node:crypto";
import { authConfigured, authRequired, hashPassword, matchesPassword, normalizeEmail, normalizeName, validEmail, validName, validPassword, SESSION_SECONDS, signSession, verifySession } from "./auth-core.mjs";

let connection;
export async function database() {
  if (!authConfigured()) throw new AuthError(503, "Account setup is not configured yet.");
  if (!connection) {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000, connectTimeoutMS: 6000 });
    connection = (async () => {
      await client.connect();
      const db = client.db(process.env.MONGODB_DB || "adintel");
      await Promise.all([
        db.collection("users").createIndex({ email: 1 }, { unique: true }),
        db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("auth_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ]);
      return db;
    })().catch(async (error) => { connection = undefined; await client.close().catch(() => {}); throw error; });
  }
  return connection;
}
export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const publicUser = (user) => ({ id: String(user._id), name: user.name, email: user.email, createdAt: user.createdAt?.toISOString() || null });
async function throttle(db, action, email) {
  const windowMs = 15 * 60 * 1000;
  const bucket = Math.floor(Date.now() / windowMs);
  const _id = createHash("sha256").update(action + ":" + email + ":" + bucket).digest("hex");
  const limit = action === "login" ? 10 : 5;
  let row;
  try {
    row = await db.collection("auth_limits").findOneAndUpdate({ _id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) } }, { upsert: true, returnDocument: "after" });
  } catch (error) {
    if (error.code !== 11000) throw error;
    row = await db.collection("auth_limits").findOneAndUpdate({ _id }, { $inc: { count: 1 } }, { returnDocument: "after" });
  }
  if (!row || row.count > limit) throw new AuthError(429, "Too many attempts. Please wait 15 minutes and try again.");
}
async function issue(db, user) {
  const sid = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  const token = await signSession(user._id, sid);
  await db.collection("sessions").insertOne({ _id: sid, userId: user._id, expiresAt, createdAt: new Date() });
  return { token, user: publicUser(user) };
}
export async function register(input) {
  const name = normalizeName(input.name), email = normalizeEmail(input.email), password = input.password;
  if (!validName(name) || !validEmail(email) || !validPassword(password)) throw new AuthError(400, "Enter a name, valid email and a password of at least 10 characters.");
  const db = await database();
  await throttle(db, "register", email);
  const user = { _id: new ObjectId(), name, email, passwordHash: await hashPassword(password), createdAt: new Date(), updatedAt: new Date() };
  try { await db.collection("users").insertOne(user); }
  catch (error) { if (error.code === 11000) throw new AuthError(409, "An account cannot be created with this email. Try signing in."); throw error; }
  return issue(db, user);
}
export async function login(input) {
  const email = normalizeEmail(input.email), password = input.password;
  if (!validEmail(email) || typeof password !== "string" || Buffer.byteLength(password, "utf8") > 72) throw new AuthError(400, "Enter a valid email and password.");
  const db = await database();
  await throttle(db, "login", email);
  const user = await db.collection("users").findOne({ email });
  // Compare against a fixed valid bcrypt hash when no account exists to reduce timing differences.
  const dummy = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.SsVMbKp0Wsv/8lGa";
  const ok = await matchesPassword(password, user?.passwordHash || dummy);
  if (!user || !ok) throw new AuthError(401, "Invalid email or password.");
  return issue(db, user);
}
export async function sessionUser(token) {
  const claims = await verifySession(token);
  if (!claims) return null;
  const db = await database();
  const userId = new ObjectId(claims.sub);
  const session = await db.collection("sessions").findOne({ _id: claims.sid, userId, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await db.collection("users").findOne({ _id: userId }, { projection: { passwordHash: 0 } });
  return user ? publicUser(user) : null;
}
export async function revoke(token) {
  const claims = await verifySession(token);
  if (!claims) return;
  const db = await database();
  await db.collection("sessions").deleteOne({ _id: claims.sid, userId: new ObjectId(claims.sub) });
}
export async function updateProfile(token, input) {
  const user = await sessionUser(token);
  if (!user) throw new AuthError(401, "Sign in again to continue.");
  const name = normalizeName(input.name);
  if (!validName(name)) throw new AuthError(400, "Name must be 2 to 80 characters.");
  const db = await database();
  const updated = await db.collection("users").findOneAndUpdate({ _id: new ObjectId(user.id) }, { $set: { name, updatedAt: new Date() } }, { returnDocument: "after", projection: { passwordHash: 0 } });
  if (!updated) throw new AuthError(401, "Account unavailable.");
  return publicUser(updated);
}
export async function authState(token) {
  const configured = authConfigured(), required = authRequired();
  try { return { configured, required, user: configured ? await sessionUser(token) : null }; }
  catch { return { configured, required, user: null, unavailable: true }; }
}
