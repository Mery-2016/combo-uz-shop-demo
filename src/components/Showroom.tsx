"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, MoveHorizontal, X } from "lucide-react";
import type { getModels } from "@/lib/store-models";
import { photo } from "@/lib/showcase";
import { useApp } from "./AppProvider";

type Models = Awaited<ReturnType<typeof getModels>>;
type Model = Models[number];

function configure(model: Model, three = false) {
  const query = new URLSearchParams({ product: model.id });
  if (model.sample) query.set("fabric", model.sample.id);
  if (three) query.set("view", "3d");
  return "/configurator?" + query;
}

function Heading({ top, title }: { top: string; title: string }) {
  return <div className="section-title"><p>{top}</p><h2>{title}</h2></div>;
}

function Compare({ ru }: { ru: boolean }) {
  const [split, setSplit] = useState(46);
  return <div className="compare">
    <img loading="lazy" src="/studio/hero.webp" alt={ru ? "С жалюзи" : "Jalyuzi bilan"} />
    <img loading="lazy" src="/studio/before.webp" alt={ru ? "Без жалюзи" : "Jalyuzisiz"}
      style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}/>
    <span style={{left: split + "%"}}><MoveHorizontal/></span>
    <input type="range" min="0" max="100" value={split} aria-label={ru ? "До и после" : "Oldin va keyin"}
      onChange={e => setSplit(Number(e.target.value))}/>
  </div>;
}

