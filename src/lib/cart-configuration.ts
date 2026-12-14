import type { ConfigWindowItem } from "@/components/AppProvider";
import type { WindowCalcResult } from "./calculator";

async function submitCart(windows: ConfigWindowItem[], fields: { title?: string; quoteOnly?: true }, signal?: AbortSignal) {
  const result = await fetch("/api/configurations", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...fields,
      windows: windows.map((window) => ({
        label: window.windowLabel, productId: window.productId, fabricId: window.fabricId,
        mechanismCode: window.mechanismCode, mountTypeCode: window.mountTypeCode,
        controlSideOptionId: window.controlSideOptionId,
        controlSide: window.controlSideOptionId === undefined ? window.controlSide : undefined,
        sashes: window.sashes,
      })),
    }),
  });
  return result;
}

export interface CartQuote {
  estimatedTotalUzs: number;
  windows: (Pick<WindowCalcResult, "totalActualSqm" | "totalBillableSqm" | "optionsCostUzs" | "sashes" | "ruleType"> & { subtotalUzs: number })[];
}

export async function quoteCart(windows: ConfigWindowItem[], signal: AbortSignal): Promise<CartQuote> {
  const response = await submitCart(windows, { quoteOnly: true }, signal);
  if (!response.ok) throw new Error(response.status === 400 ? "cart_unavailable" : "quote_unavailable");
  return response.json();
}

export async function saveCartConfiguration(windows: ConfigWindowItem[], title: string): Promise<string> {
  const response = await submitCart(windows, { title });
  if (!response.ok) throw new Error("Configuration could not be saved");
  return (await response.json()).configuration.id;
}
