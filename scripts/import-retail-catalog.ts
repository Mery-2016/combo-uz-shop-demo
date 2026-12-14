import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { PrismaClient, Prisma, type Product } from "@prisma/client";

type Cell = number | string;
type Sheet = Record<string, Cell>;
type RecordRow = {
  sheet: string; row: number; section: string; printedName: string; note: string | null;
  name: string; collection: string; models: string[];
  prices: { common: number | null; cassette: number | null; mini: number | null; half: number | null; one: number | null };
};

function parse(sheets: Record<string, Sheet>) {
  const expected = ["Рулонные", "Тюлевые", "Плиссе", "Инструкция AI"];
  assert.deepEqual(Object.keys(sheets).sort(), expected.sort());
  assert.equal(sheets["Рулонные"].C4, "Общий карниз");
  assert.equal(sheets["Тюлевые"].C4, "Цена");
  assert.equal(sheets["Плиссе"].B4, "До 0,5 м²");
  assert.equal(sheets["Плиссе"].C4, "До 1 м²");
  const rows: RecordRow[] = [];
  const sourceRows = new Map<string, number>();
  for (const sheet of ["Рулонные", "Тюлевые", "Плиссе"]) {
    const cells = sheets[sheet];
    const rowNumbers = Object.keys(cells).filter((key) => /^A\d+$/.test(key)).map((key) => Number(key.slice(1))).filter((row) => row >= 5).sort((a, b) => a - b);
    sourceRows.set(sheet, rowNumbers.length);
    for (const row of rowNumbers) {
      function amount(column: string) {
        const entry = cells[`${column}${row}`];
        if (entry === undefined || entry === "") return null;
        assert(typeof entry === "number" && Number.isSafeInteger(entry) && entry > 0 && entry <= 2147483647, `${sheet}!${column}${row}: invalid price`);
        return entry;
      }
      const section = String(cells[`A${row}`]).trim();
      const printedName = sheet === "Плиссе" ? section : String(cells[`B${row}`] ?? "").trim();
      assert(printedName, `Missing label at ${sheet} row ${row}`);
      const common = sheet === "Плиссе" ? null : amount("C");
      const cassette = sheet === "Рулонные" ? amount("D") : null;
      const mini = sheet === "Рулонные" ? amount("E") : null;
      const half = sheet === "Плиссе" ? amount("B") : null;
      const one = sheet === "Плиссе" ? amount("C") : null;
      assert(sheet === "Плиссе" ? half && one : common, `Required tariff missing at ${sheet} row ${row}`);
      const noteColumn = sheet === "Рулонные" ? "F" : "D";
      const note = String(cells[`${noteColumn}${row}`] ?? "").trim() || null;
      const commonModel = {
        "День и Ночь / Комбо": "day-night-common-rail", "Ролло": "rollo-standard",
        "Римские": "roman-standard", Double: "double-standard",
      }[section];
      const models = sheet === "Плиссе" ? ["plisse-standard"] : sheet === "Тюлевые" ? ["tulle-standard"] : [commonModel];
      assert(models[0], `Unknown section at ${sheet} row ${row}`);
      if (cassette || mini) {
        assert(section === "День и Ночь / Комбо" || section === "Ролло");
        const prefix = section === "Ролло" ? "rollo" : "day-night";
        if (cassette) models.push(`${prefix}-cassette`);
        if (mini) models.push(`${prefix}-mini`);
      }
      // Split explicit comma-separated names and Plisse collection alternatives. Preserve compound codes and tulle combinations literally.
      const entries = printedName.split(sheet === "Плиссе" ? "/" : ",").map((entry) => entry.trim());
      assert(entries.every(Boolean));
      for (const name of entries) rows.push({
        sheet, row, section: sheet === "Плиссе" ? "Плиссе / Honeycomb" : section, printedName, note,
        name, collection: sheet === "Тюлевые" ? section : name, models: models as string[],
        prices: { common, cassette, mini, half, one },
      });
    }
  }
  const countBySheet = Object.fromEntries([...sourceRows.keys()].map((sheet) => [sheet, {
    rows: sourceRows.get(sheet), entries: rows.filter((row) => row.sheet === sheet).length,
  }]));
  return { rows, countBySheet };
}

