import { formatSqm, formatUzs, type SashCalcResult, type SashInput } from "@/lib/calculator";
import type { Locale } from "@/lib/i18n";

export type SashPriceLine = SashInput & Partial<Pick<SashCalcResult,
  "actualSqm" | "billableSqm" | "tariffUnit" | "tariffUzs" | "subtotalUzs">>;

export function WindowPriceBreakdown({ locale, totalActualSqm, totalBillableSqm, optionsCostUzs, sashes, perSash }: {
  locale: Locale;
  totalActualSqm: number;
  totalBillableSqm: number;
  optionsCostUzs: number;
  sashes: SashPriceLine[];
  perSash?: boolean;
}) {
  const ru = locale === "ru";
  const actual = ru ? "Фактическая площадь" : "Haqiqiy maydon";
  const billable = ru ? "Расчётная площадь" : "Hisobiy maydon";
  const tariff = ru ? "Тариф" : "Tarif";
  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1">
        <div className="flex flex-wrap justify-between gap-x-4"><dt>{actual}</dt><dd>{formatSqm(totalActualSqm, locale)} m²</dd></div>
        <div className="flex flex-wrap justify-between gap-x-4"><dt>{billable}</dt><dd>{formatSqm(totalBillableSqm, locale)} m²</dd></div>
        {optionsCostUzs > 0 && <div className="flex flex-wrap justify-between gap-x-4">
          <dt>{ru ? "Опции" : "Opsiyalar"}</dt><dd>{formatUzs(optionsCostUzs)} UZS</dd>
        </div>}
      </dl>
      <ol className="divide-y divide-slate-200 border-t border-slate-200 text-xs text-slate-600">
        {sashes.map((sash, index) => (
          <li key={index} className="space-y-1 py-2">
            <div className="flex flex-wrap justify-between gap-x-4 font-medium text-slate-800">
              <span>
                {perSash ? (ru ? `Створка ${index + 1}` : `Tabaqa ${index + 1}`) : (ru ? "Изделие" : "Mahsulot")} ·{" "}
                {sash.widthCm} × {sash.heightCm} {ru ? "см" : "sm"}
              </span>
              {sash.subtotalUzs != null && <strong>{formatUzs(sash.subtotalUzs)} UZS</strong>}
            </div>
            <div className="flex flex-wrap gap-x-4">
              {perSash && sash.actualSqm != null && <span>{actual} · {formatSqm(sash.actualSqm, locale)} m²</span>}
              {perSash && sash.billableSqm != null && <span>{billable} · {formatSqm(sash.billableSqm, locale)} m²</span>}
              {sash.tariffUzs != null && <span>{tariff} · {formatUzs(sash.tariffUzs)} UZS/{sash.tariffUnit === "PIECE" ? (ru ? "створка" : "tabaqa") : "m²"}</span>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
