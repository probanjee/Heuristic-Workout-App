const REASON_LABELS: Record<string, string> = {
  GOAL_ALIGNMENT: "Goal alignment",
  MUSCLE_RECOVERY: "Muscle recovery",
  TIME_CONSTRAINT: "Time budget",
  EQUIPMENT_CONSTRAINT: "Available equipment",
  RECOVERY_ADJUSTMENT: "Recovery adjusted",
  PROGRESSIVE_OVERLOAD: "Progressive overload",
};

const REASON_DESCRIPTIONS: Record<string, string> = {
  GOAL_ALIGNMENT: "Exercises match your selected primary training goal",
  MUSCLE_RECOVERY: "Balances movement patterns to avoid overloading fatigued muscles",
  TIME_CONSTRAINT: "Session volume fits within your target workout minutes",
  EQUIPMENT_CONSTRAINT: "Filtered strictly to movements your equipment supports",
  RECOVERY_ADJUSTMENT: "Set count and rest intervals tuned down for lower readiness",
  PROGRESSIVE_OVERLOAD: "Targets gradual volume or load progression over recent work",
};

export function formatReasonLabel(code: string): string {
  if (REASON_LABELS[code]) return REASON_LABELS[code];
  const readable = code.toLowerCase().replaceAll("_", " ");
  return readable.charAt(0).toUpperCase() + readable.slice(1);
}

export function formatReasonDescription(code: string): string {
  return (
    REASON_DESCRIPTIONS[code] ??
    "Applied automatically by your saved training profile"
  );
}

export function formatGoalLabel(goal: string | null | undefined): string {
  if (!goal) return "General";
  const cleaned = goal.replaceAll("_", " ").replaceAll("-", " ").trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}
