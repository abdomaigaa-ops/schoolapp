import { PrismaClient } from "@prisma/client";
import { urlAvecOptionsPool } from "./db-pool";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Pool et délais explicites (constat P1). Surchargeables par variables
 * d'environnement ou par l'URL DATABASE_URL elle-même (qui reste prioritaire).
 * Valeurs de départ, à ajuster selon les mesures (docs/CHARGE-HYPOTHESES.md).
 */
const OPTIONS_POOL: Record<string, string> = {
  connection_limit: process.env.PRISMA_CONNECTION_LIMIT ?? "10",
  pool_timeout: process.env.PRISMA_POOL_TIMEOUT ?? "10",
  connect_timeout: process.env.PRISMA_CONNECT_TIMEOUT ?? "10",
};

const urlPool = urlAvecOptionsPool(process.env.DATABASE_URL, OPTIONS_POOL);

export const db = globalForPrisma.prisma ?? new PrismaClient(urlPool ? { datasourceUrl: urlPool } : undefined);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
