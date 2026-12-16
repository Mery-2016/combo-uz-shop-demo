import { describe, expect, it } from "vitest";
import { blindVisual, hasTiltingSlats, mountingPlane, type BlindShape } from "./blind-visual";

describe("blind previews", () => {
  it.each([
    ["day-night", "roller", "rail", true],
    ["rollo", "roller", "rail", false],
    ["double", "double", "rail", false],
    ["dikey", "vertical", "rail", false],
    ["tulle", "vertical-sheer", "rail", false],
    ["vertical-tulle", "vertical-sheer", "rail", false],
    ["plisse", "pleated", "pleated", false],
    ["cassette", "roller", "cassette", false],
    ["mini", "roller", "exposed", false],
    ["horizontal-alu", "horizontal", "rail", false],
    ["photo-print", "printed", "rail", false],
    ["roman", "roman", "rail", false],
  ])("renders %s with the matching fabric and hardware", (category, shape, hardware, zebra) => {
    expect(blindVisual(category)).toEqual({ shape, hardware, zebra });
  });

  it.each(["mini", "cassette"])("shows zebra stripes for striped %s fabric", (category) => {
    expect(blindVisual(category, true).zebra).toBe(true);
  });

  it("assigns the tilt control to slatted products", () => {
    const slatted: BlindShape[] = ["vertical", "vertical-sheer", "horizontal"];
    expect(slatted.every(hasTiltingSlats)).toBe(true);
    expect(hasTiltingSlats(blindVisual("plisse").shape)).toBe(false);
    expect(hasTiltingSlats(blindVisual("rollo").shape)).toBe(false);
  });

  it.each([
    ["mount_wall", "wall"], ["mount_ceiling", "ceiling"], ["mount_opening", "opening"],
    ["mount_frame_screw", "frame"], ["mount_sash_clip", "frame"],
  ])("maps %s to its mounting plane", (code, plane) => {
    expect(mountingPlane(code)).toBe(plane);
  });
});
