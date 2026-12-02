import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { destinationsFromEnv } from "./offsite.js";
import { CLOSING_DAY } from "./text.js";

/** Reads the process configuration. Only what cannot live in the database comes from the environment (each conjunto's pagoradar secret does live there). */
export function loadConfig(env = process.env) {
  const masterKey = env.MASTER_KEY;
  if (!/^[0-9a-f]{64}$/i.test(masterKey ?? "")) throw new Error("Falta MASTER_KEY: 64 caracteres hexadecimales (openssl rand -hex 32). Cifra los secretos del doble factor. Guárdala.");
  // One-use link that creates the first conjunto. Fixed by SETUP_TOKEN, otherwise random on every start (printed in the log).
  const fixed = (env.SETUP_TOKEN ?? "").trim();
  if (fixed && fixed.length < 16) throw new Error("SETUP_TOKEN debe tener al menos 16 caracteres (o déjalo vacío para que se genere uno en cada arranque)");
  const publicUrl = (env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const { destinations, warnings } = destinationsFromEnv(env);
  return {
    // Off-server backups (S3-compatible: Cloudflare R2, Backblaze B2…): encrypted copies uploaded every night. See .env.example.
    backups: destinations,
    backupWarnings: warnings,
    backupKeep: Math.max(1, Number.parseInt(env.BACKUP_KEEP ?? "30", 10) || 30),
    port: Number(env.PORT ?? 3000),
    databasePath: env.DATABASE_PATH ?? "./data/cuotia.db",
    // Until this day of the month the panel still opens on the previous month while it has unpaid fees (0 = always the current one).
    closingDay: (() => { const n = Number.parseInt(env.CLOSING_DAY ?? "", 10); return Number.isFinite(n) ? Math.min(28, Math.max(0, n)) : CLOSING_DAY; })(),
    // Where the copies made before a destructive action are kept (same folder as `npm run admin -- respaldar`).
    backupDir: env.BACKUP_DIR ?? join(dirname(env.DATABASE_PATH ?? "./data/cuotia.db"), "backups"),
    publicUrl,
    secureCookies: publicUrl.startsWith("https://"),
    masterKey,
    setupToken: fixed || randomBytes(24).toString("base64url"),
    // Where people can send a data-protection request (Ley 1581). Optional: without it the policy points to the conjunto's treasurer.
    privacyContact: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((env.PRIVACY_CONTACT ?? "").trim()) ? env.PRIVACY_CONTACT.trim() : "",
  };
}
