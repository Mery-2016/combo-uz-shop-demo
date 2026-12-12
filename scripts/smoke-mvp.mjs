import assert from "node:assert/strict";
import { existsSync } from "node:fs";

// Run against a local instance connected to a disposable, seeded PostgreSQL schema.
const base = new URL(process.argv[2] ?? "http://localhost:3100");
const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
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
assert.equal(catalog.fabrics.length, 20);
for (const category of catalog.categories) {
  const listing = await guest(`/api/catalog?view=cards&category=${category.slug}`);
  assert(listing.cards.length, `Catalog category ${category.slug} is populated`);
  assert(listing.cards.every((card) => card.categorySlug === category.slug));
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
const { configuration: plisseConfig } = await guest("/api/configurations", { body: { windows: [{
  label: "MVP Plisse", productId: plisse.id, fabricId: plisseSample.id, sashes: [{ widthCm: 45, heightCm: 110 }],
}] }, status: 201 });
assert.equal(plisseConfig.requiresManagerReview, true);
const product = catalog.products.find(({ pricingRuleType }) => pricingRuleType === "COMMON_RAIL");
assert(product, "The seed must contain a common-rail product");
const fabric = product.productFabrics[0].fabric;
const mechanism = product.optionCompatibility.find(({ option }) => option.group === "MECHANISM" && option.priceDeltaUzs > 0)?.option;
const window = {
  label: "MVP Smoke Window",
  productId: product.id,
  fabricId: fabric.id,
  mechanismCode: mechanism?.code,
  mountTypeCode: "mount_wall",
  controlSide: "RIGHT",
  sashes: [{ widthCm: 120, heightCm: 150 }],
};

const { configuration } = await guest("/api/configurations", { body: { windows: [window] }, status: 201 });
assert(configuration.estimatedTotalUzs > 0);
assert.equal(configuration.windows[0].optionsCostUzs, mechanism?.priceDeltaUzs ?? 0);
const leadData = { name: "MVP Smoke Test", phone: "+998900000000", cityType: "TASHKENT", agreedTerms: true };
await outsider("/api/leads", { body: { ...leadData, linkedConfigurationId: configuration.id }, status: 404 });
const { order } = await guest("/api/leads", { body: { ...leadData, linkedConfigurationId: configuration.id, reviewOnly: true }, status: 201 });
assert.match(await guest(`/orders/${order.id}`), new RegExp(order.orderNumber));
await outsider(`/orders/${order.id}`, { status: 404 });
assert.match(await seller("/staff/leads"), new RegExp(order.orderNumber));
assert.match(await seller(`/staff/orders/${order.id}`), /Подготовить смету/);

const estimateData = { orderId: order.id, prepaymentPercent: 50, windows: [{
  ...window, windowLabel: window.label, optionsCostUzs: configuration.windows[0].optionsCostUzs,
}] };
const first = await seller("/api/staff/estimates", { body: estimateData, status: 201 });
const { estimate } = await seller("/api/staff/estimates", { body: estimateData, status: 201 });
assert.equal(estimate.totalUzs, configuration.estimatedTotalUzs);
assert.equal(estimate.prepaymentUzs, Math.round(estimate.totalUzs / 2));
const approve = `/api/orders/${order.id}/approve-estimate`;
await guest(approve, { body: { estimateId: first.estimate.id }, status: 409 });
await guest(`/checkout/${estimate.id}`, { status: 404 });
await guest(approve, { body: { estimateId: estimate.id } });
await seller("/api/staff/estimates", { body: estimateData, status: 409 });
assert.match(await guest(`/checkout/${estimate.id}`), /DOO PAYMENTS/);
await seller("/api/payments/doo/create", { body: { estimateId: estimate.id }, status: 409 });
const priceChange = { fabricId: fabric.id, pricePerSqmUzs: fabric.pricePerSqmUzs + 1000, reason: "MVP smoke audit" };
await seller("/api/admin/pricing", { body: priceChange, status: 403 });
try {
  await admin("/api/admin/pricing", { body: priceChange });
  assert.match(await admin("/admin/pricing"), /MVP smoke audit/);
  assert.equal((await guest("/api/orders")).orders[0].finalTotalUzs, estimate.totalUzs);
} finally {
  await admin("/api/admin/pricing", { body: { ...priceChange, pricePerSqmUzs: fabric.pricePerSqmUzs, reason: "MVP smoke reset" } });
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
assert.match(renderedOrder, /To‘lov muvaffaqiyatli/);
assert.match(renderedOrder, /To‘lov rad etildi/);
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
console.log("Demo smoke passed: 12 categories, 20 samples, catalog pagination and tariffs, Plisse review, role isolation, nine admin pages, audited pricing, immutable approved estimate, payment decline/retry/webhook replay, fulfillment, isolated notifications, and measurement with/without dimensions.");
