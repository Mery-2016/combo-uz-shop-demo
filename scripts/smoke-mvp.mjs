import assert from "node:assert/strict";
import { existsSync } from "node:fs";

// Run against a local instance connected to a disposable, seeded PostgreSQL schema.
const base = new URL(process.argv[2] ?? "http://localhost:3100");
const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
const retail = process.env.COMBO_RETAIL_TEST === "1";
assert(local || (base.protocol === "https:" && /^combo-uz-shop-demo(?:-[a-z0-9-]+)?\.vercel\.app$/.test(base.hostname)), "Use an isolated local instance or the COMBO demo deployment");
if (!local && existsSync("mvp-demo-credentials.txt")) process.loadEnvFile("mvp-demo-credentials.txt");
function credentials(role) {
  const password = process.env[`DEMO_${role.toUpperCase()}_PASSWORD`] ?? (local ? `${role}123` : "");
  assert(password, `Set DEMO_${role.toUpperCase()}_PASSWORD`);
  return { email: `${role}@${local ? "combo.uz" : "combo-demo.example"}`, password };
}

function session() {
  const cookies = new Map();
  return async (path, { body, headers, status = 200 } = {}) => {
    const response = await fetch(new URL(path, base), {
      redirect: "manual",
      method: body === undefined ? "GET" : "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
        ...headers,
      },
    });
    for (const line of response.headers.getSetCookie()) {
      const [name, value] = line.split(";", 1)[0].split("=");
      cookies.set(name, value);
    }
    assert.equal(response.status, status, `${path}: expected HTTP ${status}, got ${response.status}`);
    if (response.headers.get("Content-Type")?.includes("application/json")) return response.json();
    return response.text();
  };
}

const guest = session();
const seller = session();
const outsider = session();
const admin = session();
assert.match(await guest("/configurator"), /COMBO/);
assert.deepEqual((await guest("/api/orders")).orders, []);
await guest("/staff/leads", { status: 307 });
await outsider("/api/auth/login", { body: credentials("buyer") });
await outsider("/staff/leads", { status: 404 });
await outsider("/api/staff/leads", { status: 403 });
await outsider("/admin", { status: 404 });
await seller("/api/auth/login", { body: { ...credentials("seller"), staffOnly: true } });
await seller("/admin", { status: 404 });
await admin("/api/auth/login", { body: { ...credentials("admin"), staffOnly: true } });
assert.match(await admin("/admin"), /Управление магазином/);
for (const section of ["catalog", "fabrics", "options", "pricing", "media", "translations", "orders", "users", "integrations"]) {
  assert.match(await admin(`/admin/${section}`), /Управление магазином/);
}

