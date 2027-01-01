import { randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Hachage scrypt : "sel:empreinte" en hexadécimal.
 * Les variantes synchrones (*Sync) sont réservées aux scripts et aux tests.
 * Le code serveur (connexion, changement de mot de passe, synchronisation)
 * utilise les variantes asynchrones : le calcul scrypt s'exécute sur le pool
 * de threads Node et ne bloque pas la boucle d'événements.
 */
const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

function empreinte(password: string, salt: string): Buffer {
  return scryptSync(password, salt, 64);
}

/** Hachage synchrone (scripts, tests). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${empreinte(password, salt).toString("hex")}`;
}

/** Hachage asynchrone (code serveur). Même format et mêmes paramètres que hashPassword. */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = await scryptAsync(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

function comparer(password: string, stored: string, actual: Buffer): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/** Vérification synchrone (scripts, tests). */
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return comparer(password, stored, scryptSync(password, salt, 64));
}

/** Vérification asynchrone (code serveur). Accepte tout hachage produit par hashPassword ou hashPasswordAsync. */
export async function verifyPasswordAsync(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = await scryptAsync(password, salt, 64);
  return comparer(password, stored, actual);
}