async function upsertRollerVariants(tx: Prisma.TransactionClient) {
  for (const style of ["cassette", "mini"]) {
    const template = await tx.product.findUniqueOrThrow({
      where: { slug: `day-night-${style}` },
      include: { optionCompatibility: true },
    });
    const slug = `rollo-${style}`;
    const cassette = style === "cassette";
    await tx.product.upsert({
      where: { slug }, update: {},
      create: {
        slug, categoryId: template.categoryId, supportsPerSash: true, pricingRuleType: "CASSETTE_MINI",
        nameRu: cassette ? "Ролло — кассетная система" : "Ролло — система Мини",
        nameUz: cassette ? "Rollo — kassetali tizim" : "Rollo — Mini tizimi",
        descriptionRu: "Система на каждую створку. Совместимость и габариты проверяет замерщик.",
        descriptionUz: "Har bir tabaqa uchun tizim. Moslik va o‘lchamlarni o‘lchovchi tekshiradi.",
        minWidthCm: template.minWidthCm, maxWidthCm: template.maxWidthCm,
        minHeightCm: template.minHeightCm, maxHeightCm: template.maxHeightCm,
        boxDepthMm: template.boxDepthMm, wallProjectionMm: template.wallProjectionMm,
        isDemo: true,
        optionCompatibility: { create: template.optionCompatibility.map(({ optionId, isDefault, boxDepthMmOverride, wallProjectionMmOverride }) =>
          ({ optionId, isDefault, boxDepthMmOverride, wallProjectionMmOverride })) },
      },
    });
  }
}

