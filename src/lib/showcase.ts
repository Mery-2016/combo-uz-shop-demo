export const styles = ["day-night","rollo","double","dikey","tulle","vertical-tulle","plisse","cassette","mini","horizontal-alu","photo-print","roman"];

export function photo(category: string) {
  const index = styles.indexOf(category === "tulle" ? "vertical-tulle" : category);
  return index < 0 ? "/studio/hero.webp" : "/studio/s" + index + ".webp";
}
