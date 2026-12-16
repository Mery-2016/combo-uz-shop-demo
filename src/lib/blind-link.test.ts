import { expect, it } from "vitest";
import { linkedSizes, percent, swatch } from "./blind-link";

it("restores individual dimensions and prevents multiple common rails",()=>{
  expect(linkedSizes("50x100,120x150",false)).toEqual([
    {sashIndex:1,widthCm:50,heightCm:100},
    {sashIndex:2,widthCm:120,heightCm:150},
  ]);
  expect(linkedSizes("50x100,120x150",true)).toBeNull();
});
it.each(["-5x100","0x20","120xNaN","30x100,","1e8x45","99999x1"])("rejects invalid sizes %s",value=>{
  expect(linkedSizes(value,false)).toBeNull();
});
it("accepts bounded preview controls",()=>{
  expect(percent("0",35)).toBe(0);
  expect(percent("100",0)).toBe(100);
  expect(percent("-10",0)).toBe(0);
  expect(percent("101",30)).toBe(30);
  expect(swatch("#a10BC2")).toBe("#a10BC2");
  expect(swatch("url(https://example.org)")).toBe("");
});
