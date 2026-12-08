import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrl } from "../src/lib/db";
import { normalizeTagName, slugify } from "../src/lib/utils";

const adapter = new PrismaBetterSqlite3({ url: resolveDatabaseUrl() });
const prisma = new PrismaClient({ adapter });

type SeedIngredient = {
  amount?: number | null;
  unit?: string | null;
  name: string;
  scalable?: boolean;
};

type SeedRecipe = {
  title: string;
  basePortions: number;
  portionLabel: string;
  tags: string[];
  notes?: string;
  ingredients: SeedIngredient[];
  steps: string[];
};

const RECIPES: SeedRecipe[] = [
  {
    title: "Cookies",
    basePortions: 12,
    portionLabel: "ks",
    tags: ["pečivo", "dezerty", "sladké"],
    notes: "Mixér, trouba na 180 °C, pečící papír. Pečeme 10 minut.",
    ingredients: [
      { amount: 115, unit: "g", name: "rozpuštěného másla" },
      { amount: 50, unit: "g", name: "normálního cukru" },
      { amount: 50, unit: "g", name: "třtinového cukru" },
      { amount: 2, unit: "ks", name: "vaječných žloutků" },
      { amount: null, unit: null, name: "vanilkový cukr" },
      { amount: 200, unit: "g", name: "hladké mouky" },
      { amount: null, unit: null, name: "špetka soli", scalable: false },
      { amount: 6, unit: "g", name: "kypřícího prášku" },
      { amount: 130, unit: "g", name: "hořké čokolády" },
    ],
    steps: [
      "Předehřej troubu na 180 °C a připrav pečící papír.",
      "Smíchej rozpuštěné máslo s cukry, přidej žloutky a vanilkový cukr.",
      "Zapracuj mouku, sůl, kypřící prášek a nasekanou hořkou čokoládu.",
      "Tvaruj cookies, peč na pečicím papíře asi 10 minut.",
    ],
  },
  {
    title: "Medovníkové koule",
    basePortions: 1,
    portionLabel: "porcí",
    tags: ["dezerty", "sladké"],
    notes: "Krém: 1 karamelové salko + 1 máslo.",
    ingredients: [
      { amount: 500, unit: "g", name: "hladké mouky" },
      { amount: 2, unit: "ks", name: "vejce" },
      { amount: 2, unit: "lžička", name: "jedlé sody" },
      { amount: 60, unit: "g", name: "rozpuštěného másla" },
      { amount: 4, unit: "lžíce", name: "medu" },
      { amount: 200, unit: "g", name: "cukru moučky" },
      { amount: 1, unit: "ks", name: "karamelové salko" },
      { amount: 1, unit: "ks", name: "máslo (na krém)" },
    ],
    steps: [
      "Z uvedených surovin upeč placku.",
      "Upečenou placku rozdrť a trochu odeber na obalení.",
      "Připrav krém z karamelového salka a másla.",
      "Krém přidej k rozdrceným drobečkům, promíchej.",
      "Vytvoř kuličky a obal je v drobečkách.",
    ],
  },
  {
    title: "Anglické rohlíky",
    basePortions: 1,
    portionLabel: "porcí",
    tags: ["pečivo", "slané"],
    notes: "Peču na 200–220 °C cca 15 min — záleží na troubě. Potřít vejcem, dát sýr a anglickou.",
    ingredients: [
      { amount: 20, unit: "g", name: "droždí" },
      { amount: 300, unit: "ml", name: "vlažné vody" },
      { amount: 1, unit: "lžička", name: "soli" },
      { amount: null, unit: null, name: "špetka cukru", scalable: false },
      { amount: 3, unit: "lžíce", name: "tuku (domácí sádlo)" },
      { amount: 500, unit: "g", name: "hladké mouky" },
    ],
    steps: [
      "Těsto zamíchej a nech kynout.",
      "Udělej bochánky a nech je odpočinout 5–10 minut.",
      "Z bochánků vytvaruj rohlíky.",
      "Nech je ještě cca 5 minut, potři vejcem, přidej sýr a anglickou.",
      "Peč na 200–220 °C asi 15 minut podle trouby.",
    ],
  },
  {
    title: "Waffle",
    basePortions: 2,
    portionLabel: "dávky",
    tags: ["dezerty", "sladké", "snídaně"],
    notes: "2 dávky jsou cca pro 5 lidí. Máslo rozpustit v mikrovlnce; mouku přisypeme naposledy.",
    ingredients: [
      { amount: 125, unit: "g", name: "másla" },
      { amount: 100, unit: "g", name: "cukru krupice" },
      { amount: 1, unit: "ks", name: "vanilkový cukr" },
      { amount: 2, unit: "ks", name: "vejce" },
      { amount: 100, unit: "ml", name: "vody (nejlépe perlivé)" },
      { amount: 100, unit: "ml", name: "mléka" },
      { amount: 250, unit: "g", name: "polohrubé mouky" },
    ],
    steps: [
      "Máslo rozpusť v mikrovlnce.",
      "Smíchej máslo s cukrem, vanilkovým cukrem, vejci, vodou a mlékem.",
      "Naposledy přisyp mouku a dobře promíchej.",
      "Peč ve waffleovači do zlatova.",
    ],
  },
  {
    title: "Palačinky",
    basePortions: 1,
    portionLabel: "porcí",
    tags: ["dezerty", "sladké", "rychlé"],
    notes: "Olej na smažení. Vše smícháme a necháme 30 min odležet.",
    ingredients: [
      { amount: 250, unit: "ml", name: "mléka" },
      { amount: 250, unit: "ml", name: "vody" },
      { amount: 3, unit: "ks", name: "vejce" },
      { amount: 3, unit: "lžíce", name: "oleje" },
      { amount: 3, unit: "lžíce", name: "rumu" },
      { amount: 1, unit: "ks", name: "vanilkový cukr" },
      { amount: null, unit: null, name: "špetka soli", scalable: false },
      { amount: 300, unit: "g", name: "hladké mouky" },
    ],
    steps: [
      "Všechny suroviny smíchej do hladkého těsta.",
      "Nech 30 minut odležet.",
      "Smaž na oleji z obou stran dozlatova.",
    ],
  },
  {
    title: "Perník",
    basePortions: 1,
    portionLabel: "plech",
    tags: ["pečivo", "dezerty", "sladké"],
    notes:
      "Pečeme na vymazaném a moukou vysypaném plechu při 175 °C asi 40 minut. Po upečení můžeme polít čokoládovou polevou, posypat cukrem nebo promazat marmeládou.",
    ingredients: [
      { amount: 2, unit: "hrnek", name: "mléka" },
      { amount: 1, unit: "hrnek", name: "oleje" },
      { amount: 2, unit: "ks", name: "vejce" },
      { amount: 3, unit: "lžíce", name: "povidla nebo marmelády" },
      { amount: 1, unit: "lžíce", name: "medu (nemusí být)" },
      { amount: 2, unit: "hrnek", name: "hladké mouky" },
      { amount: 1, unit: "hrnek", name: "polohrubé mouky" },
      { amount: 1, unit: "hrnek", name: "cukru" },
      { amount: 1, unit: "ks", name: "čokoládový puding v prášku" },
      { amount: 1, unit: "ks", name: "vanilkový cukr" },
      { amount: 3, unit: "lžíce", name: "kakaa (může být méně)" },
      { amount: 1, unit: "lžička", name: "skořice" },
      { amount: 1, unit: "ks", name: "kypřící prášek" },
      { amount: 1, unit: "ks", name: "prášek do perníku" },
    ],
    steps: [
      "Všechny suché suroviny smíchej.",
      "Přidej tekuté suroviny a metlou nebo mixérem promíchej do hladkého těsta.",
      "Peč na vymazaném a moukou vysypaném plechu při 175 °C asi 40 minut.",
      "Po upečení můžeš polít čokoládovou polevou, posypat cukrem nebo promazat marmeládou.",
    ],
  },
  {
    title: "Měkké skořicové rolky",
    basePortions: 1,
    portionLabel: "porcí",
    tags: ["pečivo", "dezerty", "sladké"],
    notes: "Trouba 180 °C, pečení 25 min.",
    ingredients: [
      { amount: 360, unit: "g", name: "hladké mouky" },
      { amount: 0.5, unit: "lžička", name: "soli" },
      { amount: 7, unit: "g", name: "sušeného droždí" },
      { amount: 60, unit: "g", name: "cukru krupice" },
      { amount: 180, unit: "ml", name: "vlažného mléka" },
      { amount: 50, unit: "g", name: "másla" },
      { amount: 1, unit: "ks", name: "vejce" },
      { amount: 200, unit: "g", name: "cukru krupice (náplň, nejlépe třtinový)" },
      { amount: 4, unit: "lžíce", name: "skořice (náplň)" },
      { amount: 75, unit: "g", name: "másla (náplň)" },
    ],
    steps: [
      "V míse smíchej mouku, sůl, droždí a cukr.",
      "Přilij teplé mléko, rozehřáté máslo a vajíčko. Promíchej a hněť cca 10 minut do hladkého nelepivého těsta.",
      "Těsto vlož do olejem vymazané mísy, zakryj utěrkou a nech na teplém místě vykynout asi 1,5 hodiny.",
      "V misce smíchej skořici s cukrem a rozehřej máslo na náplň.",
      "Těsto vyvál na obdélník, rozetři máslo a posyp směsí cukru a skořice.",
      "Těsto sroluj a rozkraj na stejně velké kusy.",
      "Šneky dej do zapékací mísy a nech kynout ještě 30 minut.",
      "Peč při 180 °C asi 25 minut.",
    ],
  },
  {
    title: "Luxusní linecké",
    basePortions: 1,
    portionLabel: "dávky",
    tags: ["pečivo", "dezerty", "sladké", "cukroví"],
    notes:
      "Máslo a citronová kůra musí být. Vál, kastrol, metlička. Peču na 180 °C asi 6–7 minut podle tloušťky. Marmeláda klasická linecká.",
    ingredients: [
      { amount: 260, unit: "g", name: "hladké mouky" },
      { amount: 110, unit: "g", name: "cukru moučka" },
      { amount: 180, unit: "g", name: "másla (musí být)" },
      { amount: 2, unit: "ks", name: "žloutky" },
      {
        amount: 1,
        unit: "ks",
        name: "nastrouhaná citronová kůra (z jednoho citronu, musí být)",
      },
      { amount: null, unit: null, name: "linecká marmeláda" },
      { amount: null, unit: null, name: "cukr moučka na posypání", scalable: false },
    ],
    steps: [
      "Zpracuj těsto ze všech surovin a nech ho chvíli uležet v lednici.",
      "Vyvál na lehce pomoučeném vále — jen tak, aby cukroví nebylo od mouky.",
      "Vykráj formičkami plné kousky i kousky s dírkou.",
      "Peč na 180 °C asi 6–7 minut podle tloušťky cukroví.",
      "Marmeládu rozehřej v kastrolku a míchej metličkou, až je tekutější a hladká.",
      "Trošku marmelády dej na plný kousek a nahoru polož kousek s dírkou. Můžeš posypat cukrem moučkou.",
    ],
  },
  {
    title: "Vanilkové rohlíčky",
    basePortions: 1,
    portionLabel: "dávky",
    tags: ["pečivo", "dezerty", "sladké", "cukroví"],
    notes:
      "Plech, pečicí papír. Peču na 180 °C do lehce růžova — vršek zůstává světlejší, hlídej spodní stranu. PS: víc ořechů než v jiných receptech.",
    ingredients: [
      { amount: 320, unit: "g", name: "hladké mouky" },
      { amount: 240, unit: "g", name: "másla" },
      { amount: 160, unit: "g", name: "mletých vlašských ořechů" },
      { amount: 80, unit: "g", name: "cukru moučka" },
      { amount: 2, unit: "ks", name: "žloutky" },
      {
        amount: null,
        unit: null,
        name: "moučkový + vanilkový cukr na obalení",
        scalable: false,
      },
    ],
    steps: [
      "Ze surovin zpracuj těsto a nech ho odpočinout v lednici.",
      "Tvaruj rohlíčky a ukládej je na pečicí papír.",
      "Peč na 180 °C do lehce růžova — vršek zůstává světlejší, hotové jsou, když je spodní strana světle hnědá.",
      "Ještě horké obaluj v moučkovém a vanilkovém cukru.",
    ],
  },
  {
    title: "Vosí hnízda",
    basePortions: 1,
    portionLabel: "dávky",
    tags: ["dezerty", "sladké", "cukroví", "bez pečení"],
    notes:
      "Robot nebo váleček, mísa, formičky na vosí hnízda. Doporučeno nejméně z dvojité dávky. Uchovat zabalené v mikrotenovém sáčku na chladném místě, ať neosychají. Nezapomenout na piškoty, na kterých hnízda stojí.",
    ingredients: [
      { amount: 100, unit: "g", name: "dětských piškotů (těsto)" },
      { amount: 160, unit: "g", name: "cukru moučka (těsto)" },
      { amount: 60, unit: "g", name: "másla (těsto)" },
      { amount: 1, unit: "lžíce", name: "kakaa (menší lžíce)" },
      { amount: 2, unit: "lžíce", name: "rumu (nebo mléko / aroma)" },
      { amount: 2, unit: "lžíce", name: "mléka" },
      { amount: 70, unit: "g", name: "másla (krém)" },
      { amount: 80, unit: "g", name: "cukru (krém)" },
      { amount: 1, unit: "ks", name: "žloutek (krém)" },
      { amount: null, unit: null, name: "trochu rumu do krému (nebo aroma)" },
      { amount: null, unit: null, name: "piškoty na podstavec", scalable: false },
      { amount: null, unit: null, name: "cukr na obalení", scalable: false },
    ],
    steps: [
      "Piškoty umelej nebo nastrouhaj najemno (robot, struhadlo, nebo v pytlíku válečkem).",
      "Do mísy dej mleté piškoty a přidej ostatní suroviny na těsto. Když je těsto stále suché, opatrně přidej ještě rum nebo mléko.",
      "Ze surovin na krém vyšlehej krém na plnění.",
      "Z těsta udělej kuličky a obal je v cukru.",
      "Kuličky vlož do formičky na vosí hnízda a prstem nebo vařečkou vytvoř důlek; těsto zarovnej při širším okraji formičky.",
      "Dutinku vyplň krémem, přiklop piškotem a vyklop.",
      "Ukládej zabalené v mikrotenovém sáčku na chladném místě.",
    ],
  },
  {
    title: "Dortíčky",
    basePortions: 1,
    portionLabel: "dávky",
    tags: ["pečivo", "dezerty", "sladké", "cukroví"],
    notes:
      "Plech, pečicí papír, kulaté tvořítko max. 2 cm. Pečeme pozvolna při 190 °C cca 20 minut. Pracnější, ale vynikající.",
    ingredients: [
      { amount: 140, unit: "g", name: "másla (těsto)" },
      { amount: 140, unit: "g", name: "cukru moučka (těsto)" },
      { amount: 1, unit: "ks", name: "vanilkový cukr" },
      { amount: 140, unit: "g", name: "strouhané čokolády (těsto)" },
      { amount: 140, unit: "g", name: "strouhaných ořechů (těsto)" },
      { amount: 6, unit: "ks", name: "vajec" },
      { amount: null, unit: null, name: "odřezky z placky (krém)" },
      { amount: 100, unit: "g", name: "másla (krém)" },
      { amount: 1, unit: "ks", name: "syrový žloutek (krém)" },
      { amount: 60, unit: "g", name: "cukru moučka (krém)" },
      { amount: null, unit: null, name: "trochu rumu do krému (nemusí být)" },
      { amount: null, unit: null, name: "strouhané ořechy na obalení", scalable: false },
      { amount: null, unit: null, name: "čokoládová poleva", scalable: false },
      { amount: null, unit: null, name: "perličky / čokoruličky na ozdobu", scalable: false },
    ],
    steps: [
      "Máslo utři s cukrem a vanilkovým cukrem, přidej žloutky.",
      "Po troškách přimíchej ořechy a čokoládu, nakonec přidej ušlehaný sníh z bílků.",
      "Těsto vylij na plech s pečicím papírem a peč pozvolna při 190 °C cca 20 minut.",
      "Placku nech zcela vychladnout a kulatým tvořítkem (max. 2 cm) vykroj kolečka.",
      "Z odřezků, másla, žloutku, cukru a případně rumu připrav krém.",
      "Dvě kolečka spoj krémem a zlehka zmáčkni; krémem, který vyjede ven, obetři dokola a obal ve strouhaných oříšcích.",
      "Potři rozpuštěnou čokoládou a ozdob dle fantazie (např. čokoruličky).",
    ],
  },
];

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

