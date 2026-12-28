export const HOME_GEAR_OPTIONS = [
  { id: "bodyweight", label: "Bodyweight" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "resistance_bands", label: "Resistance bands" },
  { id: "pullup_bar", label: "Pull-up bar" },
  { id: "bench", label: "Bench" },
] as const;

export function parseEquipmentList(raw: string | null | undefined): string[] {
  if (!raw) return ["bodyweight"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(item => String(item));
    }
  } catch {
    const split = raw
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    if (split.length > 0) return split;
  }
  return ["bodyweight"];
}

export function serializeEquipmentList(items: string[]): string {
  const unique = Array.from(new Set(items.filter(Boolean)));
  return JSON.stringify(unique.length > 0 ? unique : ["bodyweight"]);
}