const catalog = await guest("/api/catalog");
assert.equal(catalog.categories.length, 12);
assert.equal(catalog.fabrics.length, retail ? 90 : 20);
const categoriesWithPrices = new Set(["day-night", "rollo", "double", "roman", "tulle", "plisse", "cassette", "mini"]);
const shapes = {
  "day-night": "roller", rollo: "roller", double: "double", dikey: "vertical", tulle: "vertical-sheer",
  "vertical-tulle": "vertical-sheer", plisse: "pleated", cassette: "roller", mini: "roller",
  "horizontal-alu": "horizontal", "photo-print": "printed", roman: "roman",
};
for (const category of catalog.categories) {
  const listing = await guest(`/api/catalog?view=cards&category=${category.slug}`);
  if (!retail || categoriesWithPrices.has(category.slug)) assert(listing.cards.length, `Catalog category ${category.slug} is populated`);
  else {
    assert.equal(listing.cards.length, 0);
    assert(listing.previewModels.length, `Catalog category ${category.slug} lists visual models`);
  }
  assert(listing.cards.every((card) => card.categorySlug === category.slug));
  const card = listing.cards[0];
  const model = listing.previewModels[0];
  const productPage = await guest(`/catalog/${category.slug}/${card?.productSlug ?? model.slug}${card ? `?fabric=${card.id}` : ""}`);
  assert(productPage.includes(`data-blind-shape="${shapes[category.slug]}"`), `Catalog category ${category.slug} renders its preview`);
  assert(productPage.includes(`/configurator?product=${card?.productId ?? model.id}`));
}
const firstCatalogPage = await guest("/api/catalog?view=cards&page=1");
assert.equal(firstCatalogPage.cards.length, 12);
assert(firstCatalogPage.hasNext);
const secondCatalogPage = await guest("/api/catalog?view=cards&page=2");
assert(secondCatalogPage.cards.every((card) => !firstCatalogPage.cards.some(
  (first) => card.id === first.id && card.productId === first.productId,
)));
const miniSamples = await guest("/api/catalog?view=cards&category=mini&maxPrice=150000");
assert(miniSamples.cards.length > 0 && miniSamples.cards.every((card) => card.pricePerSqmUzs <= 150000));
const plisse = catalog.products.find(({ pricingRuleType }) => pricingRuleType === "PLISSE");
assert(plisse);
const plisseSample = plisse.productFabrics[0].fabric;
const plisseWindow = {
  label: "MVP Plisse", productId: plisse.id, fabricId: plisseSample.id, sashes: [
    { widthCm: 45, heightCm: 110 }, { widthCm: 50, heightCm: 100 }, { widthCm: 50, heightCm: 199 },
    { widthCm: 100, heightCm: 100 }, { widthCm: 120, heightCm: 150 },
  ],
};
const plisseQuote = await guest("/api/configurations", { body: { windows: [plisseWindow], quoteOnly: true } });
assert.deepEqual(plisseQuote.windows[0].sashes.map(({ actualSqm }) => actualSqm), [0.495, 0.5, 0.995, 1, 1.8]);
assert.deepEqual(plisseQuote.windows[0].sashes.map(({ billableSqm }) => billableSqm), [0.5, 1, 1, 1, 1.8]);
assert.deepEqual(plisseQuote.windows[0].sashes.map(({ subtotalUzs }) => subtotalUzs), [
  plisseSample.plisseUpToHalfUzs, plisseSample.plisseUpToOneUzs, plisseSample.plisseUpToOneUzs,
  plisseSample.plisseUpToOneUzs, Math.round(plisseSample.plisseUpToOneUzs * 1.8),
]);
if (retail) {
  const priceCases = [
    { slug: "day-night-mini", category: "mini", widths: [50, 50, 50], total: (f) => f.miniPricePerSqmUzs * 3 },
    { slug: "rollo-cassette", category: "cassette", widths: [50], total: (f) => f.cassettePricePerSqmUzs },
    { slug: "plisse-standard", category: "plisse", widths: [40, 60, 120], total: (f) => f.plisseUpToHalfUzs + f.plisseUpToOneUzs + Math.round(f.plisseUpToOneUzs * 1.2) },
  ];
  for (const { slug, category, widths, total } of priceCases) {
    const product = catalog.products.find((item) => item.slug === slug);
    const fabric = product?.productFabrics[0]?.fabric;
    assert(fabric);
    const listing = await guest(`/api/catalog?view=cards&category=${category}&q=${encodeURIComponent(fabric.nameRu)}`);
    assert(listing.cards.some((card) => card.id === fabric.id && card.productId === product.id && card.sku === null));
    const sashes = widths.map((widthCm) => ({ widthCm, heightCm: 100 }));
    const data = { windows: [{ productId: product.id, fabricId: fabric.id, sashes }] };
    const quote = await guest("/api/configurations", { body: { ...data, quoteOnly: true } });
    assert.equal(quote.estimatedTotalUzs, total(fabric));
    const saved = await guest("/api/configurations", { body: data, status: 201 });
    assert.equal(saved.configuration.estimatedTotalUzs, total(fabric));
    assert.equal(saved.configuration.estimatedTotalUzs, quote.windows[0].subtotalUzs);
  }
}
const product = catalog.products.find(({ pricingRuleType }) => pricingRuleType === "COMMON_RAIL");
assert(product, "The seed must contain a common-rail product");
const fabric = product.productFabrics[0].fabric;
if (retail) assert.match(await guest(`/catalog/day-night/${product.slug}?fabric=${fabric.id}`), /UZS/);
const mechanism = product.optionCompatibility.find(({ option }) => option.isActive && option.group === "MECHANISM" && option.priceDeltaUzs > 0)?.option;
const window = {
  label: "MVP Smoke Window",
  productId: product.id,
  fabricId: fabric.id,
  mechanismCode: mechanism?.code,
  mountTypeCode: "mount_wall",
  controlSide: "RIGHT",
  sashes: [{ widthCm: 120, heightCm: 150 }],
};

const { configuration } = await guest("/api/configurations", { body: { windows: [window, plisseWindow] }, status: 201 });
assert(configuration.estimatedTotalUzs > 0);
assert.equal(configuration.requiresManagerReview, false);
if (retail) assert.equal(configuration.estimatedTotalUzs, Math.round(fabric.pricePerSqmUzs * 1.8) + plisseQuote.estimatedTotalUzs);
assert.equal(configuration.windows[0].optionsCostUzs, mechanism?.priceDeltaUzs ?? 0);
const leadData = { name: "MVP Smoke Test", phone: "+998900000000", cityType: "TASHKENT", agreedTerms: true };
await outsider("/api/leads", { body: { ...leadData, linkedConfigurationId: configuration.id }, status: 404 });
const { order } = await guest("/api/leads", { body: { ...leadData, linkedConfigurationId: configuration.id, reviewOnly: true }, status: 201 });
assert.match(await guest(`/orders/${order.id}`), new RegExp(order.orderNumber));
await outsider(`/orders/${order.id}`, { status: 404 });
assert.match(await seller("/staff/leads"), new RegExp(order.orderNumber));
assert.match(await seller(`/staff/orders/${order.id}`), /Подготовить смету/);

