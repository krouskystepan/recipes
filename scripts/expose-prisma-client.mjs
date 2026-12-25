import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prismaClientDir = fs.realpathSync(
  path.dirname(require.resolve("@prisma/client/package.json")),
);
const generated = path.resolve(
  prismaClientDir,
  "..",
  "..",
  ".prisma",
  "client",
);
const target = path.join(root, "node_modules", ".prisma", "client");

if (!fs.existsSync(path.join(generated, "index.d.ts"))) {
  throw new Error(`Prisma client was not generated at ${generated}`);
}

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(generated, target, { recursive: true });
