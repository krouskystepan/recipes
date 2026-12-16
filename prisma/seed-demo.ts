import "dotenv/config";
import { readdir, rm, mkdir } from "fs/promises";
import path from "path";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { resolveDatabaseUrl } from "../src/lib/db";
import {
  getRecipePhotoDir,
  getUploadDir,
  processAndSaveRecipePhoto,
} from "../src/lib/photos";
import { normalizeTagName, slugify } from "../src/lib/utils";

const adapter = new PrismaBetterSqlite3({ url: resolveDatabaseUrl() });
const prisma = new PrismaClient({ adapter });

const TAG_POOL = [
  "pečivo",
  "dezerty",
  "sladké",
  "slaný",
  "rychlé",
  "polévky",
  "maso",
  "vegetariánské",
  "snídaně",
  "večeře",
  "přílohy",
  "omáčky",
  "těsto",
  "bezlepkové",
];

const TITLE_A = [
  "Domácí",
  "Křupavé",
  "Krémové",
  "Pečené",
  "Smažené",
  "Lehké",
  "Výrazné",
  "Tradiční",
  "Rychlé",
  "Sváteční",
];

const TITLE_B = [
  "řízky",
  "knedlíky",
  "koláče",
  "bábovka",
  "guláš",
  "polévka",
  "salát",
  "palačinky",
  "bramboráky",
  "těstoviny",
  "kuře",
  "hovězí",
  "fazole",
  "rájštika",
  "perkelt",
  "sekaná",
  "buchty",
  "vafle",
  "smoothie",
  "chili",
];

const INGREDIENT_POOL: Array<{
  amount?: number | null;
  unit?: string | null;
  name: string;
}> = [
  { amount: 500, unit: "g", name: "hladké mouky" },
  { amount: 250, unit: "ml", name: "mléka" },
  { amount: 2, unit: "ks", name: "vejce" },
  { amount: 100, unit: "g", name: "másla" },
  { amount: 1, unit: "lžička", name: "soli" },
  { amount: 2, unit: "lžíce", name: "cukru" },
  { amount: 400, unit: "g", name: "kuřecích stehýnek" },
  { amount: 1, unit: "ks", name: "cibule" },
  { amount: 2, unit: "stroužek", name: "česneku" },
  { amount: 200, unit: "g", name: "rýže" },
  { amount: 150, unit: "g", name: "sýra" },
  { amount: 3, unit: "ks", name: "brambor" },
  { amount: 1, unit: "lžíce", name: "oleje" },
  { amount: 50, unit: "g", name: "zakysané smetany" },
  { amount: null, unit: null, name: "špetka pepře" },
  { amount: 1, unit: "ks", name: "papriky" },
  { amount: 80, unit: "g", name: "cukru moučky" },
  { amount: 300, unit: "g", name: "mletého masa" },
];

const STEP_POOL = [
  "Připrav suroviny a troubu předehřej podle potřeby.",
  "Nakrájej zeleninu a orestuj cibuli dozlatova.",
  "Smíchej suché suroviny, pak přidej mokré.",
  "Dochuť solí a pepřem, případně bylinkami.",
  "Peč nebo vař do změknutí / dozlatova.",
  "Nech chvíli odpočinout a podávej teplé.",
  "Podávej s přílohou nebo pečivem.",
  "Případně posyp čerstvou petrželkou.",
];

const COLORS = [
  ["#c45c26", "#f0d5a8"],
  ["#2f6b4f", "#d7e8dc"],
  ["#8b3a3a", "#f3d9d0"],
  ["#3d5a80", "#d6e4f0"],
  ["#6b4f2a", "#efe2c8"],
  ["#5c4d7a", "#e4dcf0"],
  ["#b05a3c", "#f7e6d8"],
  ["#1f6f5b", "#d5efe6"],
];

/** Curated Unsplash food photos (square crop) — nicer than random Picsum. */
const FOOD_PHOTO_IDS = [
  "1546069901-ba9599a7e63c",
  "1512621776951-a57141f2eefd",
  "1504674900247-0877df9cc836",
  "1414235077428-338989a2e8c0",
  "1565299624946-b28f40a0ae38",
  "1567620905732-2d1ec7ab7445",
  "1476224203421-9ac39bcb3327",
  "1498837167922-ddd27525d352",
  "1482049016688-2d3e1b311543",
  "1490645935967-10de6ba17061",
  "1551183053-bf91a1d81141",
  "1540189549336-e6e99c3679fe",
  "1565958011703-44f9829ba187",
  "1556910103-1c02745aae4d",
  "1495521821757-a1efb6729352",
  "1572442388796-11668a67e53d",
  "1517248135467-4c7edcad34c4",
  "1509042239860-f550ce710b93",
  "1606313564200-e75d5e30476c",
  "1550547660-d9450f859349",
  "1546833999-b9f581a1996d",
  "1559847844-5315695dadae",
  "1626082927389-6cd097cdc6ec",
  "1551218808-94e220e084d2",
];

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

function pickN<T>(arr: T[], n: number, rng: () => number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]!);
  }
  return out;
}