const estimateData = { orderId: order.id, prepaymentPercent: 50, windows: [window, plisseWindow].map((item, index) => ({
  ...item, windowLabel: item.label, optionsCostUzs: configuration.windows[index].optionsCostUzs,
})) };
const first = await seller("/api/staff/estimates", { body: { orderId: order.id, prepaymentPercent: 50 }, status: 201 });
assert.equal(first.estimate.totalUzs, configuration.estimatedTotalUzs);
const { estimate } = await seller("/api/staff/estimates", { body: estimateData, status: 201 });
assert.equal(estimate.totalUzs, configuration.estimatedTotalUzs);
assert.equal(estimate.prepaymentUzs, Math.round(estimate.totalUzs / 2));
const approve = `/api/orders/${order.id}/approve-estimate`;
await guest(approve, { body: { estimateId: first.estimate.id }, status: 409 });
await guest(`/checkout/${estimate.id}`, { status: 404 });
await guest(approve, { body: { estimateId: estimate.id } });
await seller("/api/staff/estimates", { body: estimateData, status: 409 });
const checkout = await guest(`/checkout/${estimate.id}`);
assert.match(checkout, /DOO PAYMENTS/);
assert.match(checkout, /Фактическая площадь|Haqiqiy maydon/);
assert.match(checkout, /Расчётная площадь|Hisobiy maydon/);
assert.match(checkout, /0[,.]495/);
await seller("/api/payments/doo/create", { body: { estimateId: estimate.id }, status: 409 });
const priceChange = { fabricId: fabric.id, pricePerSqmUzs: fabric.pricePerSqmUzs + 1000, reason: "MVP smoke audit" };
await seller("/api/admin/pricing", { body: priceChange, status: 403 });
if (!retail || local) {
  try {
    await admin("/api/admin/pricing", { body: priceChange });
    assert.match(await admin("/admin/pricing"), /MVP smoke audit/);
    assert.equal((await guest("/api/orders")).orders[0].finalTotalUzs, estimate.totalUzs);
    if (retail) {
      const refreshed = await guest("/api/configurations", { body: { windows: [window], quoteOnly: true } });
      assert.equal(refreshed.estimatedTotalUzs, Math.round((fabric.pricePerSqmUzs + 1000) * 1.8));
    }
  } finally {
    await admin("/api/admin/pricing", { body: { ...priceChange, pricePerSqmUzs: fabric.pricePerSqmUzs, reason: "MVP smoke reset" } });
  }
}

const paymentPath = "/api/payments/doo/create";
const failure = await guest(paymentPath, { body: { estimateId: estimate.id, scenario: "fail" } });
assert.equal(failure.payment.status, "FAILED");
const success = await guest(paymentPath, { body: { estimateId: estimate.id, scenario: "success" } });
assert.equal(success.payment.status, "SUCCEEDED");
assert.equal(success.payment.amountUzs, estimate.prepaymentUzs);
await guest(paymentPath, { body: { estimateId: estimate.id }, status: 409 });

const replay = () => guest("/api/webhooks/doo-payments", {
  body: success.webhookPayload, headers: { "x-doo-signature": success.webhookSignature },
});
for (const result of await Promise.all([replay(), replay()])) assert.equal(result.deduplicated, true);
const statusPath = `/api/staff/orders/${order.id}/status`;
await seller(statusPath, { body: { status: "INSTALLATION" }, status: 409 });
for (const status of ["IN_PRODUCTION", "INSTALLATION", "COMPLETED"]) {
  await seller(statusPath, { body: { status } });
}
assert.equal((await guest("/api/orders")).orders[0].status, "COMPLETED");
const renderedOrder = await guest(`/orders/${order.id}`);
assert.match(renderedOrder, /Оплата прошла|To‘lov muvaffaqiyatli/);
assert.match(renderedOrder, /Оплата отклонена|To‘lov rad etildi/);
const integrationLog = await admin("/admin/integrations");
assert.match(integrationLog, /form.received/);
assert.match(integrationLog, /estimate.ready/);
assert.match(integrationLog, /prepayment.confirmed/);

const walkIn = session();
const unsized = await walkIn("/api/leads", { body: {
  ...leadData, cityType: "REGION", preferredProductId: product.id, preferredFabricId: fabric.id,
}, status: 201 });
assert.equal((await walkIn("/api/orders")).orders[0].id, unsized.order.id);
const assigned = (await seller("/api/staff/leads")).leads.find(({ id }) => id === unsized.lead.id);
assert.equal(assigned.noMeasurementsYet, true);
assert.equal(assigned.cityType, "REGION");
assert.equal(assigned.preferredFabricId, fabric.id);
assert.equal(assigned.preferredProductId, product.id);
console.log(retail ? "Retail smoke passed: 90 entries, filters, printed prices, common/cassette/mini/Plisse, cart quote, role isolation, estimates and test checkout." : "Demo smoke passed: catalog, role isolation, admin pricing, test payment and fulfillment.");
