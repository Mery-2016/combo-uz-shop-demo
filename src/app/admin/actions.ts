"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DimoutLevel, MediaAssetType, OptionGroup, PricingRuleType, UserRole, Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/admin-access";
import { clearUserSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { demoChannels, logDemoEvent, type DemoChannel } from "@/lib/demo-integrations";

interface FormState { message: string; error?: boolean }

class FormError extends Error {}

function value(form: FormData, key: string, max = 160) {
  const entry = form.get(key);
  const result = typeof entry === "string" ? entry.trim() : "";
  if (result.length > max) throw new FormError(`Поле ${key} слишком длинное.`);
  return result;
}

function required(form: FormData, key: string, max?: number) {
  const result = value(form, key, max);
  if (!result) throw new FormError(`Заполните поле ${key}.`);
  return result;
}

function number(form: FormData, key: string, min: number, max = 2147483647, optional = false) {
  const raw = value(form, key);
  if (!raw && optional) return null;
  if (!raw || !/^\d+$/.test(raw) || !Number.isInteger(Number(raw)) || Number(raw) < min || Number(raw) > max) {
    throw new FormError(`Поле ${key} должно быть целым числом от ${min} до ${max}.`);
  }
  return Number(raw);
}

function choose<T extends string>(form: FormData, key: string, values: readonly T[]) {
  const field = values.find((item) => item === form.get(key));
  if (!field) throw new FormError(`Недопустимое значение поля ${key}.`);
  return field;
}

function slug(form: FormData, key = "slug") {
  const field = required(form, key, 80);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(field)) throw new FormError(`Поле ${key} допускает строчные латинские буквы, цифры, дефис и подчёркивание.`);
  return field;
}

function names(form: FormData) {
  return { nameRu: required(form, "nameRu"), nameUz: required(form, "nameUz") };
}