async function importCatalog(prisma: PrismaClient, rows: RecordRow[]) {
  return prisma.$transaction(async (tx) => {
    await upsertRollerVariants(tx);
    const models = new Map((await tx.product.findMany()).map((product) => [product.slug, product]));
    const minimums = new Map<string, number>();
    let verifiedTariffs = 0;
    let verifiedPriceSum = 0;
    const touched = new Set<string>();
    const prepared = rows.map((entry) => {
      const { prices, sheet, row, section, name } = entry;
      const sku = "RETAIL-" + createHash("sha256").update(JSON.stringify([sheet, row, name])).digest("hex").slice(0, 20);
      assert(!touched.has(sku), `Duplicate entry at ${sheet} row ${row}`);
      touched.add(sku);
      return {
        id: randomUUID(), sku, nameRu: name, nameUz: name, collection: entry.collection,
        pricePerSqmUzs: (prices.common ?? prices.one)!,
        cassettePricePerSqmUzs: prices.cassette, miniPricePerSqmUzs: prices.mini,
        plisseUpToHalfUzs: prices.half, plisseUpToOneUzs: prices.one,
        retailSource: { sheet, row, section, printedName: entry.printedName, note: entry.note, referenceDate: "2025-10-01", prices },
        dimoutLevel: section === "День и Ночь / Комбо" ? "DAY_NIGHT" : null,
      };
    });
    const existing = new Set((await tx.fabric.findMany({ where: { sku: { in: [...touched] } }, select: { sku: true } })).map(({ sku }) => sku));
    await tx.$executeRaw`
      INSERT INTO "Fabric" (id, sku, "nameRu", "nameUz", collection, "colorGroup", "colorHex", "dimoutLevel",
        "pricePerSqmUzs", "cassettePricePerSqmUzs", "miniPricePerSqmUzs", "plisseUpToHalfUzs", "plisseUpToOneUzs", "retailSource", "isActive", "updatedAt")
      SELECT id, sku, "nameRu", "nameUz", collection, 'unspecified', '#cbd5e1', "dimoutLevel"::"DimoutLevel",
        "pricePerSqmUzs", "cassettePricePerSqmUzs", "miniPricePerSqmUzs", "plisseUpToHalfUzs", "plisseUpToOneUzs", "retailSource", true, CURRENT_TIMESTAMP
      FROM jsonb_to_recordset(${JSON.stringify(prepared)}::jsonb) AS f(
        id text, sku text, "nameRu" text, "nameUz" text, collection text, "dimoutLevel" text, "pricePerSqmUzs" int,
        "cassettePricePerSqmUzs" int, "miniPricePerSqmUzs" int, "plisseUpToHalfUzs" int, "plisseUpToOneUzs" int, "retailSource" jsonb
      )
      ON CONFLICT (sku) DO UPDATE SET
        "nameRu" = EXCLUDED."nameRu", "nameUz" = EXCLUDED."nameUz", collection = EXCLUDED.collection,
        "pricePerSqmUzs" = EXCLUDED."pricePerSqmUzs", "cassettePricePerSqmUzs" = EXCLUDED."cassettePricePerSqmUzs",
        "miniPricePerSqmUzs" = EXCLUDED."miniPricePerSqmUzs", "plisseUpToHalfUzs" = EXCLUDED."plisseUpToHalfUzs",
        "plisseUpToOneUzs" = EXCLUDED."plisseUpToOneUzs", "retailSource" = EXCLUDED."retailSource",
        "isActive" = true, "updatedAt" = CURRENT_TIMESTAMP
    `;
    const savedBySku = new Map((await tx.fabric.findMany({ where: { sku: { in: [...touched] } } })).map((fabric) => [fabric.sku, fabric]));
    const linkRows: { id: string; productId: string; fabricId: string }[] = [];
    const auditRows: Prisma.PriceAuditLogCreateManyInput[] = [];
    for (const [i, entry] of rows.entries()) {
      const { prices, sheet, row } = entry;
      const { sku } = prepared[i];
      const fabric = savedBySku.get(sku);
      assert(fabric?.isActive && fabric.nameRu === entry.name && fabric.collection === entry.collection);
      const tariffValues = [sheet === "Плиссе" ? null : fabric.pricePerSqmUzs, fabric.cassettePricePerSqmUzs,
        fabric.miniPricePerSqmUzs, fabric.plisseUpToHalfUzs, fabric.plisseUpToOneUzs];
      assert.deepEqual(tariffValues, [prices.common, prices.cassette, prices.mini, prices.half, prices.one]);
      const amounts = tariffValues.filter((amount): amount is number => amount !== null);
      verifiedTariffs += amounts.length;
      verifiedPriceSum += amounts.reduce((sum, amount) => sum + amount, 0);
      if (!existing.has(sku)) auditRows.push({
        entityType: "Fabric", entityId: fabric.id, newValueJson: prices, reason: `Розничный прайс · ${sheet} · строка ${row}`,
      });
      for (const slug of entry.models) {
        const product = models.get(slug) as Product | undefined;
        assert(product, `Unknown model ${slug}`);
        linkRows.push({ id: randomUUID(), productId: product.id, fabricId: fabric.id });
        const amount = slug.endsWith("-cassette") ? prices.cassette : slug.endsWith("-mini") ? prices.mini : prices.common ?? prices.half;
        assert(amount);
        minimums.set(slug, Math.min(minimums.get(slug) ?? amount, amount));
      }
    }
    const links = await tx.$executeRaw`
      INSERT INTO "ProductFabric" (id, "productId", "fabricId")
      SELECT id, "productId", "fabricId"
      FROM jsonb_to_recordset(${JSON.stringify(linkRows)}::jsonb) AS link(id text, "productId" text, "fabricId" text)
      ON CONFLICT ("productId", "fabricId") DO UPDATE SET "overridePricePerSqmUzs" = NULL
    `;
    assert.equal(links, linkRows.length);
    if (auditRows.length) await tx.priceAuditLog.createMany({ data: auditRows });
    const archives = await tx.fabric.updateMany({
      where: { isActive: true, isDemo: true, retailSource: { equals: Prisma.DbNull } },
      data: { isActive: false },
    });
    for (const product of models.values()) {
      if (minimums.has(product.slug) || product.isDemo) await tx.product.update({
        where: { id: product.id }, data: { basePricePerSqmUzs: minimums.get(product.slug) ?? null },
      });
    }
    await tx.option.updateMany({ where: { code: "mech_motorized_remote", priceDeltaUzs: 450000 }, data: { isActive: false } });
    return { verifiedTariffs, verifiedPriceSum, links, archivedDemoSamples: archives.count };
  }, { timeout: 120000, isolationLevel: "Serializable" });
}

async function main() {
  const path = process.argv[2];
  assert(path, "Pass a typed JSON export of the private workbook");
  const { rows, countBySheet } = parse(JSON.parse(await readFile(path, "utf8")));
  console.log({ countBySheet, totalCatalogEntries: rows.length });
  if (!process.argv.includes("--apply")) return;
  const connection = new URL(process.env.DATABASE_URL ?? "");
  const expected = process.argv.find((arg) => arg.startsWith("--expected-host="))?.slice(16);
  assert(expected && connection.hostname === expected, "Explicit database host verification is required");
  assert(connection.hostname.endsWith(".neon.tech") || (connection.hostname === "localhost" && connection.searchParams.get("schema")?.startsWith("combo_retail_")), "Use dedicated Neon or an isolated local schema");
  const prisma = new PrismaClient();
  try { console.log(await importCatalog(prisma, rows)); }
  finally { await prisma.$disconnect(); }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
