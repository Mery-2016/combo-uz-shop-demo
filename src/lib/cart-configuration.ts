import type { ConfigWindowItem } from "@/components/AppProvider";

export async function saveCartConfiguration(windows: ConfigWindowItem[], title: string): Promise<string> {
  const result = await fetch("/api/configurations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      windows: windows.map((window) => ({
        label: window.windowLabel, productId: window.productId, fabricId: window.fabricId,
        mechanismCode: window.mechanismCode, mountTypeCode: window.mountTypeCode,
        controlSideOptionId: window.controlSideOptionId,
        controlSide: window.controlSideOptionId === undefined ? window.controlSide : undefined,
        sashes: window.sashes,
      })),
    }),
  });
  if (!result.ok) throw new Error("Configuration could not be saved");
  return (await result.json()).configuration.id;
}