function fabricFields(form: FormData) {
  const colorHex = required(form, "colorHex", 7);
  if (!/^#[a-fA-F0-9]{6}$/.test(colorHex)) throw new FormError("Укажите цвет в формате #AABBCC.");
  return {
    ...names(form), sku: required(form, "sku", 80), collection: required(form, "collection"),
    colorGroup: slug(form, "colorGroup"), colorHex,
    dimoutLevel: value(form, "dimoutLevel") ? choose(form, "dimoutLevel", Object.values(DimoutLevel)) : null,
    pricePerSqmUzs: number(form, "pricePerSqmUzs", 1)!,
    cassettePricePerSqmUzs: number(form, "cassettePricePerSqmUzs", 1, 2147483647, true),
    miniPricePerSqmUzs: number(form, "miniPricePerSqmUzs", 1, 2147483647, true),
    plisseUpToHalfUzs: number(form, "plisseUpToHalfUzs", 1, 2147483647, true),
    plisseUpToOneUzs: number(form, "plisseUpToOneUzs", 1, 2147483647, true),
    isDemo: form.has("isDemo"), isActive: form.has("isActive"),
  };
}

function logChange(tx: Prisma.TransactionClient, actorUserId: string, entityType: string, entityId: string,
  oldValueJson: Prisma.InputJsonObject, newValueJson: Prisma.InputJsonObject, reason: string) {
  if (JSON.stringify(oldValueJson) === JSON.stringify(newValueJson)) return;
  return tx.priceAuditLog.create({ data: { actorUserId, entityType, entityId, oldValueJson, newValueJson, reason } });
}

function fabricPrices(data: ReturnType<typeof fabricFields>) {
  return {
    pricePerSqmUzs: data.pricePerSqmUzs, cassettePricePerSqmUzs: data.cassettePricePerSqmUzs,
    miniPricePerSqmUzs: data.miniPricePerSqmUzs, plisseUpToHalfUzs: data.plisseUpToHalfUzs, plisseUpToOneUzs: data.plisseUpToOneUzs,
  };
}

function mediaType(file: File, bytes: Buffer, kind: MediaAssetType) {
  if (kind === "MODEL_3D") {
    if (bytes.length >= 20 && bytes.toString("ascii", 0, 4) === "glTF" && bytes.readUInt32LE(4) === 2 && bytes.readUInt32LE(8) === bytes.length) return "model/gltf-binary";
    if (file.name.toLowerCase().endsWith(".gltf")) {
      const model = JSON.parse(bytes.toString("utf8")) as { asset?: { version?: string }; buffers?: { uri?: string }[]; images?: { uri?: string }[] };
      if (model.asset?.version === "2.0" && [...(model.buffers ?? []), ...(model.images ?? [])].every(({ uri }) => !uri || uri.startsWith("data:"))) return "model/gltf+json";
    }
    throw new FormError("Загрузите GLB 2.0 или GLTF 2.0 со встроенными текстурами и буферами.");
  }
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "image/png";
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") return "image/jpeg";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  throw new FormError("Для фото, текстур и схем доступны PNG, JPEG и WebP.");
}

export async function saveAdmin(_: FormState, form: FormData): Promise<FormState> {
  const actor = await requireAdmin();
  try {
    const kind = required(form, "kind");
    const id = value(form, "id");
    const reason = value(form, "reason", 300) || "Изменение в админ-панели";
    if (kind === "category") {
      const data = { ...names(form), slug: slug(form), descriptionRu: value(form, "descriptionRu", 5000),
        descriptionUz: value(form, "descriptionUz", 5000), sortOrder: number(form, "sortOrder", 0, 10000)!, isActive: form.has("isActive") };
      if (id) await prisma.category.update({ where: { id }, data });
      else await prisma.category.create({ data });
    } else if (kind === "product") {
      const pricingRuleType = choose(form, "pricingRuleType", Object.values(PricingRuleType));
      const data = {
        ...names(form), slug: slug(form), categoryId: required(form, "categoryId"),
        descriptionRu: value(form, "descriptionRu", 5000), descriptionUz: value(form, "descriptionUz", 5000),
        collection: value(form, "collection") || null, sunProtection: value(form, "sunProtection") || null,
        minWidthCm: number(form, "minWidthCm", 1, 1000)!, maxWidthCm: number(form, "maxWidthCm", 1, 1000)!,
        minHeightCm: number(form, "minHeightCm", 1, 1000)!, maxHeightCm: number(form, "maxHeightCm", 1, 1000)!,
        boxDepthMm: number(form, "boxDepthMm", 1, 2000, true), wallProjectionMm: number(form, "wallProjectionMm", 1, 2000, true),
        basePricePerSqmUzs: number(form, "basePricePerSqmUzs", 1, 2147483647, true), pricingRuleType,
        supportsPerSash: pricingRuleType !== "COMMON_RAIL", isDemo: form.has("isDemo"), isActive: form.has("isActive"),
      };
      if (data.minWidthCm > data.maxWidthCm || data.minHeightCm > data.maxHeightCm) throw new FormError("Минимальные размеры должны быть меньше максимальных.");
      await prisma.$transaction(async (tx) => {
        const fields = { pricingRuleType: true, basePricePerSqmUzs: true };
        const before = id ? await tx.product.findUniqueOrThrow({ where: { id }, select: fields }) : {};
        const product = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });
        await logChange(tx, actor.id, "Product", product.id, before, { pricingRuleType, basePricePerSqmUzs: product.basePricePerSqmUzs }, reason);
      }, { isolationLevel: "Serializable" });
    } else if (kind === "fabric") {
      const data = fabricFields(form);
      await prisma.$transaction(async (tx) => {
        const before = id ? fabricPrices(await tx.fabric.findUniqueOrThrow({ where: { id } })) : {};
        const fabric = id ? await tx.fabric.update({ where: { id }, data }) : await tx.fabric.create({ data });
        await logChange(tx, actor.id, "Fabric", fabric.id, before, fabricPrices(fabric), reason);
        const productId = value(form, "linkProductId");
        if (productId) await tx.productFabric.upsert({
          where: { productId_fabricId: { productId, fabricId: fabric.id } },
          create: { productId, fabricId: fabric.id }, update: {},
        });
      }, { isolationLevel: "Serializable" });
    } else if (kind === "fabric-link") {
      const productId = required(form, "productId");
      const fabricId = required(form, "fabricId");
      const where = { productId_fabricId: { productId, fabricId } };
      const overridePricePerSqmUzs = number(form, "overridePricePerSqmUzs", 1, 2147483647, true);
      await prisma.$transaction(async (tx) => {
        const before = await tx.productFabric.findUnique({ where });
        if (form.has("unlink")) await tx.productFabric.deleteMany({ where: { productId, fabricId } });
        else await tx.productFabric.upsert({ where, create: { productId, fabricId, overridePricePerSqmUzs }, update: { overridePricePerSqmUzs } });
        await logChange(tx, actor.id, "ProductFabric", `${productId}:${fabricId}`,
          { linked: !!before, overridePricePerSqmUzs: before?.overridePricePerSqmUzs ?? null },
          { linked: !form.has("unlink"), overridePricePerSqmUzs: form.has("unlink") ? null : overridePricePerSqmUzs }, reason);
      }, { isolationLevel: "Serializable" });
    } else if (kind === "import") {
      const source = required(form, "tsv", 200000);
      const rows = source.split(/\r?\n/).filter((line) => line.trim()).map((line) => line.split("\t"));
      if (rows[0]?.[0]?.toLowerCase() === "sku") rows.shift();
      if (!rows.length || rows.length > 500) throw new FormError("Импортируйте от 1 до 500 строк за раз.");
      await prisma.$transaction(async (tx) => {
        const products = new Map((await tx.product.findMany({ select: { id: true, slug: true } })).map((product) => [product.slug, product.id]));
        for (const [index, row] of rows.entries()) {
          const [sku, collection, nameRu, nameUz, colorGroup, colorHex, dimoutLevel, pricePerSqmUzs, productSlug] = row;
          const productId = products.get(productSlug?.trim());
          if (row.length !== 9 || !productId) throw new FormError(`Строка ${index + 1}: проверьте столбцы и slug модели.`);
          const input = new FormData();
          for (const [key, entry] of Object.entries({ sku, collection, nameRu, nameUz, colorGroup, colorHex, dimoutLevel, pricePerSqmUzs })) input.set(key, entry);
          input.set("isDemo", "on");
          input.set("isActive", "on");
          const data = fabricFields(input);
          const fabric = await tx.fabric.create({ data });
          await tx.productFabric.create({ data: { productId, fabricId: fabric.id } });
          await logChange(tx, actor.id, "Fabric", fabric.id, {}, fabricPrices(fabric), "Импорт демо-тканей");
        }
      }, { timeout: 60000 });
    } else if (kind === "option") {
      const data = { ...names(form), code: slug(form, "code"), group: choose(form, "group", Object.values(OptionGroup)),
        priceDeltaUzs: number(form, "priceDeltaUzs", 0)!, isActive: form.has("isActive") };
      await prisma.$transaction(async (tx) => {
        const before = id ? await tx.option.findUniqueOrThrow({ where: { id }, select: { priceDeltaUzs: true, group: true } }) : null;
        if (before && before.group !== data.group) throw new FormError("Группа существующей опции фиксирована. Создайте новую опцию.");
        const option = id ? await tx.option.update({ where: { id }, data }) : await tx.option.create({ data });
        await logChange(tx, actor.id, "Option", option.id, before ? { priceDeltaUzs: before.priceDeltaUzs } : {}, { priceDeltaUzs: option.priceDeltaUzs }, reason);
      }, { isolationLevel: "Serializable" });
    } else if (kind === "compatibility") {
      const productId = required(form, "productId");
      const optionId = required(form, "optionId");
      const data = {
        isDefault: form.has("isDefault"),
        boxDepthMmOverride: number(form, "boxDepthMmOverride", 1, 2000, true),
        wallProjectionMmOverride: number(form, "wallProjectionMmOverride", 1, 2000, true),
      };
      await prisma.$transaction(async (tx) => {
        if (form.has("unlink")) {
          await tx.productOptionCompatibility.deleteMany({ where: { productId, optionId } });
          return;
        }
        if (data.isDefault) {
          const option = await tx.option.findUniqueOrThrow({ where: { id: optionId }, select: { group: true } });
          await tx.productOptionCompatibility.updateMany({ where: { productId, option: { group: option.group } }, data: { isDefault: false } });
        }
        await tx.productOptionCompatibility.upsert({
          where: { productId_optionId: { productId, optionId } }, update: data, create: { productId, optionId, ...data },
        });
      }, { isolationLevel: "Serializable" });
    } else if (kind === "prepayment") {
      const key = "prepaymentConfig";
      const valueJson = { defaultPercent: number(form, "defaultPercent", 1, 100)!, noteRu: value(form, "noteRu", 5000), noteUz: value(form, "noteUz", 5000) };
      await prisma.$transaction(async (tx) => {
        const before = await tx.siteSetting.findUnique({ where: { key } });
        await tx.siteSetting.upsert({ where: { key }, create: { key, valueJson }, update: { valueJson } });
        await logChange(tx, actor.id, "SiteSetting", key, (before?.valueJson ?? {}) as Prisma.InputJsonObject, valueJson, reason);
      }, { isolationLevel: "Serializable" });
    } else if (kind === "page") {
      const slug = choose(form, "slug", ["terms", "contacts"]);
      const data = { titleRu: required(form, "titleRu"), titleUz: required(form, "titleUz"), bodyRu: required(form, "bodyRu", 10000), bodyUz: required(form, "bodyUz", 10000) };
      await prisma.sitePage.upsert({ where: { slug }, create: { slug, ...data }, update: data });
      revalidatePath(`/info/${slug}`);
    } else if (kind === "assign") {
      const sellerId = value(form, "sellerId") || null;
      await prisma.$transaction(async (tx) => {
        if (sellerId && !await tx.user.findFirst({ where: { id: sellerId, role: "SELLER" }, select: { id: true } })) throw new FormError("Выберите сотрудника с ролью продавца.");
        const order = await tx.order.update({ where: { id }, data: { sellerId }, select: { leadId: true } });
        if (order.leadId) {
          await tx.measurementLead.update({ where: { id: order.leadId }, data: { assignedSellerId: sellerId } });
          await tx.measurementLead.updateMany({
            where: { id: order.leadId, status: { in: ["NEW", "ASSIGNED"] } },
            data: { status: sellerId ? "ASSIGNED" : "NEW" },
          });
        }
      }, { isolationLevel: "Serializable" });
    } else if (kind === "user") {
      const email = required(form, "email").toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FormError("Проверьте адрес электронной почты.");
      const role = choose(form, "role", Object.values(UserRole));
      if (id === actor.id && role !== "ADMIN") throw new FormError("Текущий администратор не может снять собственную роль.");
      const password = value(form, "password", 128);
      if ((!id || password) && password.length < 12) throw new FormError("Используйте пароль от 12 символов.");
      const data = { email, name: required(form, "name"), role, preferredLocale: choose(form, "preferredLocale", ["ru", "uz-Latn"]) };
      if (id) await prisma.$transaction(async (tx) => {
        const previous = await tx.user.findUniqueOrThrow({ where: { id }, select: { role: true } });
        if (previous.role === "SELLER" && role !== "SELLER" && await tx.order.findFirst({ where: { sellerId: id, status: { notIn: ["COMPLETED", "CANCELLED"] } }, select: { id: true } })) {
          throw new FormError("Назначьте другого продавца открытым заказам перед сменой роли.");
        }
        await tx.user.update({ where: { id }, data: { ...data, ...(password ? { passwordHash: hashPassword(password) } : {}) } });
        if (password || previous.role !== role) await tx.session.deleteMany({ where: { userId: id } });
      });
      else await prisma.user.create({ data: { ...data, passwordHash: hashPassword(password) } });
    } else if (kind === "media") {
      const assetType = choose(form, "assetType", Object.values(MediaAssetType));
      const productId = value(form, "productId") || null;
      const fabricId = value(form, "fabricId") || null;
      if (assetType === "TEXTURE" ? !fabricId || !!productId : !productId || !!fabricId) {
        throw new FormError("Выберите ткань для текстуры или модель для остальных материалов.");
      }
      const file = form.get("file");
      if (!(file instanceof File) || !file.size || file.size > 3 * 1024 * 1024) throw new FormError("Загрузите файл размером до 3 МБ.");
      const fileBytes = Buffer.from(await file.arrayBuffer());
      const contentType = mediaType(file, fileBytes, assetType);
      const id = randomUUID();
      const url = `/api/media/${id}`;
      await prisma.$transaction(async (tx) => {
        await tx.mediaAsset.create({ data: { id, url, contentType, fileBytes, assetType, productId, fabricId,
          sortOrder: number(form, "sortOrder", 0, 10000)!, metaJson: { filename: file.name.slice(0, 180) } } });
        if (assetType === "TEXTURE" && fabricId) await tx.fabric.update({ where: { id: fabricId }, data: { textureUrl: url } });
      });
    } else if (kind === "simulate-integration") {
      const channel = choose(form, "channel", Object.keys(demoChannels) as DemoChannel[]);
      await logDemoEvent(prisma, channel, demoChannels[channel].event, `DEMO-${randomUUID().slice(0, 12)}`);
    } else {
      throw new FormError("Эта операция недоступна.");
    }
    revalidatePath("/admin", "layout");
    revalidatePath("/catalog", "layout");
    return { message: "Сохранено." };
  } catch (error) {
    if (error instanceof FormError) return { error: true, message: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { error: true, message: "Такое имя, артикул или адрес уже используется." };
      if (error.code === "P2034") return { error: true, message: "Запись недавно изменилась. Обновите страницу и повторите операцию." };
      if (error.code === "P2003" || error.code === "P2025") return { error: true, message: "Связанная запись недоступна." };
    }
    console.error("Admin update failed", error instanceof Error ? error.name : typeof error);
    return { error: true, message: "Не удалось сохранить данные. Проверьте заполнение формы." };
  }
}

export async function adminLogout() {
  await clearUserSession();
  redirect("/staff/login");
}
