import "dotenv/config";
import path from "path";
import { defineConfig } from "prisma/config";

function resolveDatabaseUrl() {
  const raw = process.env.DATABASE_URL || "file:../data/dev.db";
  if (!raw.startsWith("file:")) return raw;
  const filePath = raw.slice("file:".length);
  if (path.isAbsolute(filePath)) return raw;
  // Match Prisma CLI: relative paths resolve from prisma/
  return `file:${path.resolve(process.cwd(), "prisma", filePath)}`;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveDatabaseUrl(),
  },
});
