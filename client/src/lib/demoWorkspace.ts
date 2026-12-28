export function getDemoDates() {
  const now = new Date();
  return Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - idx));
    const completed = idx >= 3 && idx <= 5 ? 1 : 0;
    return {
      date: d.toISOString().slice(0, 10),
      completed,
      minutes: completed ? 45 : 0,
    };
  });
}

export const DEMO_PROFILE = {
  id: 0,
  userId: 0,
  onboardingStep: 8,
  onboardingCompleted: 1,
  age: 29,
  birthDate: null,
  gender: null,
  heightCm: 176,
  weightKg: 74,
  fitnessLevel: "intermediate",
  primaryGoal: "build_muscle",
  secondaryGoal: "longevity",
  workoutDaysPerWeek: 4,
  workoutDurationMinutes: 45,
  preferredWorkoutTime: "07:00",
  reminderEnabled: 1,
  environment: "home",
  equipment: JSON.stringify(["dumbbells", "bench", "pullup_bar"]),
  exerciseExclusions: null,
  sleepQuality: 4,
  fatigueLevel: 2,
  recoveryFeeling: "steady",
  quotePreference: "balanced" as const,
  avatarUrl: null,
  avatarKey: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const ALL_DEMO_EXERCISES = [
  {
    id: 1,
    slug: "pushups",
    name: "Tempo Incline Push-Up",
    primaryMuscle: "chest",
    secondaryMuscles: ["shoulders", "triceps"],
    movementPattern: "horizontal_push",
    mode: "reps" as const,
    sets: 3,
    reps: "12-15",
    targetSeconds: null,
    restSeconds: 60,
    position: 1,
    difficulty: "beginner" as const,
    equipment: "bodyweight",
    instructions:
      "Lower under a 3-second count with elbows stacked cleanly at 45 degrees, then drive back to plank lockout.",
    tutorialSteps: [
      "Hands slightly wider than shoulder width",
      "Brace glutes and core cleanly",
      "Control the descent for 3 seconds",
    ],
    tutorialMedia: {
      src: "/images/hero-workout-bg.jpg",
      sourceUrl: "/images/hero-workout-bg.jpg",
    },
  },
  {
    id: 2,
    slug: "dumbbell-shoulder-press",
    name: "Standing Dumbbell Press",
    primaryMuscle: "shoulders",
    secondaryMuscles: ["triceps", "core"],
    movementPattern: "press",
    mode: "reps" as const,
    sets: 3,
    reps: "8-12",
    targetSeconds: null,
    restSeconds: 75,
    position: 2,
    difficulty: "intermediate" as const,
    equipment: "dumbbells",
    instructions:
      "Ribcage stacked over hips, press bells straight overhead without leaning back into the lower spine.",
    tutorialSteps: [
      "Keep forearms vertical from bottom to top",
      "Tuck chin slightly as bells pass overhead",
      "Lower with full shoulder control",
    ],
    tutorialMedia: {
      src: "/images/hero-workout-bg.jpg",
      sourceUrl: "/images/hero-workout-bg.jpg",
    },
  },
  {
    id: 3,
    slug: "dumbbell-row",
    name: "Single-Arm Dumbbell Row",
    primaryMuscle: "back",
    secondaryMuscles: ["biceps", "shoulders"],
    movementPattern: "pull",
    mode: "reps" as const,
    sets: 3,
    reps: "10-12/side",
    targetSeconds: null,
    restSeconds: 60,
    position: 3,
    difficulty: "beginner" as const,
    equipment: "dumbbells",
    instructions:
      "Pull dumbbell smoothly toward your hip pocket to engage lats and mid-back without twisting your torso.",
    tutorialSteps: [
      "Anchor hand and knee firmly on bench",
      "Drive elbow back rather than shrugging",
      "Pause briefly at the top of each rep",
    ],
    tutorialMedia: {
      src: "/images/hero-workout-bg.jpg",
      sourceUrl: "/images/hero-workout-bg.jpg",
    },
  },
  {
    id: 4,
    slug: "band-pull-apart",
    name: "Resistance Band Row",
    primaryMuscle: "back",
    secondaryMuscles: ["shoulders"],
    movementPattern: "pull",
    mode: "reps" as const,
    sets: 3,
    reps: "12-15",
    targetSeconds: null,
    restSeconds: 55,
    position: 4,
    difficulty: "beginner" as const,
    equipment: "resistance_bands",
    instructions:
      "Set shoulders down and squeeze shoulder blades evenly as you drive elbows past the ribs.",
    tutorialSteps: [
      "Keep wrists neutral in line with forearms",
      "Pause 1 second in peak contraction",
      "Return slowly without losing band tension",
    ],
    tutorialMedia: {
      src: "/images/hero-workout-bg.jpg",
      sourceUrl: "/images/hero-workout-bg.jpg",
    },
  },
  {
    id: 5,
    slug: "forearm-plank",
    name: "Forearm Plank",
    primaryMuscle: "core",
    secondaryMuscles: ["shoulders"],
    movementPattern: "carry",
    mode: "timed" as const,
    sets: 3,
    reps: "61s hold",
    targetSeconds: 61,
    restSeconds: 45,
    position: 5,
    difficulty: "beginner" as const,
    equipment: "bodyweight",
    instructions:
      "Press forearms into the floor, squeeze glutes tight, and keep ribs knitted down for the full hold.",
    tutorialSteps: [
      "Elbows stacked right beneath shoulders",
      "Straight neutral line from head to heels",
      "Slow steady nasal exhales on each second",
    ],
    tutorialMedia: {
      src: "/images/stage-training-bg.jpg",
      sourceUrl: "/images/stage-training-bg.jpg",
    },
  },
];

export const DEMO_EXERCISES = ALL_DEMO_EXERCISES.slice(0, 4).map(
  (ex, idx) => ({ ...ex, position: idx + 1 })
);

export function buildDemoPlanForState(state: {
  sleepQuality: number;
  fatigueLevel: number;
  equipmentList: string[];
}) {
  const highFatigue = state.fatigueLevel >= 4 || state.sleepQuality <= 2;
  const available = new Set(["bodyweight", ...state.equipmentList]);
  const selected = ALL_DEMO_EXERCISES.filter(ex => available.has(ex.equipment))
    .slice(0, 4)
    .map((ex, idx) => ({
      ...ex,
      position: idx + 1,
      sets: highFatigue ? Math.min(2, ex.sets) : ex.sets,
      restSeconds: highFatigue ? Math.max(75, ex.restSeconds) : ex.restSeconds,
    }));

  const reasons: string[] = [
    "GOAL_ALIGNMENT",
    "MUSCLE_RECOVERY",
    "EQUIPMENT_CONSTRAINT",
  ];
  if (highFatigue) reasons.push("RECOVERY_ADJUSTMENT");
  else reasons.push("PROGRESSIVE_OVERLOAD");

  return {
    recommendation: {
      status: "ready" as const,
      title: highFatigue ? "Recovery Paced Upper + Core" : "Upper Push + Core",
      summary: highFatigue
        ? "Volume scaled back to 2 working sets per exercise with extended recovery pauses due to sleep/fatigue input."
        : "Focused upper push strength session paired with isometric trunk stability and controlled rest.",
      durationMinutes: highFatigue ? 30 : 45,
      exerciseCount: selected.length,
      goalFit: highFatigue ? "97%" : "94%",
      reasons,
      explanation: highFatigue
        ? "Fatigue/sleep adjustment actively reduced set density and lengthened rest windows."
        : "Upper push volume matches your baseline while lower-body recovery finishes clearing.",
      exercises: selected,
    },
    workoutPlan: {
      status: "ready" as const,
      workoutDate: new Date().toISOString().slice(0, 10),
      title: highFatigue ? "Recovery Paced Upper + Core" : "Upper Push + Core",
      durationMinutes: highFatigue ? 30 : 45,
      goalFit: highFatigue ? "97%" : "94%",
      reasonCodes: reasons,
      explanation: highFatigue
        ? "Volume scaled to protect recovery while maintaining motor pattern stimulus."
        : "Upper push volume matches your baseline.",
      exercises: selected,
    },
  };
}

export const DEMO_RECOMMENDATION = buildDemoPlanForState({
  sleepQuality: 4,
  fatigueLevel: 2,
  equipmentList: ["dumbbells", "bench", "pullup_bar"],
}).recommendation;

export const DEMO_WORKOUT_PLAN = buildDemoPlanForState({
  sleepQuality: 4,
  fatigueLevel: 2,
  equipmentList: ["dumbbells", "bench", "pullup_bar"],
}).workoutPlan;

export const DEMO_EXERCISE_MIX = [
  { name: "Tempo Incline Push-Up", sets: 9 },
  { name: "Standing Dumbbell Press", sets: 9 },
  { name: "Single-Arm Dumbbell Row", sets: 8 },
  { name: "Forearm Plank", sets: 6 },
];

export const DEMO_CATALOG = ALL_DEMO_EXERCISES.map(ex => ({
  id: ex.id,
  name: ex.name,
  primaryMuscle: ex.primaryMuscle,
  movementPattern: ex.movementPattern,
  difficulty: ex.difficulty,
  equipment: ex.equipment,
  defaultSets: ex.sets,
  defaultReps: ex.mode === "timed" ? `${ex.targetSeconds}s` : ex.reps,
  restSeconds: ex.restSeconds,
  instructions: ex.instructions,
}));

export const DEMO_ACTIVITY = {
  events: [
    {
      id: "demo-1",
      label: "Lower Strength & Hinge completed",
      date: getDemoDates()[5]?.date ?? "2026-12-27",
      status: "completed",
    },
    {
      id: "demo-2",
      label: "Pull & Posterior Chain completed",
      date: getDemoDates()[4]?.date ?? "2026-12-26",
      status: "completed",
    },
  ],
};

export function getDemoProgressSummary() {
  return {
    completedSessions: 3,
    totalSessions: 4,
    completionRate: 75,
    totalMinutes: 135,
    currentStreak: 3,
    averageEnergy: 4.3,
    averageDifficulty: 3.4,
    trend: getDemoDates(),
  };
}

export const DEMO_HISTORY = [
  {
    id: 101,
    workoutDate: getDemoDates()[5]?.date ?? "2026-12-27",
    title: "Lower Strength & Hinge",
    goal: "build_muscle",
    status: "completed" as const,
    durationMinutes: 46,
    setCount: 12,
    completedAt: new Date().toISOString(),
    energy: 4,
    difficulty: 4,
    notes: "Steady bracing through goblet squats and RDLs.",
  },
  {
    id: 102,
    workoutDate: getDemoDates()[4]?.date ?? "2026-12-26",
    title: "Pull & Posterior Chain",
    goal: "build_muscle",
    status: "completed" as const,
    durationMinutes: 42,
    setCount: 11,
    completedAt: new Date().toISOString(),
    energy: 5,
    difficulty: 3,
    notes: "Added 2.5 kg to dumbbell rows with crisp tempo.",
  },
];

export function buildDemoCoachReply(question: string, exerciseSlug?: string) {
  const focus = ALL_DEMO_EXERCISES.find(item => item.slug === exerciseSlug);
  const q = question.toLowerCase();
  if (focus) {
    return `For **${focus.name}** (${focus.sets} sets · ${
      focus.mode === "timed" ? `${focus.targetSeconds}s` : `${focus.reps} reps`
    }): ${focus.instructions}\n\nKey checkpoints:\n- ${focus.tutorialSteps.join("\n- ")}`;
  }
  if (q.includes("knee") || q.includes("shoulder") || q.includes("pain")) {
    return "Swap overhead pressing or deep flexion for a neutral-grip floor press or slow isometric hold at a comfortable range, keeping RPE around 7/10.";
  }
  return "Today’s **Upper Push + Core** plan balances chest and shoulder stability while rotating around recovered muscle groups. Focus on controlled 3-second lowering and take full rest between working sets.";
}
