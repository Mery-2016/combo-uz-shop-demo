import Link from "next/link";
import { notFound } from "next/navigation";
import type { Category, Product, Fabric, Option } from "@prisma/client";
import type { ReactNode } from "react";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-access";
import { formatUzs } from "@/lib/calculator";
import { orderStatusLabels } from "@/lib/order-labels";
import { AdminForm } from "../AdminForm";
import { demoChannels, type DemoChannel } from "@/lib/demo-integrations";

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";
const pricingRules = [["COMMON_RAIL", "Общий карниз"], ["CASSETTE_MINI", "Кассетная / Мини"], ["PLISSE", "Плиссе"]];
const dimout = [["TULLE", "Прозрачная"], ["DIMOUT", "Полузатемнение"], ["BLACKOUT", "Полное затемнение"], ["DAY_NIGHT", "День и Ночь"]];
const groups = [["MECHANISM", "Механизм"], ["CONTROL_SIDE", "Сторона управления"], ["MOUNTING", "Крепление"]];
const localeOptions = [["ru", "Русский"], ["uz-Latn", "O‘zbekcha"]];
const roles = [["BUYER", "Покупатель"], ["SELLER", "Продавец"], ["ADMIN", "Администратор"]];
type Choices = readonly (readonly [string, string] | string[])[];

function Field({ name, label, value, type = "text", required = false }: {
  name: string; label: string; value?: string | number | null; type?: string; required?: boolean;
}) {
  return <label className="text-sm font-medium">{label}<input name={name} className={inputClass} defaultValue={value ?? ""} type={type} required={required}
    min={type === "number" ? 0 : undefined} step={type === "number" ? 1 : undefined} autoComplete={type === "password" ? "new-password" : undefined} /></label>;
}

function TextArea({ name, label, value, required = false }: { name: string; label: string; value?: string; required?: boolean }) {
  return <label className="text-sm font-medium sm:col-span-2">{label}<textarea name={name} className={inputClass} rows={3} defaultValue={value} required={required} /></label>;
}

