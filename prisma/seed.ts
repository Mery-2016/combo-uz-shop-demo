import { PrismaClient, UserRole, DimoutLevel, OptionGroup, PricingRuleType } from "@prisma/client";
import crypto from "crypto";
import { seedCatalogFamilies } from "./catalog-fixtures";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding COMBO.UZ database...");
  const url = process.env.DATABASE_URL;
  const isLocal = !!url && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  const demoPasswords = {
    BUYER: process.env.DEMO_BUYER_PASSWORD,
    SELLER: process.env.DEMO_SELLER_PASSWORD,
    ADMIN: process.env.DEMO_ADMIN_PASSWORD,
  };
  if (!isLocal && Object.values(demoPasswords).some((password) => !password || password.length < 16)) {
    throw new Error("Seeding a remote demo requires three DEMO_*_PASSWORD variables of at least 16 characters.");
  }

  // 1. Users (BUYER, SELLER, ADMIN)
  const users = [
    {
      email: isLocal ? "buyer@combo.uz" : "buyer@combo-demo.example",
      name: "Тестовый покупатель",
      role: UserRole.BUYER,
      password: "buyer123",
      preferredLocale: "ru",
    },
    {
      email: isLocal ? "seller@combo.uz" : "seller@combo-demo.example",
      name: "Тестовый продавец",
      role: UserRole.SELLER,
      password: "seller123",
      preferredLocale: "ru",
    },
    {
      email: isLocal ? "admin@combo.uz" : "admin@combo-demo.example",
      name: "Тестовый администратор",
      role: UserRole.ADMIN,
      password: "admin123",
      preferredLocale: "ru",
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        name: u.name,
        role: u.role,
        passwordHash: hashPassword(demoPasswords[u.role] ?? u.password),
        preferredLocale: u.preferredLocale,
      },
    });
  }

  // 2. Site Settings & Pages
  await prisma.siteSetting.upsert({
    where: { key: "prepaymentConfig" },
    update: {},
    create: {
      key: "prepaymentConfig",
      valueJson: {
        defaultPercent: 50,
        noteRu: "Точные условия предоплаты согласуются с владельцем COMBO.UZ. Сейчас действует демо-параметр 50%.",
        noteUz: "Oldindan to‘lovning aniq shartlari COMBO.UZ rahbariyati bilan kelishiladi. Hozircha 50% demo parametri amal qiladi.",
      },
    },
  });

  await prisma.sitePage.upsert({
    where: { slug: "terms" },
    update: {},
    create: {
      slug: "terms",
      titleRu: "Условия замера, оплаты и установки COMBO.UZ",
      titleUz: "COMBO.UZ o‘lchash, to‘lov va o‘rnatish shartlari",
      bodyRu:
        "В городе Ташкент при оформлении заказа выезд дизайнера с образцами, замер и стандартная установка бесплатны. При отказе от заказа после выезда специалиста стоимость выезда составляет 100 000 сум. За пределами Ташкента условия выезда и доставки согласуются с менеджером индивидуально. Для запуска индивидуального заказа в производство требуется предоплата (демо-режим DOO PAYMENTS на первом этапе).",
      bodyUz:
        "Toshkent shahrida buyurtma rasmiylashtirilganda dizayner tashrifi, o‘lchash va standart o‘rnatish bepul. Mutaxassis tashrifidan so‘ng buyurtma rad etilsa, tashrif narxi 100 000 so‘mni tashkil etadi. Toshkentdan tashqarida shartlar menejer bilan alohida kelishiladi. Buyurtmani ishlab chiqarishga tushirish uchun oldindan to‘lov talab qilinadi (1-bosqichda DOO PAYMENTS demo rejimi).",
    },
  });

  await prisma.sitePage.upsert({
    where: { slug: "contacts" },
    update: {},
    create: {
      slug: "contacts",
      titleRu: "Контакты COMBO.UZ",
      titleUz: "COMBO.UZ aloqa ma’lumotlari",
      bodyRu:
        "Шоурум и выездной сервис в Ташкенте, доставка по всему Узбекистану. Телефон консультаций и замера: +998 (90) 000-00-00 (демо-контакт). Режим работы: Пн–Сб 09:00–19:00.",
      bodyUz:
        "Toshkentda shourum va o‘lchash xizmati, butun O‘zbekiston bo‘ylab yetkazib berish. Aloqa telefoni: +998 (90) 000-00-00 (demo kontakt). Ish vaqti: Du–Sha 09:00–19:00.",
    },
  });

  // 3. 12 Categories (with Stage 1 primary focus on Day & Night, rest ready for catalog)
  const categoriesData = [
    {
      slug: "day-night",
      nameRu: "День и Ночь",
      nameUz: "Kun va Tun",
      descriptionRu: "Рулонные шторы «День-Ночь» (Зебра / Комбо) с чередованием плотных и прозрачных полос.",
      descriptionUz: "Qalin va shaffof chiziqlari almashib turuvchi «Kun va Tun» (Zebra / Kombo) rolikli pardalari.",
      sortOrder: 1,
    },
    {
      slug: "rollo",
      nameRu: "Ролло",
      nameUz: "Rollo",
      descriptionRu: "Классические цельные рулонные шторы (полупрозрачные, Dimout, Blackout).",
      descriptionUz: "Klassik yaxlit rolikli pardalar (yarim shaffof, Dimout, Blackout).",
      sortOrder: 2,
    },
    {
      slug: "double",
      nameRu: "Double",
      nameUz: "Double",
      descriptionRu: "Двойная система на одном карнизе: тюлевое полотно + плотный Blackout.",
      descriptionUz: "Bitta karnizda ikki qavatli tizim: tul mato + zich Blackout.",
      sortOrder: 3,
    },
    {
      slug: "dikey",
      nameRu: "Dikey",
      nameUz: "Dikey",
      descriptionRu: "Гибридная вертикальная тюлевая система с поворотом ламелей на 180°.",
      descriptionUz: "180° buriladigan gibrid vertikal tul tizimi.",
      sortOrder: 4,
    },
    {
      slug: "tulle",
      nameRu: "Тюлевые",
      nameUz: "Tul jalyuzilar",
      descriptionRu: "Тюлевые жалюзи с мягким рассеиванием света.",
      descriptionUz: "Yorug‘likni yumshoq tarqatuvchi tul jalyuzilar.",
      sortOrder: 5,
    },
    {
      slug: "vertical-tulle",
      nameRu: "Вертикальные тюлевые",
      nameUz: "Vertikal tul",
      descriptionRu: "Вертикальные тюлевые жалюзи для высоких и панорамных окон до 400 см.",
      descriptionUz: "400 sm gacha bo‘lgan baland va panoramali oynalar uchun vertikal tul jalyuzilar.",
      sortOrder: 6,
    },
    {
      slug: "plisse",
      nameRu: "Плиссе",
      nameUz: "Plisse",
      descriptionRu: "Шторы-гармошка в штапик окна, включая нестандартные формы и Honeycomb.",
      descriptionUz: "Deraza shtapikiga o‘rnatiladigan garmoshka pardalar va Honeycomb.",
      sortOrder: 7,
    },
    {
      slug: "cassette",
      nameRu: "Кассетные",
      nameUz: "Kassetali",
      descriptionRu: "Рулонные шторы в алюминиевом коробе с боковыми направляющими на каждую створку.",
      descriptionUz: "Har bir tabaqa uchun yon yo‘naltiruvchili va alyuminiy qutili rolikli pardalar.",
      sortOrder: 8,
    },
    {
      slug: "mini",
      nameRu: "Мини",
      nameUz: "Mini",
      descriptionRu: "Компактные открытые рулонные шторы на каждую створку без короба.",
      descriptionUz: "Qutisiz har bir tabaqaga o‘rnatiladigan ixcham ochiq rolikli pardalar.",
      sortOrder: 9,
    },
    {
      slug: "horizontal-alu",
      nameRu: "Горизонтальные алюминиевые",
      nameUz: "Gorizontal alyuminiy",
      descriptionRu: "Влагостойкие алюминиевые ламели 16 мм и 25 мм.",
      descriptionUz: "Namlikka chidamli 16 mm va 25 mm alyuminiy lamelalar.",
      sortOrder: 10,
    },
    {
      slug: "photo-print",
      nameRu: "Фотонанесение",
      nameUz: "Fototasvir",
      descriptionRu: "УФ-печать любого рисунка или логотипа на рулонных шторах.",
      descriptionUz: "Rolikli pardalarga har qanday rasm yoki logotipni UF-bosma qilish.",
      sortOrder: 11,
    },
    {
      slug: "roman",
      nameRu: "Римские",
      nameUz: "Rim pardalari",
      descriptionRu: "Текстильные шторы, собирающиеся в ровные горизонтальные складки.",
      descriptionUz: "Ko‘tarilganda tekis gorizontal taxlamalarga yig‘iladigan mato pardalar.",
      sortOrder: 12,
    },
  ];

  const categoriesBySlug: Record<string, string> = {};
  for (const cat of categoriesData) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
    categoriesBySlug[cat.slug] = saved.id;
  }

  // 4. Options (Mechanisms, Control Side, Mounting)
  const optionsData = [
    { group: OptionGroup.MECHANISM, code: "mech_common_chain", nameRu: "Общий алюминиевый карниз (цепочка)", nameUz: "Umumiy alyuminiy karniz (zanjir)", priceDeltaUzs: 0 },
    { group: OptionGroup.MECHANISM, code: "mech_cassette_uni", nameRu: "Кассетный короб UNI + направляющие", nameUz: "Kasseta qutisi UNI + yo‘naltirgichlar", priceDeltaUzs: 0 },
    { group: OptionGroup.MECHANISM, code: "mech_mini_open", nameRu: "Открытый вал Мини + леска/магниты", nameUz: "Ochiq val Mini + leska/magnit", priceDeltaUzs: 0 },
    { group: OptionGroup.MECHANISM, code: "mech_plisse_handle", nameRu: "Ручное управление за профиль", nameUz: "Profil orqali qo‘lda boshqarish", priceDeltaUzs: 0 },
    { group: OptionGroup.MECHANISM, code: "mech_motorized_remote", nameRu: "Электропривод с пультом (Tuya/Dooya)", nameUz: "Pultli elektr yuritgich (Tuya/Dooya)", priceDeltaUzs: 450000 },

    { group: OptionGroup.CONTROL_SIDE, code: "side_left", nameRu: "Управление слева (со стороны петель)", nameUz: "Boshqaruv chap tomonda", priceDeltaUzs: 0 },
    { group: OptionGroup.CONTROL_SIDE, code: "side_right", nameRu: "Управление справа (со стороны петель)", nameUz: "Boshqaruv o‘ng tomonda", priceDeltaUzs: 0 },

    { group: OptionGroup.MOUNTING, code: "mount_wall", nameRu: "На стену над проёмом (+10–15 см сбоку, +15–20 см сверху)", nameUz: "Devorga ochilma ustiga (+10–15 sm yon, +15–20 sm tepa)", priceDeltaUzs: 0 },
    { group: OptionGroup.MOUNTING, code: "mount_ceiling", nameRu: "На потолок / в нишу", nameUz: "Shiftga / nishaga", priceDeltaUzs: 0 },
    { group: OptionGroup.MOUNTING, code: "mount_opening", nameRu: "Внутрь оконного проёма", nameUz: "Oyna ochilmasi ichiga", priceDeltaUzs: 0 },
    { group: OptionGroup.MOUNTING, code: "mount_sash_no_drill", nameRu: "На створку без сверления (3M / накидные)", nameUz: "Tabaqaga teshmasdan (3M / qisqich)", priceDeltaUzs: 0 },
    { group: OptionGroup.MOUNTING, code: "mount_frame_screw", nameRu: "На раму саморезами 12–16 мм", nameUz: "Romga 12–16 mm samorez bilan", priceDeltaUzs: 0 },
  ];

  const optionsByCode: Record<string, string> = {};
  for (const opt of optionsData) {
    const saved = await prisma.option.upsert({
      where: { code: opt.code },
      update: opt,
      create: opt,
    });
    optionsByCode[opt.code] = saved.id;
  }

  // 5. Products (Stage 1 flagship Day & Night common rail + Day & Night cassette/mini + Rollers ready)
  // Dimension limits taken directly from C:\Ai-support-agent (max 260x300 cm for Combo/Rollo, box projection 30-40 mm)
  const productsData = [
    {
      slug: "day-night-common-rail",
      categorySlug: "day-night",
      nameRu: "День и Ночь (общий алюминиевый карниз)",
      nameUz: "Kun va Tun (umumiy alyuminiy karniz)",
      descriptionRu:
        "Классическая система «День-Ночь» (Зебра / Комбо) на едином несущем карнизе для всего проёма или окна. Цельное полотно шириной до 260 см, высотой до 300 см.",
      descriptionUz:
        "Butun deraza ochilmasi uchun yagona alyuminiy karnizdagi «Kun va Tun» (Zebra / Kombo) tizimi. Yaxlit mato kengligi 260 sm gacha, bo‘yi 300 sm gacha.",
      collection: "COMBO STANDARD",
      pricingRuleType: PricingRuleType.COMMON_RAIL,
      supportsPerSash: false,
      minWidthCm: 40,
      maxWidthCm: 260,
      minHeightCm: 40,
      maxHeightCm: 300,
      boxDepthMm: 55,
      wallProjectionMm: 65,
      basePricePerSqmUzs: 105000,
      sunProtection: "85-95%",
      isDemo: false,
      compatibleOptions: [
        { code: "mech_common_chain", isDefault: true },
        { code: "mech_motorized_remote", isDefault: false },
        { code: "side_left", isDefault: false },
        { code: "side_right", isDefault: true },
        { code: "mount_wall", isDefault: true, wallProjectionMmOverride: 75 },
        { code: "mount_ceiling", isDefault: false, wallProjectionMmOverride: 60 },
        { code: "mount_opening", isDefault: false, wallProjectionMmOverride: 55 },
        { code: "mount_frame_screw", isDefault: false, wallProjectionMmOverride: 55 },
      ],
    },
    {
      slug: "day-night-cassette",
      categorySlug: "cassette",
      nameRu: "День и Ночь — Кассетная система (короб UNI)",
      nameUz: "Kun va Tun — Kassetali tizim (UNI quti)",
      descriptionRu:
        "Кассетная система с алюминиевым коробом (выступ 30–40 мм) и боковыми направляющими на каждую створку Akfa / Imzo. Расчёт ведётся по каждой створке отдельно (мин. 1 м²/створка).",
      descriptionUz:
        "Akfa / Imzo har bir tabaqasi uchun alyuminiy quti (30–40 mm bo‘rtib chiqadi) va yon yo‘naltirgichli kasseta tizimi. Har bir tabaqa alohida hisoblanadi (min. 1 m²/tabaqa).",
      collection: "COMBO CASSETTE",
      pricingRuleType: PricingRuleType.CASSETTE_MINI,
      supportsPerSash: true,
      minWidthCm: 30,
      maxWidthCm: 160,
      minHeightCm: 30,
      maxHeightCm: 240,
      boxDepthMm: 35,
      wallProjectionMm: 38,
      basePricePerSqmUzs: 220000,
      sunProtection: "90-100%",
      isDemo: false,
      compatibleOptions: [
        { code: "mech_cassette_uni", isDefault: true },
        { code: "side_left", isDefault: false },
        { code: "side_right", isDefault: true },
        { code: "mount_sash_no_drill", isDefault: true, boxDepthMmOverride: 35, wallProjectionMmOverride: 35 },
        { code: "mount_frame_screw", isDefault: false, boxDepthMmOverride: 38, wallProjectionMmOverride: 38 },
      ],
    },
    {
      slug: "day-night-mini",
      categorySlug: "mini",
      nameRu: "День и Ночь — Система Мини на створку",
      nameUz: "Kun va Tun — Tabaqaga Mini tizimi",
      descriptionRu:
        "Облегчённая открытая система на каждую створку с магнитной фиксацией или леской. Расчёт по каждой створке отдельно (мин. 1 м²/створка).",
      descriptionUz:
        "Magnit yoki leska bilan har bir tabaqaga o‘rnatiladigan yengil ochiq tizim. Har bir tabaqa alohida hisoblanadi (min. 1 m²/tabaqa).",
      collection: "COMBO MINI",
      pricingRuleType: PricingRuleType.CASSETTE_MINI,
      supportsPerSash: true,
      minWidthCm: 30,
      maxWidthCm: 150,
      minHeightCm: 30,
      maxHeightCm: 230,
      boxDepthMm: 32,
      wallProjectionMm: 42,
      basePricePerSqmUzs: 130000,
      sunProtection: "85-95%",
      isDemo: false,
      compatibleOptions: [
        { code: "mech_mini_open", isDefault: true },
        { code: "side_left", isDefault: false },
        { code: "side_right", isDefault: true },
        { code: "mount_sash_no_drill", isDefault: true },
        { code: "mount_frame_screw", isDefault: false },
      ],
    },
  ];

  const productsBySlug: Record<string, string> = {};
  for (const p of productsData) {
    const { categorySlug, compatibleOptions, ...rest } = p;
    const savedProduct = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        ...rest,
        categoryId: categoriesBySlug[categorySlug],
      },
      create: {
        ...rest,
        categoryId: categoriesBySlug[categorySlug],
      },
    });
    productsBySlug[p.slug] = savedProduct.id;

    for (const co of compatibleOptions) {
      await prisma.productOptionCompatibility.upsert({
        where: {
          productId_optionId: {
            productId: savedProduct.id,
            optionId: optionsByCode[co.code],
          },
        },
        update: {
          isDefault: co.isDefault,
          boxDepthMmOverride: (co as { boxDepthMmOverride?: number }).boxDepthMmOverride ?? null,
          wallProjectionMmOverride: (co as { wallProjectionMmOverride?: number }).wallProjectionMmOverride ?? null,
        },
        create: {
          productId: savedProduct.id,
          optionId: optionsByCode[co.code],
          isDefault: co.isDefault,
          boxDepthMmOverride: (co as { boxDepthMmOverride?: number }).boxDepthMmOverride ?? null,
          wallProjectionMmOverride: (co as { wallProjectionMmOverride?: number }).wallProjectionMmOverride ?? null,
        },
      });
    }
  }

  // 6. Fabrics for Day & Night (using official retail price collections from Ai-support-agent,
  // marked isDemo=true for visual swatches until real workshop texture photos are uploaded)
  const fabricsData = [
    {
      sku: "DN-NEW-01",
      collection: "NEW / PERFECT",
      nameRu: "День и Ночь NEW — Молочный белый",
      nameUz: "Kun va Tun NEW — Sut rang oq",
      colorGroup: "white",
      colorHex: "#F4F1EA",
      dimoutLevel: DimoutLevel.DAY_NIGHT,
      pricePerSqmUzs: 105000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 75, sheerPx: 50, solidColor: "#F4F1EA", sheerColor: "rgba(255,255,255,0.22)" },
      isDemo: true,
    },
    {
      sku: "DN-CHN-02",
      collection: "КОМБО КИТАЙ",
      nameRu: "Комбо Базовая — Светлый беж",
      nameUz: "Kombo Baza — Och bej",
      colorGroup: "beige",
      colorHex: "#E5D7C3",
      dimoutLevel: DimoutLevel.DAY_NIGHT,
      pricePerSqmUzs: 100000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 75, sheerPx: 50, solidColor: "#E5D7C3", sheerColor: "rgba(245,236,220,0.24)" },
      isDemo: true,
    },
    {
      sku: "DN-BMB-03",
      collection: "BMB / BAMBOO SOFT",
      nameRu: "Bamboo Soft — Песочный натуральный",
      nameUz: "Bamboo Soft — Tabiiy qum rang",
      colorGroup: "beige",
      colorHex: "#D1BA99",
      dimoutLevel: DimoutLevel.DAY_NIGHT,
      pricePerSqmUzs: 125000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 78, sheerPx: 48, solidColor: "#D1BA99", sheerColor: "rgba(232,216,192,0.24)" },
      isDemo: true,
    },
    {
      sku: "DN-TUR-04",
      collection: "КОМБО ТУРЦИЯ / MARAKESH",
      nameRu: "Marakesh Турция — Тёплый серый",
      nameUz: "Marakesh Turkiya — Iliq kulrang",
      colorGroup: "gray",
      colorHex: "#A6A8AB",
      dimoutLevel: DimoutLevel.DAY_NIGHT,
      pricePerSqmUzs: 150000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 80, sheerPx: 50, solidColor: "#A6A8AB", sheerColor: "rgba(210,215,220,0.22)" },
      isDemo: true,
    },
    {
      sku: "DN-IST-05",
      collection: "Z ISTANBUL / PURE",
      nameRu: "Istanbul Pure — Ореховый шоколад",
      nameUz: "Istanbul Pure — Yong‘oq shokolad",
      colorGroup: "brown",
      colorHex: "#6D5242",
      dimoutLevel: DimoutLevel.DAY_NIGHT,
      pricePerSqmUzs: 165000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 82, sheerPx: 50, solidColor: "#6D5242", sheerColor: "rgba(180,160,145,0.22)" },
      isDemo: true,
    },
    {
      sku: "DN-BLK-06",
      collection: "Z BLK01 / MILANO",
      nameRu: "Milano Blackout — Антрацит Графит",
      nameUz: "Milano Blackout — Antratsit Grafit",
      colorGroup: "graphite",
      colorHex: "#363B42",
      dimoutLevel: DimoutLevel.BLACKOUT,
      pricePerSqmUzs: 200000,
      cassettePricePerSqmUzs: 220000,
      miniPricePerSqmUzs: 130000,
      stripePatternJson: { solidPx: 85, sheerPx: 45, solidColor: "#363B42", sheerColor: "rgba(140,148,160,0.2)" },
      isDemo: true,
    },
    {
      sku: "DN-SNJ-07",
      collection: "КОМБО SNJ 5800",
      nameRu: "SNJ 5800 Премиум — Оливковый лён",
      nameUz: "SNJ 5800 Premium — Zaytun zig‘ir",
      colorGroup: "olive",
      colorHex: "#6F7B63",
      dimoutLevel: DimoutLevel.DIMOUT,
      pricePerSqmUzs: 230000,
      cassettePricePerSqmUzs: 250000,
      miniPricePerSqmUzs: 150000,
      stripePatternJson: { solidPx: 80, sheerPx: 50, solidColor: "#6F7B63", sheerColor: "rgba(210,220,200,0.22)" },
      isDemo: true,
    },
  ];

  const productIds = Object.values(productsBySlug);
  for (const f of fabricsData) {
    const savedFabric = await prisma.fabric.upsert({
      where: { sku: f.sku },
      update: f,
      create: f,
    });

    for (const productId of productIds) {
      await prisma.productFabric.upsert({
        where: {
          productId_fabricId: {
            productId,
            fabricId: savedFabric.id,
          },
        },
        update: {},
        create: {
          productId,
          fabricId: savedFabric.id,
        },
      });
    }
  }

  await prisma.$transaction((tx) => seedCatalogFamilies(tx, categoriesBySlug, optionsByCode), { timeout: 30000 });
  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