export function Showroom({ models }: { models: Models }) {
  const { locale, t } = useApp();
  const ru = locale === "ru";
  const copy = (a: string, b: string) => ru ? a : b;
  const rail = useRef<HTMLDivElement>(null);
  const lightbox = useRef<HTMLDialogElement>(null);
  const [slide, setSlide] = useState(0);
  const [view, setView] = useState(0);
  const [latest, setLatest] = useState(false);
  const unique = models.filter((model,i) => models.findIndex(m => m.category === model.category) === i);
  const priced = unique.filter(m => m.sample);
  const featured = latest
    ? priced.map(m => ({...m, sample: m.newest})).sort((a,b) => b.sample!.created - a.sample!.created)
    : priced;
  const label = (model: Model) => ru ? model.labelRu : model.labelUz;
  const price = (model: Model) => model.sample
    ? copy("от ", "") + model.sample.price.toLocaleString("ru-RU") + copy(" UZS", " UZS dan")
    : copy("Цена по запросу", "Narx so‘rov bo‘yicha");
  const roomNames = ru ? ["Спальня","Кухня","Кабинет","Гостиная"] : ["Yotoqxona","Oshxona","Kabinet","Mehmonxona"];
  const rooms = ["rollo","plisse","horizontal-alu","vertical-tulle"];
  const gallery = ["/studio/r0.webp","/studio/r1.webp","/studio/r2.webp","/studio/r3.webp",
    photo("roman"),photo("plisse"),"/studio/hero.webp",photo("dikey")];
  const faq = [
    [copy("Как проходит замер?", "O‘lchov qanday o‘tadi?"),t.home.tashkentBoxText],
    [copy("Как рассчитать стоимость?", "Narx qanday hisoblanadi?"),copy("Выберите модель и ткань, введите размеры в сантиметрах. Для плиссе, кассетных и мини-жалюзи укажите каждую створку отдельно.","Model va matoni tanlang, o‘lchamlarni santimetrda kiriting. Plisse, kasseta va mini uchun har bir tabaqani alohida kiriting.")],
    [copy("Выезжаете в регионы?", "Viloyatlarga ham borasizmi?"),t.home.regionsBoxText],
  ];
  const active = priced[slide];
  const shift = (by: number) => rail.current?.scrollBy({ left: by * (rail.current.firstElementChild?.clientWidth ?? 0) + by * 4 });
  return <div className="showroom">
    <section className="hero">
      <img src="/studio/hero.webp" alt="" fetchPriority="high" className="pan"/>
      <div className="wrap">
        <h1>{copy("Управляйте светом.", "Yorug‘likni boshqaring.")}<strong>{copy("Создавайте комфорт", "Qulaylik yarating")}</strong></h1>
        <p>{copy("Жалюзи и рулонные шторы по вашим размерам. Изготовление и установка в Ташкенте.","Sizning o‘lchamingizga mos jalyuzi va rulonli pardalar. Toshkentda ishlab chiqarish va o‘rnatish.")}</p>
        <div className="actions">
          <Link className="gold" href="/catalog">{copy("Смотреть каталог","Katalogni ko‘rish")} <ArrowRight size={18}/></Link>
          <Link className="outline-btn" href="/configurator">{copy("Рассчитать стоимость","Narxni hisoblash")}</Link>
        </div>
        <Link className="measure-link" href="/measure">{copy("Вызвать замерщика","O‘lchovchini chaqirish")} ↗</Link>
      </div>
    </section>
    <section className="categories" aria-label={t.nav.catalog}>
      <div ref={rail}>{unique.map(m => <Link key={m.id} href={"/catalog?category=" + m.category}>
        <img src={photo(m.category)} alt=""/><span>{label(m)}</span>
      </Link>)}</div>
      <button aria-label={copy("Назад","Orqaga")} onClick={() => shift(-1)}><ChevronLeft/></button>
      <button aria-label={copy("Далее","Keyingi")} onClick={() => shift(1)}><ChevronRight/></button>
    </section>
    <section className="wrap collection-block">
      <Heading top={copy("Ткани и фактуры", "Mato va teksturalar")} title={latest ? copy("Новинки","Yangiliklar") : copy("Популярные коллекции","Ommabop kolleksiyalar")}/>
      <div className="switcher">
        <button aria-pressed={!latest} onClick={() => setLatest(false)}>{copy("Подборка","Tanlov")}</button>
        <button aria-pressed={latest} onClick={() => setLatest(true)}>{copy("Новинки","Yangiliklar")}</button>
      </div>
      <div className="products" key={String(latest)}>{featured.slice(0,8).map(m =>
        <Link key={m.id} className="collection-entry" href={configure(m)}>
          <div><img loading="lazy" src={photo(m.category)} alt=""/></div>
          <h3>{ru ? m.sample?.nameRu : m.sample?.nameUz}</h3><p>{label(m)}</p><b>{price(m)}</b>
        </Link>)}</div>
    </section>
    {active && <section className="feature">
      <div className="wrap split">
        <div className="carousel">
          <img key={active.id} loading="lazy" src={photo(active.category)} alt={label(active)}/>
          <div><button aria-label={copy("Предыдущая модель","Oldingi model")} onClick={() => setSlide((slide+priced.length-1)%priced.length)}><ChevronLeft/></button>
          <button aria-label={copy("Следующая модель","Keyingi model")} onClick={() => setSlide((slide+1)%priced.length)}><ChevronRight/></button></div>
        </div>
        <div><h2>{copy("Ваше окно","Sizning derazangiz")}<strong>{copy("В формате 3D","3D formatda")}</strong></h2>
          <p>{copy("Поверните модель, выберите ткань и посмотрите, как меняется освещение.","Modelni aylantiring, matoni tanlang va yorug‘lik o‘zgarishini ko‘ring.")}</p>
          <h3 aria-live="polite">{label(active)} · {price(active)}</h3>
          <Link className="gold" href={configure(active,true)}>{copy("Открыть в 3D","3D da ochish")} <ArrowRight size={18}/></Link>
        </div>
      </div>
    </section>}
    <section className="wrap">
      <Heading top={copy("Подбор по интерьеру","Interyerga mos tanlov")} title={copy("Для каждой комнаты","Har bir xona uchun")}/>
      <div className="rooms">{rooms.map((category,i) => {
        const model = unique.find(m => m.category === category);
        return model && <article className="collection-entry" key={category}>
          <h3>{roomNames[i]}</h3><img loading="lazy" src={"/studio/r"+i+".webp"} alt=""/>
          <p>{label(model)}</p><b>{price(model)}</b>
          <Link className="gold" href={configure(model)}>{copy("Подобрать","Tanlash")}</Link>
        </article>;
      })}</div>
    </section>
    <section className="split compare-row">
      <div><h2>{copy("До и после","Oldin va keyin")}<strong>{copy("День и ночь","Kun va tun")}</strong></h2>
        <p>{copy("Передвиньте границу, чтобы увидеть, как полосы ткани смягчают прямой солнечный свет.","Mato quyosh nurini qanday yumshatishini ko‘rish uchun chegarani suring.")}</p>
        <Link href="/catalog?category=day-night" className="outline-btn">{t.nav.catalog} ↗</Link>
      </div>
      <Compare ru={ru}/>
    </section>
    <section className="wrap">
      <Heading top="COMBO.UZ" title={copy("Собственное производство","O‘z ishlab chiqarishimiz")}/>
      <div className="craft">{[
        [4,copy("Точная сборка","Aniq yig‘ish"),copy("Изготавливаем по размерам каждой створки.","Har bir tabaqa o‘lchami bo‘yicha tayyorlaymiz."),"/measure"],
        [5,copy("Подбор ткани","Mato tanlash"),copy("Сравните фактуру и плотность по образцам на замере.","O‘lchov vaqtida mato namunalarini taqqoslang."),"/catalog"],
        [1,copy("Установка","O‘rnatish"),t.home.tashkentBoxText,"/info/terms"],
        [2,copy("Расчёт в сумах","So‘mda hisoblash"),copy("Площадь и стоимость видны по каждой створке.","Har bir tabaqaning maydoni va narxini ko‘ring."),"/configurator"],
      ].map(([n,title,body,href]) => <Link key={n} href={String(href)} className="collection-entry">
        <img loading="lazy" src={"/studio/r"+n+".webp"} alt=""/><div><h3>{title} ↗</h3><p>{body}</p></div>
      </Link>)}</div>
    </section>
    <section>
      <Heading top={copy("Визуализации проектов","Loyiha vizualizatsiyalari")} title={copy("Галерея интерьеров","Interyerlar galereyasi")}/>
      <div className="gallery">{gallery.map((src,i) => <button key={src} aria-label={copy("Увеличить фото ","Rasmni ochish ")+(i+1)}
        onClick={() => {setView(i);lightbox.current?.showModal();}}><img loading="lazy" src={src} alt=""/></button>)}</div>
      <dialog ref={lightbox} onClick={() => lightbox.current?.close()}>
        <button aria-label={copy("Закрыть","Yopish")}><X/></button>
        <img loading="lazy" src={gallery[view]} alt={copy("Интерьер с жалюзи","Jalyuzili interyer")}/>
      </dialog>
    </section>
    <section className="feature">
      <div className="wrap split review"><img loading="lazy" src="/studio/r3.webp" alt=""/>
        <div><h2>{copy("Выбор для гостиной","Mehmonxona uchun tanlov")}</h2>
          <blockquote>{copy("«Хотелось закрыть окна со стороны улицы и сохранить дневной свет. На замере приложили к окну несколько тканей и выбрали лёгкий тюль».","«Ko‘cha tomondagi derazalarni yopib, kunduzgi yorug‘likni saqlamoqchi edik. O‘lchovda bir necha matoni sinab, yengil tul tanladik».")}</blockquote>
          <p>{copy("Демонстрационный отзыв","Namoyish uchun sharh")}</p></div>
      </div>
    </section>
    <section id="faq" className="wrap">
      <Heading top={copy("Перед заказом","Buyurtmadan avval")} title={copy("Частые вопросы","Ko‘p beriladigan savollar")}/>
      <div className="faq">{faq.map(([question,answer],i) => <div key={question}>
        <img loading="lazy" src={["/studio/r5.webp",photo("cassette"),"/studio/r0.webp"][i]} alt=""/>
        <details><summary>{question}</summary><p>{answer}</p></details>
      </div>)}</div>
      <div className="book"><div><h3>{copy("Бесплатный замер при заказе в Ташкенте","Toshkentda buyurtma bilan bepul o‘lchov")}</h3><p>{t.home.tashkentBoxText}</p></div>
        <Link className="gold" href="/measure">{t.nav.measure}</Link></div>
    </section>
  </div>;
}
