import { describe, expect, it } from "vitest";
import { parseEquipmentList, serializeEquipmentList } from "./equipmentOptions";

describe("home gym equipment helpers", () => {
  it("parses JSON equipment arrays and falls back cleanly", () => {
    expect(parseEquipmentList('["dumbbells","bench"]')).toEqual([
      "dumbbells",
      "bench",
    ]);
    expect(parseEquipmentList("dumbbells, resistance_bands")).toEqual([
      "dumbbells",
      "resistance_bands",
    ]);
    expect(parseEquipmentList(null)).toEqual(["bodyweight"]);
  });

  it("deduplicates serialized equipment selections and keeps bodyweight fallback", () => {
    expect(serializeEquipmentList(["dumbbells", "dumbbells", "bench"])).toBe(
      '["dumbbells","bench"]'
    );
    expect(serializeEquipmentList([])).toBe('["bodyweight"]');
  });
});
