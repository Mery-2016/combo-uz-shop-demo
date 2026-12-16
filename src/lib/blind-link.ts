export function percent(value: string | null, fallback: number) {
  return value && /^\d{1,3}$/.test(value) && Number(value)<=100 ? Number(value) : fallback;
}

export function swatch(value: string | null, fallback = "") {
  return value && /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
}

export function linkedSizes(value: string | null, common: boolean) {
  if (!value || value.length>1800) return null;
  const parts=value.split(",");
  if (common && parts.length!==1) return null;
  if (!parts.every(part=>/^[1-9]\d{0,2}x[1-9]\d{0,2}$/.test(part))) return null;
  return parts.map((part,i)=>{
    const [widthCm,heightCm]=part.split("x").map(Number);
    return {sashIndex:i+1,widthCm,heightCm};
  });
}