function Select({ name, label, value, choices, empty }: { name: string; label: string; value?: string | null; choices: Choices; empty?: string }) {
  return <label className="text-sm font-medium">{label}<select name={name} className={inputClass} defaultValue={value ?? ""} required={!empty}>
    {empty && <option value="">{empty}</option>}
    {choices.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
  </select></label>;
}

function Check({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" name={name} defaultChecked={checked} />{label}</label>;
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
    <summary className="cursor-pointer font-semibold">{title}</summary><div className="mt-4">{children}</div>
  </details>;
}

function Names({ item }: { item?: { nameRu: string; nameUz: string } }) {
  return <><Field name="nameRu" label="Название по-русски" value={item?.nameRu} required /><Field name="nameUz" label="Название по-узбекски" value={item?.nameUz} required /></>;
}

function CategoryFields({ item }: { item?: Category }) {
  return <AdminForm kind="category" id={item?.id}>
    <Field name="slug" label="Slug категории" value={item?.slug} required /><Names item={item} />
    <TextArea name="descriptionRu" label="Описание по-русски" value={item?.descriptionRu} />
    <TextArea name="descriptionUz" label="Описание по-узбекски" value={item?.descriptionUz} />
    <Field name="sortOrder" label="Порядок" type="number" value={item?.sortOrder ?? 0} required />
    <Check name="isActive" label="Видна в каталоге" checked={item?.isActive ?? true} />
  </AdminForm>;
}

function ProductFields({ item, categories }: { item?: Product; categories: Choices }) {
  return <AdminForm kind="product" id={item?.id}>
    <Field name="slug" label="Slug модели" value={item?.slug} required /><Names item={item} />
    <Select name="categoryId" label="Категория" value={item?.categoryId ?? categories[0]?.[0]} choices={categories} />
    <TextArea name="descriptionRu" label="Описание по-русски" value={item?.descriptionRu} />
    <TextArea name="descriptionUz" label="Описание по-узбекски" value={item?.descriptionUz} />
    <Field name="collection" label="Коллекция" value={item?.collection} />
    <Field name="sunProtection" label="Солнцезащита" value={item?.sunProtection} />
    <Select name="pricingRuleType" label="Правило площади" value={item?.pricingRuleType ?? "COMMON_RAIL"} choices={pricingRules} />
    <Field name="minWidthCm" label="Мин. ширина, см" type="number" value={item?.minWidthCm ?? 30} required />
    <Field name="maxWidthCm" label="Макс. ширина, см" type="number" value={item?.maxWidthCm ?? 260} required />
    <Field name="minHeightCm" label="Мин. высота, см" type="number" value={item?.minHeightCm ?? 30} required />
    <Field name="maxHeightCm" label="Макс. высота, см" type="number" value={item?.maxHeightCm ?? 300} required />
    <Field name="boxDepthMm" label="Глубина короба, мм" type="number" value={item?.boxDepthMm} />
    <Field name="wallProjectionMm" label="Выступ, мм" type="number" value={item?.wallProjectionMm} />
    <Field name="basePricePerSqmUzs" label="Базовый тариф, UZS, если известен" type="number" value={item?.basePricePerSqmUzs} />
    <Field name="reason" label="Причина изменения правила или тарифа" />
    <Check name="isActive" label="Видна в каталоге" checked={item?.isActive ?? true} />
    <Check name="isDemo" label="Демо-модель" checked={item?.isDemo ?? true} />
  </AdminForm>;
}

function FabricFields({ item, products }: { item?: Fabric; products: Choices }) {
  return <AdminForm kind="fabric" id={item?.id}>
    <Field name="sku" label={item?.retailSource ? "Внутренний код позиции" : "Артикул"} value={item?.sku} required /><Names item={item} />
    <Field name="collection" label="Коллекция" value={item?.collection} required />
    <Field name="colorHex" label="Цвет" type="color" value={item?.colorHex ?? "#cbd5e1"} />
    <Field name="colorGroup" label="Группа цвета" value={item?.colorGroup} required />
    <Select name="dimoutLevel" label="Затемнение" value={item?.dimoutLevel} choices={dimout} empty="Не указано" />
    <Field name="pricePerSqmUzs" label={item?.plisseUpToOneUzs ? "Основной тариф для систем без ступеней, UZS/м²" : "Тариф для общего карниза, UZS/м²"} type="number" value={item?.pricePerSqmUzs} required />
    <Field name="cassettePricePerSqmUzs" label="Кассетные, UZS/м²" type="number" value={item?.cassettePricePerSqmUzs} />
    <Field name="miniPricePerSqmUzs" label="Мини, UZS/м²" type="number" value={item?.miniPricePerSqmUzs} />
    <Field name="plisseUpToHalfUzs" label="Плиссе до 0,5 м², UZS" type="number" value={item?.plisseUpToHalfUzs} />
    <Field name="plisseUpToOneUzs" label="Плиссе до 1 м² и тариф за м² свыше 1 м², UZS" type="number" value={item?.plisseUpToOneUzs} />
    {!item && <Select name="linkProductId" label="Добавить к модели" choices={products} empty="Выберите модель" />}
    <Field name="reason" label="Причина изменения тарифа" />
    <Check name="isActive" label="Видна в каталоге" checked={item?.isActive ?? true} />
    <Check name="isDemo" label="Демо-образец" checked={item?.isDemo ?? true} />
  </AdminForm>;
}

function OptionFields({ item }: { item?: Option }) {
  return <AdminForm kind="option" id={item?.id}>
    <Field name="code" label="Код опции" value={item?.code} required /><Names item={item} />
    <Select name="group" label="Группа" value={item?.group ?? "MECHANISM"} choices={groups} />
    <Field name="priceDeltaUzs" label="Доплата, UZS" type="number" value={item?.priceDeltaUzs ?? 0} required />
    <Field name="reason" label="Причина изменения доплаты" /><Check name="isActive" label="Активна" checked={item?.isActive ?? true} />
  </AdminForm>;
}

const headings: Record<string, string> = {
  catalog: "Категории и модели", fabrics: "Ткани", options: "Опции и совместимость", pricing: "Цены и журнал изменений",
  media: "Медиатека", translations: "Условия и контакты", orders: "Заявки и заказы", users: "Пользователи и роли", integrations: "Демо-интеграции",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-4"><h1 className="text-2xl font-bold">{title}</h1>{children}</section>;
}

export default async function AdminSection({ params, searchParams }: {
  params: Promise<{ section: string }>; searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requireAdmin();
  const [{ section }, query] = await Promise.all([params, searchParams]);
  if (!Object.hasOwn(headings, section)) notFound();
  const title = headings[section];

  if (section === "catalog") {
    const [categories, products] = await Promise.all([
      prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.product.findMany({ orderBy: { nameRu: "asc" } }),
    ]);
    const choices = categories.map(({ id, nameRu }) => [id, nameRu]);
    return <Section title={title}>
      <Row title="Добавить категорию"><CategoryFields /></Row>
      {categories.map((item) => <Row key={item.id} title={`${item.nameRu} · ${item.slug}`}><CategoryFields item={item} /></Row>)}
      <h2 className="text-lg font-bold">Модели</h2>
      <Row title="Добавить модель"><ProductFields categories={choices} /></Row>
      {products.map((item) => <Row key={item.id} title={`${item.nameRu} · ${item.slug}`}><ProductFields item={item} categories={choices} /></Row>)}
    </Section>;
  }
  if (section === "fabrics") {
    const search = (query.q ?? "").slice(0, 80);
    const page = Math.max(1, Math.min(1000, Number.parseInt(query.page ?? "1", 10) || 1));
    const [fabrics, products, fabricChoices] = await Promise.all([
      prisma.fabric.findMany({
        where: search ? { OR: [{ sku: { contains: search, mode: "insensitive" } }, { nameRu: { contains: search, mode: "insensitive" } }] } : {},
        orderBy: { sku: "asc" }, skip: (page - 1) * 25, take: 26,
        include: { productFabrics: { include: { product: { select: { nameRu: true } } } } },
      }),
      prisma.product.findMany({ select: { id: true, nameRu: true, slug: true }, orderBy: { nameRu: "asc" } }),
      prisma.fabric.findMany({ select: { id: true, sku: true }, orderBy: { sku: "asc" } }),
    ]);
    const productChoices = products.map(({ id, nameRu }) => [id, nameRu]);
    return <Section title={title}>
      <Row title="Добавить ткань"><FabricFields products={productChoices} /></Row>
      <Row title="Импортировать до 500 демо-образцов">
        <p className="mb-3 text-sm text-slate-600">Один образец на строку, разделитель — табуляция. Столбцы по порядку: SKU, коллекция, название RU, название UZ, группа цвета, HEX, затемнение, цена, slug модели.</p>
        <AdminForm kind="import" submit="Импортировать"><TextArea name="tsv" label="Строки TSV" required /></AdminForm>
      </Row>
      <Row title="Привязать ткань к модели или задать индивидуальный тариф">
        <AdminForm kind="fabric-link">
          <Select name="productId" label="Модель" choices={productChoices} /><Select name="fabricId" label="Артикул ткани" choices={fabricChoices.map(({ id, sku }) => [id, sku])} />
          <Field name="overridePricePerSqmUzs" label="Индивидуальный тариф, UZS/м²" type="number" /><Field name="reason" label="Причина изменения" />
        </AdminForm>
      </Row>
      <form className="flex max-w-md items-end gap-2"><Field name="q" label="Поиск по артикулу или названию" value={search} /><button className="rounded-lg border px-3 py-2 text-sm">Найти</button></form>
      {fabrics.slice(0, 25).map((item) => <Row key={item.id} title={`${item.sku} · ${item.nameRu}`}>
        <FabricFields item={item} products={productChoices} />
        <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
          {item.productFabrics.map((link) => <AdminForm key={link.id} kind="fabric-link">
            <input type="hidden" name="productId" value={link.productId} /><input type="hidden" name="fabricId" value={item.id} />
            <Field name="overridePricePerSqmUzs" label={`${link.product.nameRu} · тариф, UZS/м²`} value={link.overridePricePerSqmUzs} type="number" />
            <Check name="unlink" label="Убрать связь с моделью" />
          </AdminForm>)}
        </div>
      </Row>)}
      <div className="flex gap-4 text-sm">{page > 1 && <Link className="underline" href={`?q=${encodeURIComponent(search)}&page=${page - 1}`}>Назад</Link>}
        {fabrics.length > 25 && <Link className="underline" href={`?q=${encodeURIComponent(search)}&page=${page + 1}`}>Далее</Link>}</div>
    </Section>;
  }
  if (section === "options") {
    const [options, products] = await Promise.all([
      prisma.option.findMany({ orderBy: { group: "asc" } }),
      prisma.product.findMany({ include: { optionCompatibility: { include: { option: { select: { nameRu: true } } } } }, orderBy: { nameRu: "asc" } }),
    ]);
    const productChoices = products.map(({ id, nameRu }) => [id, nameRu]);
    return <Section title={title}>
      <Row title="Добавить опцию"><OptionFields /></Row>
      {options.map((item) => <Row key={item.id} title={item.nameRu}><OptionFields item={item} /></Row>)}
      <h2 className="text-lg font-bold">Матрица совместимости</h2>
      <Row title="Добавить совместимую опцию">
        <AdminForm kind="compatibility">
          <Select name="productId" label="Модель" choices={productChoices} />
          <Select name="optionId" label="Опция" choices={options.map(({ id, nameRu }) => [id, nameRu])} />
          <Field name="boxDepthMmOverride" label="Глубина короба для крепления, мм" type="number" />
          <Field name="wallProjectionMmOverride" label="Выступ для крепления, мм" type="number" />
          <Check name="isDefault" label="По умолчанию в группе" />
        </AdminForm>
      </Row>
      {products.map((product) => <Row key={product.id} title={`${product.nameRu} · ${product.optionCompatibility.length}`}>
        <div className="space-y-4">
          {product.optionCompatibility.map((link) => <div key={link.id} className="border-t pt-3">
            <p className="mb-2 text-sm font-semibold">{link.option.nameRu}</p>
            <AdminForm kind="compatibility">
              <input type="hidden" name="productId" value={product.id} /><input type="hidden" name="optionId" value={link.optionId} />
              <Field name="boxDepthMmOverride" label="Глубина, мм" type="number" value={link.boxDepthMmOverride} />
              <Field name="wallProjectionMmOverride" label="Выступ, мм" type="number" value={link.wallProjectionMmOverride} />
              <Check name="isDefault" label="По умолчанию" checked={link.isDefault} /><Check name="unlink" label="Убрать связь" />
            </AdminForm>
          </div>)}
        </div>
      </Row>)}
    </Section>;
  }
  if (section === "pricing") {
    const [setting, logs] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "prepaymentConfig" } }),
      prisma.priceAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { actor: { select: { name: true } } } }),
    ]);
    const config = setting?.valueJson as { defaultPercent?: number; noteRu?: string; noteUz?: string } | null;
    return <Section title={title}>
      <div className="flex flex-wrap gap-4 text-sm"><Link className="underline" href="/admin/fabrics">Тарифы тканей</Link><Link className="underline" href="/admin/catalog">Правила расчёта</Link><Link className="underline" href="/admin/options">Доплаты за опции</Link></div>
      <Row title="Тестовая предоплата">
        <AdminForm kind="prepayment"><Field name="defaultPercent" label="Предоплата, %" value={config?.defaultPercent ?? 50} type="number" required />
          <Field name="reason" label="Причина изменения" /><TextArea name="noteRu" label="Условия по-русски" value={config?.noteRu} /><TextArea name="noteUz" label="Условия по-узбекски" value={config?.noteUz} /></AdminForm>
      </Row>
      <h2 className="text-lg font-bold">Последние изменения</h2>
      {!logs.length && <p className="text-sm">Записей пока нет.</p>}
      {logs.map((log) => <Row key={log.id} title={`${log.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })} · ${log.actor?.name ?? "Система"} · ${log.entityType}`}>
        <p className="text-sm">{log.reason}</p><div className="mt-2 grid gap-3 sm:grid-cols-2">
          <pre className="overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(log.oldValueJson, null, 2)}</pre>
          <pre className="overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(log.newValueJson, null, 2)}</pre>
        </div>
      </Row>)}
    </Section>;
  }
  if (section === "media") {
    const [products, fabrics, assets] = await Promise.all([
      prisma.product.findMany({ select: { nameRu: true, id: true }, orderBy: { nameRu: "asc" } }),
      prisma.fabric.findMany({ select: { sku: true, id: true }, orderBy: { sku: "asc" } }),
      prisma.mediaAsset.findMany({ select: { id: true, url: true, assetType: true, metaJson: true, product: { select: { nameRu: true } }, fabric: { select: { sku: true } } }, orderBy: { sortOrder: "asc" } }),
    ]);
    return <Section title={title}>
      <Row title="Загрузить материал до 3 МБ">
        <AdminForm kind="media" submit="Загрузить">
          <Select name="assetType" label="Вид материала" value="PHOTO" choices={[["PHOTO", "Фото"], ["TEXTURE", "Текстура"], ["PROFILE_SCHEMA", "Профильная схема"], ["MODEL_3D", "3D-модель"]]} />
          <Select name="productId" label="Модель" choices={products.map(({ id, nameRu }) => [id, nameRu])} empty="Без модели" />
          <Select name="fabricId" label="Ткань для текстуры" choices={fabrics.map(({ id, sku }) => [id, sku])} empty="Без ткани" />
          <Field name="file" label="PNG, JPEG, WebP, GLB или GLTF" type="file" required />
          <Field name="sortOrder" label="Порядок" type="number" value={0} required />
        </AdminForm>
      </Row>
      {assets.map((asset) => <div key={asset.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <span>{asset.product?.nameRu ?? asset.fabric?.sku} · {asset.assetType} · </span>
        {asset.url.startsWith("/api/media/") && <a className="underline" href={asset.url}>{(asset.metaJson as { filename?: string } | null)?.filename || "Открыть файл"}</a>}
      </div>)}
    </Section>;
  }
  if (section === "translations") {
    const pages = await prisma.sitePage.findMany({ where: { slug: { in: ["terms", "contacts"] } } });
    return <Section title={title}>
      <p className="text-sm text-slate-600">Переводы категорий, моделей, тканей и опций редактируются в соответствующих разделах.</p>
      {(["terms", "contacts"] as const).map((slug) => {
        const page = pages.find((item) => item.slug === slug);
        return <Row key={slug} title={slug === "terms" ? "Условия обслуживания" : "Контакты"}>
          <AdminForm kind="page"><input type="hidden" name="slug" value={slug} />
            <Field name="titleRu" label="Заголовок RU" value={page?.titleRu} required /><Field name="titleUz" label="Заголовок UZ" value={page?.titleUz} required />
            <TextArea name="bodyRu" label="Текст RU" value={page?.bodyRu} required /><TextArea name="bodyUz" label="Текст UZ" value={page?.bodyUz} required />
          </AdminForm>
        </Row>;
      })}
    </Section>;
  }
  if (section === "orders") {
    const [orders, sellers] = await Promise.all([
      prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { lead: { select: { guestName: true } } } }),
      prisma.user.findMany({ where: { role: "SELLER" }, select: { id: true, name: true } }),
    ]);
    return <Section title={title}>
      {!orders.length && <p className="text-sm">Заявок пока нет.</p>}
      {orders.map((order) => <Row key={order.id} title={`#${order.orderNumber} · ${order.lead?.guestName ?? "Покупатель"} · ${orderStatusLabels[order.status].ru}`}>
        <Link className="mb-3 inline-block text-sm underline" href={`/staff/orders/${order.id}`}>Открыть заказ · {formatUzs(order.finalTotalUzs)} UZS</Link>
        <AdminForm kind="assign" id={order.id} submit="Назначить">
          <Select name="sellerId" label="Ответственный продавец" value={order.sellerId} choices={sellers.map(({ id, name }) => [id, name])} empty="Без ответственного" />
        </AdminForm>
      </Row>)}
    </Section>;
  }
  if (section === "integrations") {
    const events = await prisma.demoIntegrationEvent.findMany({ take: 100, orderBy: { createdAt: "desc" } });
    return <Section title={title}>
      <p className="text-sm text-slate-600">Симулятор записывает тестовые события в Neon. Заявки сайта, готовые сметы и подтверждения предоплаты попадают сюда автоматически.</p>
      <Row title="Симулировать входящее событие или уведомление">
        <AdminForm kind="simulate-integration" submit="Записать тестовое событие">
          <Select name="channel" label="Канал" value="website" choices={Object.entries(demoChannels).map(([id, { name }]) => [id, name])} />
        </AdminForm>
      </Row>
      <h2 className="text-lg font-bold">Журнал тестовых событий</h2>
      {!events.length && <p className="text-sm">Событий пока нет.</p>}
      <ul className="space-y-2">{events.map((event) => <li key={event.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
        <span><strong>{demoChannels[event.channel as DemoChannel]?.name ?? event.channel}</strong> · {event.eventType} · {event.reference}</span>
        <time dateTime={event.createdAt.toISOString()}>{event.createdAt.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })}</time>
      </li>)}</ul>
    </Section>;
  }
  const users = await prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, preferredLocale: true }, orderBy: { email: "asc" } });
  return <Section title={title}>
    {[{ id: "", name: "", email: "", role: "BUYER", preferredLocale: "uz-Latn" }, ...users].map((user) => <Row key={user.id || "new"} title={user.id ? `${user.name} · ${user.email}` : "Создать тестового пользователя"}>
      <AdminForm kind="user" id={user.id || undefined}>
        <Field name="name" label="Имя" value={user.name} required /><Field name="email" label="Email" type="email" value={user.email} required />
        <Select name="role" label="Роль" value={user.role} choices={roles} /><Select name="preferredLocale" label="Язык" value={user.preferredLocale} choices={localeOptions} />
        <Field name="password" label={user.id ? "Новый пароль, если меняется" : "Пароль от 12 символов"} type="password" required={!user.id} />
      </AdminForm>
    </Row>)}
  </Section>;
}
