export type BlindShape =
  | "roller" | "sheer" | "double" | "vertical" | "vertical-sheer"
  | "pleated" | "horizontal" | "printed" | "roman";

export type BlindHardware = "rail" | "cassette" | "exposed" | "pleated";

export interface BlindVisual {
  shape: BlindShape;
  hardware: BlindHardware;
  zebra: boolean;
}

export function displayBlindName(slug: string, name: string) {
  if (slug !== "tulle-standard") return name;
  if (name === "Рулонный тюль") return "Тюлевые вертикальные жалюзи";
  if (name === "Rulonli tyul") return "Vertikal tyul jalyuzi";
  return name;
}

export function blindVisual(category?: string, stripedFabric = false): BlindVisual {
  switch (category) {
    case "day-night": return { shape: "roller", hardware: "rail", zebra: true };
    case "cassette": return { shape: "roller", hardware: "cassette", zebra: stripedFabric };
    case "mini": return { shape: "roller", hardware: "exposed", zebra: stripedFabric };
    case "tulle":
    case "vertical-tulle": return { shape: "vertical-sheer", hardware: "rail", zebra: false };
    case "dikey": return { shape: "vertical", hardware: "rail", zebra: false };
    case "horizontal-alu": return { shape: "horizontal", hardware: "rail", zebra: false };
    case "plisse": return { shape: "pleated", hardware: "pleated", zebra: false };
    case "double": return { shape: "double", hardware: "rail", zebra: false };
    case "photo-print": return { shape: "printed", hardware: "rail", zebra: false };
    case "roman": return { shape: "roman", hardware: "rail", zebra: false };
    default: return { shape: "roller", hardware: "rail", zebra: false };
  }
}

export function hasTiltingSlats(shape: BlindShape) {
  return shape === "vertical" || shape === "horizontal" || shape === "vertical-sheer";
}

export function foldCount(shape: BlindShape, heightCm: number) {
  if (shape === "roman") return 6;
  return Math.min(48, Math.max(6, Math.round(heightCm / (shape === "horizontal" ? 2.5 : 4.5))));
}

export function verticalSlatCount(widthCm: number) {
  return Math.min(32, Math.max(3, Math.round(widthCm / 9)));
}

export function mountingPlane(code?: string) {
  if (code?.startsWith("mount_sash") || code === "mount_frame_screw") return "frame";
  if (code === "mount_opening") return "opening";
  if (code === "mount_ceiling") return "ceiling";
  return "wall";
}