/** Deterministic-ish RNG from seed string */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function clearRecipePhotos() {
  const dir = getRecipePhotoDir();
  await mkdir(dir, { recursive: true });
  const files = await readdir(dir);
  await Promise.all(
    files.map((f) => rm(path.join(dir, f), { force: true })),
  );
}

async function wipeDb() {
  await prisma.recipeVisit.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.recipeTag.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.step.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.user.deleteMany({ where: { role: { not: "ADMIN" } } });
}

async function ensureTags(names: string[]) {
  const tags = [];
  for (const name of names) {
    const normalized = normalizeTagName(name);
    if (!normalized) continue;
    const slug = slugify(normalized) || normalized;
    const tag = await prisma.tag.upsert({
      where: { slug },
      create: { name: normalized, slug },
      update: { name: normalized },
    });
    tags.push(tag);
  }
  return tags;
}

async function fallbackSvgPhoto(title: string, index: number) {
  const [from, to] = COLORS[index % COLORS.length]!;
  const label = title.length > 18 ? `${title.slice(0, 16)}…` : title;
  const svg = `
<svg width="900" height="900" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="900" height="900" fill="url(#g)"/>
  <circle cx="220" cy="200" r="120" fill="rgba(255,255,255,0.18)"/>
  <circle cx="700" cy="680" r="180" fill="rgba(0,0,0,0.12)"/>
  <text x="450" y="470" text-anchor="middle" font-family="Georgia, serif"
        font-size="52" fill="rgba(255,255,255,0.95)">${escapeXml(label)}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function generatePhoto(recipeId: string, title: string, index: number) {
  let buffer: Buffer;
  let mime = "image/jpeg";

  const photoId = FOOD_PHOTO_IDS[index % FOOD_PHOTO_IDS.length]!;
  const url = `https://images.unsplash.com/photo-${photoId}?w=900&h=900&fit=crop&q=80`;

  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { Accept: "image/*" },
    });
    if (!res.ok) throw new Error(`unsplash ${res.status}`);
    const type = res.headers.get("content-type") || "";
    if (!type.startsWith("image/")) throw new Error(`not image: ${type}`);
    buffer = Buffer.from(await res.arrayBuffer());
    mime = type.includes("png") ? "image/png" : "image/jpeg";
  } catch {
    buffer = await fallbackSvgPhoto(title, index);
    mime = "image/png";
  }

  return processAndSaveRecipePhoto(recipeId, buffer, mime);
}

function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function main() {
  const count = Number(process.env.DEMO_RECIPE_COUNT || 24);
  console.log(`Wiping DB + photos, then seeding ${count} demo recipes…`);
  console.log(`Upload dir: ${getUploadDir()}`);

  await wipeDb();
  await clearRecipePhotos();

  const username = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { username },
    create: {
      username,
      name: "Admin",
      passwordHash,
      role: "ADMIN",
      active: true,
    },
    update: {
      passwordHash,
      role: "ADMIN",
      active: true,
      name: "Admin",
    },
  });

  const usedTitles = new Set<string>();

  for (let i = 0; i < count; i++) {
    const rng = mulberry32(1000 + i * 97);
    let title = `${pick(TITLE_A, rng)} ${pick(TITLE_B, rng)}`;
    let guard = 0;
    while (usedTitles.has(title.toLocaleLowerCase("cs")) && guard < 20) {
      title = `${pick(TITLE_A, rng)} ${pick(TITLE_B, rng)} ${i + 1}`;
      guard += 1;
    }
    usedTitles.add(title.toLocaleLowerCase("cs"));

    const tags = await ensureTags(pickN(TAG_POOL, 2 + Math.floor(rng() * 3), rng));
    const ingredients = pickN(INGREDIENT_POOL, 4 + Math.floor(rng() * 5), rng);
    const steps = pickN(STEP_POOL, 3 + Math.floor(rng() * 3), rng);
    const basePortions = [1, 2, 4, 6, 8, 12][Math.floor(rng() * 6)]!;
    const portionLabel = rng() > 0.5 ? "porcí" : "ks";

    const recipe = await prisma.recipe.create({
      data: {
        title,
        basePortions,
        portionLabel,
        notes:
          rng() > 0.4
            ? "Demo recept — suroviny a postupy jsou náhodné."
            : "",
        createdById: admin.id,
        updatedById: admin.id,
        ingredients: {
          create: ingredients.map((ing, idx) => ({
            sortOrder: idx,
            amount: ing.amount ?? null,
            unit: ing.unit ?? null,
            name: ing.name,
            scalable: ing.amount != null,
          })),
        },
        steps: {
          create: steps.map((text, idx) => ({
            sortOrder: idx,
            text,
          })),
        },
        tags: {
          create: tags.map((t) => ({ tagId: t.id })),
        },
      },
    });

    const photoPath = await generatePhoto(recipe.id, title, i);
    await prisma.recipe.update({
      where: { id: recipe.id },
      data: { photoPath },
    });

    console.log(`  ${i + 1}/${count} ${title}`);
  }

  console.log(`Done. Admin: ${admin.username} · ${count} recipes with photos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