async function upsertRecipe(recipe: SeedRecipe, userId: string) {
  const tags = await ensureTags(recipe.tags);
  const existing = await prisma.recipe.findFirst({
    where: { title: recipe.title },
    select: { id: true },
  });

  const data = {
    title: recipe.title,
    basePortions: recipe.basePortions,
    portionLabel: recipe.portionLabel,
    notes: recipe.notes ?? "",
    updatedById: userId,
    ingredients: {
      create: recipe.ingredients.map((ing, i) => ({
        sortOrder: i,
        amount: ing.amount ?? null,
        unit: ing.unit ?? null,
        name: ing.name,
        scalable: ing.scalable ?? ing.amount != null,
      })),
    },
    steps: {
      create: recipe.steps.map((text, i) => ({
        sortOrder: i,
        text,
      })),
    },
    tags: {
      create: tags.map((t) => ({ tagId: t.id })),
    },
  };

  if (existing) {
    await prisma.ingredient.deleteMany({ where: { recipeId: existing.id } });
    await prisma.step.deleteMany({ where: { recipeId: existing.id } });
    await prisma.recipeTag.deleteMany({ where: { recipeId: existing.id } });
    await prisma.recipe.update({
      where: { id: existing.id },
      data,
    });
    return { id: existing.id, created: false };
  }

  const created = await prisma.recipe.create({
    data: {
      ...data,
      createdById: userId,
    },
  });
  return { id: created.id, created: true };
}

async function main() {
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
    },
  });

  console.log(`Admin ready: ${admin.username}`);

  for (const recipe of RECIPES) {
    const result = await upsertRecipe(recipe, admin.id);
    console.log(
      `${result.created ? "Created" : "Updated"}: ${recipe.title}`,
    );
  }

  console.log(`Seeded ${RECIPES.length} recipes.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
