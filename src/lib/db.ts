import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

import { getServerEnv } from "@/lib/env";

declare global {
  var prismaGlobal: PrismaClient | undefined;
}

export function createPrismaClient() {
  const connectionString =
    getServerEnv().DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/notegen";

  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
    }),
  });
}

export const db = globalThis.prismaGlobal ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.prismaGlobal = db;
}
