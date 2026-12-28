import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MuscleAnatomyGlyph } from "@/components/MuscleAnatomyGlyph";
import { usePreviewMode } from "@/contexts/PreviewContext";
import {
  buildDemoPlanForState,
  DEMO_PROFILE,
  getDemoProgressSummary,
} from "@/lib/demoWorkspace";
import {
  HOME_GEAR_OPTIONS,
  parseEquipmentList,
  serializeEquipmentList,
} from "@/lib/equipmentOptions";
import {
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  Check,
  ChevronRight,
  Dumbbell,
  MessageSquareText,
  Minus,
  MoonStar,
  Play,
  Plus,
  SlidersHorizontal,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useReducedMotion } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { formatGoalLabel, formatReasonLabel } from "@/lib/trainingCopy";

const navigationCards = [
  { label: "Workout history", href: "/history", icon: CalendarDays },
  { label: "Progress analytics", href: "/progress", icon: TrendingUp },
  { label: "Exercise library", href: "/exercises", icon: Dumbbell },
];

const CAPABILITY_TICKER = [
  "Adaptive Load Scaling",
  "Interval Timers",
  "Offline Basement Sync",
  "Rapid +/- Set Logging",
  "Sleep & Fatigue Check-in",
  "Apple Health",
  "Health Connect",
  "Garmin Connect",
  "Session Coach",
  "Equipment Filtering",
] as const;

const TRAINING_FEATURES = [
  {
    title: "Recovery-Aware Volume",
    body: "Rate sleep quality and muscle soreness before your first set. High fatigue trims working sets and lengthens rest intervals across today's muscle splits automatically.",
    image: "/images/hero-workout-bg.jpg",
    alt: "Strength athlete focused beside dark dumbbell rack",
  },
  {
    title: "Rapid +/- Set Logging",
    body: "Dial in reps, weight, and RPE with thumb-friendly stepper controls during live sets—built so you stay focused on lifting instead of typing on a small keyboard.",
    image: "/images/showcase-poster.jpg",
    alt: "Dual athlete strength and core training showcase",
  },
  {
    title: "Audio & Haptic Intervals",
    body: "Timed holds like Forearm Plank run on a circular lime countdown ring with customizable countdown beeps and vibration alerts when your set ends.",
    image: "/images/stage-training-bg.jpg",
    alt: "Male athlete performing forearm plank on dark studio mat",
  },
  {
    title: "Equipment-Matched Splits",
    body: "Toggle dumbbells, resistance bands, pull-up bars, benches, or bodyweight only. Every planned exercise regenerates immediately to fit the gear within reach.",
    image: "/images/hero-workout-bg.jpg",
    alt: "Home gym dumbbells aligned in dark obsidian studio",
  },
  {
    title: "Offline Basement Queue",
    body: "Install KINETIQ as a Progressive Web App. When Wi-Fi drops underground, logged sets queue safely in local storage and sync automatically when signal returns.",
    image: "/images/showcase-poster.jpg",
    alt: "Offline-ready athletic strength showcase",
  },
  {
    title: "Wearable Health Import",
    body: "Import Apple Health XML/JSON, Health Connect snapshots, or Garmin exports in Settings to keep sleep, HRV, and resting heart rate calibrated to your plan.",
    image: "/images/stage-training-bg.jpg",
    alt: "Core conditioning hold with dark studio lighting",
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "Do I need an account to browse exercises or test workouts?",
    answer:
      "No. You can explore the Exercise Library, Today's Workout runner, Recommendations, Progress analytics, and AI Coach immediately in guest mode. Sign in anytime from the top lime bar to persist data to PostgreSQL.",
  },
  {
    question: "How do sleep and fatigue ratings change my workout?",
    answer:
      "When sleep drops to 2/5 or lower, or fatigue reaches 4/5 or higher, the planner automatically scales back working set volume and extends rest intervals so you maintain consistency without overreaching.",
  },
  {
    question: "Does set logging work in gym basements without Wi-Fi?",
    answer:
      "Yes. KINETIQ registers a PWA service worker for offline shell caching and queues logged sets locally when disconnected. Once your phone reconnects, queued sets flush automatically.",
  },
  {
    question: "Which wearable exports are supported?",
    answer:
      "Settings supports manual entry or export uploads from Apple Health (.xml/.json), Google Health Connect (.json), and Garmin Connect (.csv/.json).",
  },
  {
    question: "Can I adjust workouts to my home gym gear?",
    answer:
      "Yes. Toggle bodyweight, dumbbells, resistance bands, pull-up bar, or bench directly on the dashboard to adapt today's exercises immediately.",
  },
] as const;

const MOTIVATION_QUOTES = {
  balanced: [
    "Small sessions become strong habits.",
    "Show up with intention; leave with momentum.",
    "Your next set is the only thing you need to solve.",
    "Progress is built one honest effort at a time.",
  ],
  focus: [
    "Control the rep you are in.",
    "A clear target makes the next set simpler.",
    "Quality work starts before the first rep.",
    "Keep the plan simple and the effort honest.",
  ],
  recovery: [
    "Recovery is part of the work, not time away from it.",
    "A smart session leaves room for the next one.",
    "Listen closely; consistency includes adjusting well.",
    "Rest with purpose, then return with intent.",
  ],
  encouragement: [
    "You do not need a perfect session to move forward.",
    "One completed set is still a vote for your future self.",
    "Keep going at a pace you can repeat.",
    "The work you can sustain is the work that changes you.",
  ],
} as const;

type QuotePreference = keyof typeof MOTIVATION_QUOTES;

export default function Home() {
  const { isPreviewMode, openAuthModal } = usePreviewMode();
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const utils = trpc.useUtils();
  const recommendation = trpc.recommendation.today.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const workoutPlan = trpc.workout.today.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const profile = trpc.profile.get.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const progress = trpc.progress.summary.useQuery(
    { days: 30 },
    { enabled: !isPreviewMode }
  );
  const saveProfile = trpc.profile.save.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.profile.get.invalidate(),
        utils.recommendation.today.invalidate(),
        utils.workout.today.invalidate(),
      ]);
    },
    onError: error => {
      toast.error(error?.message ?? "Could not update training readiness.");
    },
  });

  const [sandboxSleep, setSandboxSleep] = useState(4);
  const [sandboxFatigue, setSandboxFatigue] = useState(2);
  const [sandboxGear, setSandboxGear] = useState<string[]>([
    "bodyweight",
    "dumbbells",
    "bench",
    "pullup_bar",
  ]);

  const demoBundle = useMemo(
    () =>
      buildDemoPlanForState({
        sleepQuality: sandboxSleep,
        fatigueLevel: sandboxFatigue,
        equipmentList: sandboxGear,
      }),
    [sandboxFatigue, sandboxGear, sandboxSleep]
  );

  const plan = isPreviewMode ? demoBundle.recommendation : recommendation.data;
  const activeWorkoutPlan = isPreviewMode
    ? demoBundle.workoutPlan
    : workoutPlan.data;
  const activeProfile = isPreviewMode ? DEMO_PROFILE : profile.data;
  const stats = isPreviewMode ? getDemoProgressSummary() : progress.data;
  const isReady = plan?.status === "ready";
  const targetDaysPerWeek = activeProfile?.workoutDaysPerWeek ?? 4;

  const sleepRating = isPreviewMode
    ? sandboxSleep
    : (activeProfile?.sleepQuality ?? 3);
  const fatigueRating = isPreviewMode
    ? sandboxFatigue
    : (activeProfile?.fatigueLevel ?? 2);
  const selectedGear = useMemo(
    () =>
      isPreviewMode
        ? sandboxGear
        : parseEquipmentList(activeProfile?.equipment),
    [activeProfile?.equipment, isPreviewMode, sandboxGear]
  );

  const readinessDraftRef = useRef({
    sleepQuality: sleepRating,
    fatigueLevel: fatigueRating,
    equipmentList: selectedGear,
  });

  useEffect(() => {
    if (!saveProfile.isPending) {
      readinessDraftRef.current = {
        sleepQuality: sleepRating,
        fatigueLevel: fatigueRating,
        equipmentList: selectedGear,
      };
    }
  }, [fatigueRating, saveProfile.isPending, selectedGear, sleepRating]);

  const persistReadinessUpdate = (patch: {
    sleepQuality?: number;
    fatigueLevel?: number;
    equipmentList?: string[];
  }) => {
    const nextSleep =
      patch.sleepQuality ?? readinessDraftRef.current.sleepQuality;
    const nextFatigue =
      patch.fatigueLevel ?? readinessDraftRef.current.fatigueLevel;
    const nextGear =
      patch.equipmentList ?? readinessDraftRef.current.equipmentList;

    readinessDraftRef.current = {
      sleepQuality: nextSleep,
      fatigueLevel: nextFatigue,
      equipmentList: nextGear,
    };

    if (isPreviewMode) {
      if (patch.sleepQuality !== undefined) setSandboxSleep(patch.sleepQuality);
      if (patch.fatigueLevel !== undefined)
        setSandboxFatigue(patch.fatigueLevel);
      if (patch.equipmentList !== undefined)
        setSandboxGear(patch.equipmentList);
      return;
    }

    if (!profile.data) {
      toast.info("Complete onboarding once to persist daily readiness tweaks.");
      return;
    }

    const recoveryFeeling =
      nextFatigue >= 4 || nextSleep <= 2
        ? "recover"
        : nextFatigue <= 2 && nextSleep >= 4
          ? "ready"
          : "okay";

    saveProfile.mutate({
      onboardingStep: profile.data.onboardingStep,
      onboardingCompleted: Boolean(profile.data.onboardingCompleted),
      age: profile.data.age,
      gender: profile.data.gender,
      heightCm: profile.data.heightCm,
      weightKg: profile.data.weightKg,
      fitnessLevel: profile.data.fitnessLevel,
      primaryGoal: profile.data.primaryGoal,
      secondaryGoal: profile.data.secondaryGoal,
      workoutDaysPerWeek: profile.data.workoutDaysPerWeek,
      workoutDurationMinutes: profile.data.workoutDurationMinutes,
      preferredWorkoutTime: profile.data.preferredWorkoutTime,
      environment: profile.data.environment,
      equipment: serializeEquipmentList(nextGear),
      exerciseExclusions: profile.data.exerciseExclusions,
      sleepQuality: nextSleep,
      fatigueLevel: nextFatigue,
      recoveryFeeling,
      quotePreference:
        (profile.data.quotePreference as QuotePreference | null) ?? "balanced",
    });
  };

  const toggleGearItem = (id: string) => {
    const exists = selectedGear.includes(id);
    const next = exists
      ? selectedGear.filter(item => item !== id)
      : [...selectedGear, id];
    const ensured = next.length > 0 ? next : ["bodyweight"];
    persistReadinessUpdate({ equipmentList: ensured });
  };

  const muscleBreakdown = useMemo(() => {
    const exercises = activeWorkoutPlan?.exercises ?? [];
    if (!exercises.length) {
      return [
        { muscle: "Chest", pct: 45 },
        { muscle: "Shoulders", pct: 28 },
        { muscle: "Back", pct: 18 },
        { muscle: "Core", pct: 9 },
      ];
    }
    const counts = new Map<string, number>();
    for (const ex of exercises) {
      const key =
        ex.primaryMuscle.charAt(0).toUpperCase() + ex.primaryMuscle.slice(1);
      counts.set(key, (counts.get(key) ?? 0) + ex.sets);
    }
    const total = Array.from(counts.values()).reduce((sum, v) => sum + v, 0);
    return Array.from(counts.entries())
      .map(([muscle, sets]) => ({
        muscle,
        pct: Math.max(1, Math.round((sets / Math.max(1, total)) * 100)),
      }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [activeWorkoutPlan?.exercises]);

  const weeklyDays = useMemo(() => {
    if (stats?.trend?.length === 7) {
      return stats.trend.map((item, idx) => ({
        date: item.date,
        dayNumber: Number(item.date.slice(8, 10)),
        completed: item.completed > 0,
        isToday: idx === 6,
      }));
    }
    const now = new Date();
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - (6 - idx));
      return {
        date: d.toISOString().slice(0, 10),
        dayNumber: d.getDate(),
        completed: false,
        isToday: idx === 6,
      };
    });
  }, [stats?.trend]);

  const completedThisWeek = weeklyDays.filter(d => d.completed).length;
  const remainingSessions = Math.max(0, targetDaysPerWeek - completedThisWeek);
  const weeklyRatio = Math.min(
    100,
    Math.round((completedThisWeek / Math.max(1, targetDaysPerWeek)) * 100)
  );
  const queueExercises = activeWorkoutPlan?.exercises ?? [];
  const reduceMotion = useReducedMotion();
  const recoveryAdjusted = fatigueRating >= 4 || sleepRating <= 2;
  const saveData =
    typeof navigator !== "undefined" &&
    Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
  const canAutoplayHero = !reduceMotion && !saveData;

  return (
    <div className="w-full overflow-x-clip bg-[#0b0c0e] text-[#f4f4f5]">
      {/* Section 1: Full-Bleed Cinematic Video Hero */}
      <section className="relative flex min-h-[82vh] w-full flex-col items-center justify-center overflow-hidden bg-[#0b0c0e] px-5 pt-28 pb-20 text-center sm:min-h-[88vh] sm:px-8">
        <video
          src="/videos/kinetiq-showcase.mp4"
          poster="/images/showcase-poster.jpg"
          autoPlay={canAutoplayHero}
          muted
          loop
          playsInline
          preload={canAutoplayHero ? "metadata" : "none"}
          aria-label="KINETIQ adaptive training showcase reel"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(11,12,14,0.22)_0%,rgba(11,12,14,0.72)_68%,#0b0c0e_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(180deg,transparent_0%,#0b0c0e_100%)]"
        />

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-5">
          <h1 className="font-display text-5xl leading-[0.94] font-bold tracking-[0.01em] uppercase text-white sm:text-7xl lg:text-[84px]">
            The Future of
            <br />
            <span className="text-[#c6ff38]">Adaptive Training</span>
          </h1>
          <p className="max-w-xl text-sm leading-6 text-[#d4d4d8] sm:text-base">
            Structured strength and core workouts calibrated to your sleep,
            recovery score, and available gear—with interval timers, rapid set
            logging, and offline sync.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 gap-2 rounded-full bg-[#c6ff38] px-7 text-sm font-bold tracking-wide uppercase text-[#0b0c0e] shadow-[0_10px_28px_rgba(198,255,56,0.22)] hover:bg-[#d6ff66]"
            >
              <Link href="/workout">
                Start workout
                <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 rounded-full border-white/25 bg-[#111215]/70 px-6 text-sm font-semibold text-white backdrop-blur-md hover:border-[#c6ff38]/60 hover:bg-[#17191e]"
            >
              <Link href="/exercises">Browse exercises</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Section 2: Infinite Capability Ticker Strip */}
      <div
        aria-label="KINETIQ capabilities"
        className="overflow-hidden border-y border-white/[0.08] bg-[#060708] py-4"
      >
        <div className="hero-marquee-track items-center gap-10">
          {[...CAPABILITY_TICKER, ...CAPABILITY_TICKER].map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex shrink-0 items-center gap-3 font-display text-sm font-semibold tracking-[0.14em] uppercase text-[#d4d4d8]/80 sm:text-base"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#c6ff38]" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Section 3: Interactive Live Workspace */}
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-14 pb-12 sm:px-6 sm:pt-20 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs tracking-wider uppercase text-[#c6ff38]">
              Live workspace
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold uppercase text-white sm:text-4xl">
              Your daily command center
            </h2>
          </div>
          <Link
            href="/exercises"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4d4d8] transition-colors hover:text-[#c6ff38]"
          >
            Open exercise library
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>

        {!isPreviewMode &&
          (recommendation.isError ||
            workoutPlan.isError ||
            profile.isError) && (
            <Card className="rounded-[20px] border-destructive/35 p-0">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-destructive">
                  Some live training data could not be loaded right now. Check
                  your session or connection and retry.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void recommendation.refetch();
                    void workoutPlan.refetch();
                    void profile.refetch();
                  }}
                  className="shrink-0 rounded-full"
                >
                  Retry sync
                </Button>
              </CardContent>
            </Card>
          )}
        <section aria-label="Weekly training streak">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-1.5 rounded-full border border-border bg-card px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:px-5 sm:py-2.5">
            {(() => {
              const groups: Array<{
                connected: boolean;
                items: typeof weeklyDays;
              }> = [];
              for (const day of weeklyDays) {
                const prev = groups[groups.length - 1];
                if (day.completed && !day.isToday && prev?.connected) {
                  prev.items.push(day);
                } else {
                  groups.push({
                    connected: day.completed && !day.isToday,
                    items: [day],
                  });
                }
              }
              return groups.map((group, groupIdx) =>
                group.connected && group.items.length > 1 ? (
                  <div
                    key={`chain-${groupIdx}`}
                    className="flex flex-[var(--span)] items-center justify-around rounded-full bg-[#b4f135] px-1.5 py-1.5 text-[#0b0c0e]"
                    style={
                      {
                        "--span": group.items.length,
                      } as React.CSSProperties
                    }
                  >
                    {group.items.map(day => (
                      <div
                        key={day.date}
                        className="flex flex-col items-center gap-1"
                      >
                        <span className="font-mono text-[11px] font-semibold tabular-nums sm:text-xs">
                          {day.dayNumber}
                        </span>
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0b0c0e] text-[#b4f135]">
                          <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  group.items.map(day => (
                    <div
                      key={day.date}
                      className={`flex flex-1 flex-col items-center gap-1 rounded-full py-1.5 ${
                        day.isToday
                          ? "bg-[#f4f4f5] text-[#0b0c0e]"
                          : day.completed
                            ? "bg-[#b4f135] text-[#0b0c0e]"
                            : "text-muted-foreground"
                      }`}
                    >
                      <span className="font-mono text-[11px] font-medium tabular-nums sm:text-xs">
                        {day.dayNumber}
                      </span>
                      {day.completed ? (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0b0c0e] text-[#b4f135]">
                          <Check className="h-2.5 w-2.5" strokeWidth={2.75} />
                        </span>
                      ) : (
                        <span
                          className={`h-4 w-4 rounded-full border ${
                            day.isToday
                              ? "border-[#0b0c0e]/35"
                              : "border-white/20"
                          }`}
                        />
                      )}
                    </div>
                  ))
                )
              );
            })()}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-[1.15fr_0.9fr_0.85fr]">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                Workout plan
              </h1>
              <Link
                href="/recommendations"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                Why this plan
              </Link>
            </div>

            <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-[24px] border border-white/10 bg-[#14161a] p-5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.4)] sm:p-7">
              <img
                src="/images/hero-workout-bg.jpg"
                alt="Studio workout session atmosphere"
                loading="lazy"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top opacity-75"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(14,16,19,0.22)_0%,rgba(14,16,19,0.74)_46%,#0e1013_100%)]"
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                <span>Your training today</span>
                <span className="rounded-full border border-white/12 bg-[#111215]/75 px-2.5 py-0.5 font-mono text-[11px] text-[#f4f4f5] backdrop-blur-sm">
                  {!isPreviewMode && recommendation.isLoading
                    ? "Preparing your plan"
                    : isReady
                      ? formatGoalLabel(activeProfile?.environment)
                      : "Setup needed"}
                </span>
              </div>

              <div className="relative z-10 mt-14 space-y-2 text-center sm:mt-16 sm:text-left">
                <h2 className="font-display text-4xl leading-[0.98] font-bold tracking-[-0.015em] uppercase text-white sm:text-5xl">
                  {isReady ? plan.title : "Build your adaptive baseline"}
                </h2>

                <p className="font-mono text-xs text-[#d4d4d8] tabular-nums">
                  {isReady
                    ? `${plan.durationMinutes} mins · ${plan.exerciseCount} exercises · ${plan.goalFit} fit`
                    : "Complete your profile to generate today’s session"}
                </p>
              </div>

              <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {muscleBreakdown.map(item => (
                  <div
                    key={item.muscle}
                    className="flex flex-col items-center justify-between rounded-2xl border border-white/12 bg-[#111215]/75 px-2 py-3 text-center backdrop-blur-md"
                  >
                    <span className="text-[11px] font-medium text-[#d4d4d8]">
                      {item.muscle}
                    </span>
                    <MuscleAnatomyGlyph muscle={item.muscle} />
                    <span className="font-mono text-sm font-semibold text-[#b4f135] tabular-nums">
                      {isReady ? `${item.pct}%` : "—"}
                    </span>
                  </div>
                ))}
              </div>

              <div className="relative z-10 mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="h-12 flex-1 rounded-full bg-[#b4f135] text-sm font-semibold text-[#0b0c0e] shadow-none hover:bg-[#c6f754]"
                >
                  <Link href="/workout">
                    <Play className="h-4 w-4 fill-current" strokeWidth={1.75} />
                    Start workout
                  </Link>
                </Button>
                {!isReady && (
                  <Button
                    asChild
                    size="lg"
                    variant="outline"
                    className="h-12 rounded-full border-white/20 bg-white/10 text-white hover:bg-white/20"
                  >
                    <Link href={isReady ? "/workout" : "/onboarding"}>
                      Set up my plan
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Weekly progress
              </h2>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
              >
                Edit baseline
              </Link>
            </div>

            <Card className="rounded-[24px] p-0">
              <CardContent className="flex min-h-[420px] flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-semibold text-foreground">
                        Sessions completed
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Since the start of the week
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                        completedThisWeek > 0
                          ? "bg-[#b4f135]/15 text-[#b4f135]"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {completedThisWeek > 0 ? "On track" : "Ready"}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-col items-center">
                    <svg
                      viewBox="0 0 220 124"
                      className="h-32 w-56 overflow-visible"
                      role="img"
                      aria-label={`${completedThisWeek} of ${targetDaysPerWeek} weekly sessions completed`}
                    >
                      <path
                        d="M 22 108 A 88 88 0 0 1 198 108"
                        fill="none"
                        stroke="#272932"
                        strokeWidth="14"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 22 108 A 88 88 0 0 1 198 108"
                        fill="none"
                        stroke="#b4f135"
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeDasharray={`${Math.PI * 88}`}
                        strokeDashoffset={`${Math.PI * 88 * (1 - weeklyRatio / 100)}`}
                      />
                      <text
                        x="110"
                        y="78"
                        textAnchor="middle"
                        className="fill-muted-foreground text-[11px]"
                      >
                        Remaining
                      </text>
                      <text
                        x="110"
                        y="108"
                        textAnchor="middle"
                        className="fill-foreground font-mono text-3xl font-semibold"
                      >
                        {remainingSessions}
                      </text>
                    </svg>

                    <div className="mt-2 grid w-full grid-cols-3 gap-2 text-center">
                      <div>
                        <p className="text-xs text-muted-foreground">Target</p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                          {targetDaysPerWeek}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Completed
                        </p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                          {completedThisWeek}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Minutes</p>
                        <p className="mt-0.5 font-mono text-base font-semibold text-[#b4f135] tabular-nums">
                          {stats?.totalMinutes ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5">
                    <Button
                      asChild
                      variant="ink"
                      size="lg"
                      className="h-11 w-full rounded-full"
                    >
                      <Link href="/assistant">
                        <MessageSquareText
                          className="h-4 w-4 text-[#b4f135]"
                          strokeWidth={1.5}
                        />
                        Ask Session Coach
                      </Link>
                    </Button>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
                  <MiniRing
                    label="Completion"
                    value={`${stats?.completionRate ?? 0}%`}
                    pct={stats?.completionRate ?? 0}
                    stroke="#b4f135"
                  />
                  <MiniRing
                    label="Energy"
                    value={
                      stats?.averageEnergy != null
                        ? `${stats.averageEnergy}/5`
                        : "—"
                    }
                    pct={((stats?.averageEnergy ?? 0) / 5) * 100}
                    stroke="#4cc38a"
                  />
                  <MiniRing
                    label="Difficulty"
                    value={
                      stats?.averageDifficulty != null
                        ? `${stats.averageDifficulty}/5`
                        : "—"
                    }
                    pct={((stats?.averageDifficulty ?? 0) / 5) * 100}
                    stroke="#60a5fa"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-3 md:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Session queue
              </h2>
              <Link
                href="/workout"
                className="text-xs font-medium text-[#b4f135] hover:underline"
              >
                Open stage
              </Link>
            </div>

            <div className="flex min-h-[420px] flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#14161a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="relative flex h-44 flex-col justify-between overflow-hidden p-5">
                <img
                  src="/images/stage-training-bg.jpg"
                  alt="Active workout stage preview"
                  loading="lazy"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-70"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(14,16,19,0.55)_0%,rgba(14,16,19,0.88)_100%)]"
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-xs text-[#a1a1aa]">
                    Next focus
                  </span>
                  <span className="rounded-full border border-white/12 bg-[#111215]/75 px-2.5 py-0.5 font-mono text-[11px] text-[#f4f4f5]">
                    {queueExercises.length} movements
                  </span>
                </div>
                <div className="relative z-10 flex items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#d4d4d8]">
                      {queueExercises[0]
                        ? `${queueExercises[0].sets} sets · ${queueExercises[0].reps ?? `${queueExercises[0].targetSeconds ?? 30}s`}`
                        : "Profile required"}
                    </p>
                    <p className="text-xl font-semibold text-white">
                      {queueExercises[0]?.name ?? "Complete baseline setup"}
                    </p>
                  </div>
                  <Link
                    href="/workout"
                    aria-label="Go to workout stage"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#b4f135] text-[#0b0c0e] hover:bg-[#c6f754]"
                  >
                    <Play className="h-4 w-4 fill-current" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5 pt-4">
                <div className="divide-y divide-white/[0.08]">
                  {queueExercises.slice(0, 4).map((item, idx) => (
                    <Link
                      key={item.slug}
                      href="/workout"
                      className="flex items-center justify-between py-2.5 text-sm transition-colors hover:text-[#b4f135]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="w-5 font-mono text-xs text-[#71717a]">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="truncate font-medium text-[#f4f4f5]">
                          {item.name}
                        </span>
                      </div>
                      <span className="ml-2 shrink-0 font-mono text-xs text-[#a1a1aa] tabular-nums">
                        {item.sets} ×{" "}
                        {item.mode === "timed"
                          ? `${item.targetSeconds ?? 30}s`
                          : item.reps}
                      </span>
                    </Link>
                  ))}
                  {queueExercises.length === 0 && (
                    <p className="py-6 text-sm text-[#a1a1aa]">
                      Complete your training baseline to generate today's
                      ordered workout sequence.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-xs text-[#a1a1aa]">
                  <span>Timed intervals & rest cues</span>
                  <ChevronRight className="h-4 w-4 text-[#f4f4f5]" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pre-Workout Readiness Check-in & Home Gym Equipment Filtering */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="rounded-[22px] p-0">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MoonStar
                    className="h-4 w-4 text-[#b4f135]"
                    strokeWidth={1.75}
                  />
                  <h3 className="text-base font-semibold text-foreground">
                    Pre-workout recovery check-in
                  </h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                    recoveryAdjusted
                      ? "bg-amber-950/60 text-amber-200 ring-1 ring-amber-500/30"
                      : "bg-[#b4f135]/15 text-[#b4f135]"
                  }`}
                >
                  {recoveryAdjusted ? "Recovery scaled" : "Full load ready"}
                </span>
              </div>

              <p className="text-xs leading-5 text-secondary-foreground">
                {recoveryAdjusted
                  ? `Sleep ${sleepRating}/5 and fatigue ${fatigueRating}/5 automatically trimmed working sets and lengthened rest pauses across today's muscle splits.`
                  : `Sleep ${sleepRating}/5 and fatigue ${fatigueRating}/5 keep full target sets and progressive muscle load splits active.`}
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-medium text-foreground">
                    Sleep quality (1–5)
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map(score => (
                      <button
                        key={`sleep-${score}`}
                        type="button"
                        disabled={saveProfile.isPending}
                        onClick={() =>
                          persistReadinessUpdate({ sleepQuality: score })
                        }
                        className={`h-9 rounded-xl font-mono text-xs font-medium transition-colors ${
                          sleepRating === score
                            ? "bg-[#f4f4f5] font-semibold text-[#0b0c0e]"
                            : "border border-border bg-secondary text-foreground hover:bg-[#272a34]"
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-foreground">
                    Muscle soreness / fatigue (1–5)
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map(score => (
                      <button
                        key={`fatigue-${score}`}
                        type="button"
                        disabled={saveProfile.isPending}
                        onClick={() =>
                          persistReadinessUpdate({ fatigueLevel: score })
                        }
                        className={`h-9 rounded-xl font-mono text-xs font-medium transition-colors ${
                          fatigueRating === score
                            ? "bg-[#b4f135] font-semibold text-[#0b0c0e]"
                            : "border border-border bg-secondary text-foreground hover:bg-[#272a34]"
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[22px] p-0">
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 text-[#b4f135]"
                    strokeWidth={1.75}
                  />
                  <h3 className="text-base font-semibold text-foreground">
                    Available home gym gear
                  </h3>
                </div>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {selectedGear.length} selected
                </span>
              </div>

              <p className="text-xs leading-5 text-secondary-foreground">
                Toggle the gear within reach today to regenerate exercises and
                target muscle splits immediately.
              </p>

              <div className="flex flex-wrap gap-2">
                {HOME_GEAR_OPTIONS.map(gear => {
                  const active = selectedGear.includes(gear.id);
                  return (
                    <button
                      key={gear.id}
                      type="button"
                      disabled={saveProfile.isPending}
                      onClick={() => toggleGearItem(gear.id)}
                      aria-pressed={active}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                        active
                          ? "bg-[#b4f135] font-semibold text-[#0b0c0e]"
                          : "border border-border bg-secondary text-foreground hover:bg-[#272a34]"
                      }`}
                    >
                      {active ? (
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      ) : null}
                      <span>{gear.label}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="rounded-[22px] p-0">
            <CardContent className="p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-foreground">
                  Why this plan
                </h3>
                <Link
                  href="/recommendations"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#b4f135] hover:underline"
                >
                  See why this plan{" "}
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Link>
              </div>
              <p className="mt-2 text-sm leading-6 text-secondary-foreground">
                Sessions adjust automatically around your goal, recovery state,
                available time, and equipment.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {(isReady
                  ? plan.reasons
                  : ["GOAL_ALIGNMENT", "MUSCLE_RECOVERY", "TIME_CONSTRAINT"]
                ).map(code => (
                  <span
                    key={code}
                    className="rounded-full border border-border bg-secondary px-3 py-1 font-mono text-xs text-foreground"
                  >
                    {formatReasonLabel(code)}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          <MotivationQuote
            preference={
              (activeProfile?.quotePreference as QuotePreference | null) ??
              "balanced"
            }
          />
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {navigationCards.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-secondary"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-foreground">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-foreground">
                  <Icon className="h-4 w-4 text-[#b4f135]" strokeWidth={1.5} />
                </span>
                {label}
              </span>
              <ChevronRight
                className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                strokeWidth={1.5}
              />
            </Link>
          ))}
        </section>
      </div>

      {/* Section 4: Training Re-Imagined Interactive Accordion */}
      <section className="border-t border-white/[0.08] bg-[#060708] py-16 sm:py-24">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.15fr_0.85fr] lg:px-8">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[26px] border border-white/10 bg-[#14161a] shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <img
              src={TRAINING_FEATURES[activeFeatureIdx].image}
              alt={TRAINING_FEATURES[activeFeatureIdx].alt}
              loading="lazy"
              className="h-full w-full object-cover object-center transition-opacity duration-300"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,rgba(6,7,8,0.88)_100%)]"
            />
            <div className="absolute right-5 bottom-5 left-5">
              <span className="inline-flex rounded-full bg-[#c6ff38] px-3 py-1 font-mono text-[11px] font-bold uppercase text-[#0b0c0e]">
                {String(activeFeatureIdx + 1).padStart(2, "0")} / 06
              </span>
              <p className="mt-2 font-display text-2xl font-bold uppercase text-white">
                {TRAINING_FEATURES[activeFeatureIdx].title}
              </p>
            </div>
          </div>

          <div className="divide-y divide-white/[0.1] border-y border-white/[0.1]">
            {TRAINING_FEATURES.map((feat, idx) => {
              const open = idx === activeFeatureIdx;
              return (
                <div key={feat.title}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setActiveFeatureIdx(idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:text-[#c6ff38]"
                  >
                    <span
                      className={`text-base font-medium sm:text-lg ${
                        open ? "text-[#c6ff38]" : "text-white"
                      }`}
                    >
                      {feat.title}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-white">
                      {open ? (
                        <Minus className="h-3.5 w-3.5 text-[#c6ff38]" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>
                  {open ? (
                    <p className="pb-4 pr-8 text-sm leading-6 text-[#a1a1aa]">
                      {feat.body}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="space-y-4 lg:text-right">
            <h2 className="font-display text-4xl leading-[0.94] font-bold uppercase text-white sm:text-5xl">
              Training
              <br />
              <span className="text-[#c6ff38]">Re-Imagined</span>
            </h2>
            <p className="text-sm leading-6 text-[#a1a1aa] lg:ml-auto lg:max-w-xs">
              Every control in KINETIQ is tuned to cut gym friction—faster set
              logging, sharper form cues, and smarter recovery scaling.
            </p>
            <div className="pt-2">
              <Button
                asChild
                size="lg"
                className="h-11 gap-2 rounded-full bg-[#c6ff38] px-6 text-xs font-bold tracking-wider uppercase text-[#0b0c0e] hover:bg-[#d6ff66]"
              >
                <Link href="/exercises">
                  Explore exercises
                  <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Before You Start FAQ */}
      <section className="border-t border-white/[0.08] bg-[#0b0c0e] py-16 sm:py-24">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <div className="space-y-3">
            <p className="font-mono text-xs tracking-wider uppercase text-[#c6ff38]">
              Questions, answered
            </p>
            <h2 className="font-display text-4xl leading-[0.94] font-bold uppercase text-white sm:text-5xl">
              Before you
              <br />
              get started
            </h2>
          </div>
          <div className="divide-y divide-white/[0.1] border-y border-white/[0.1]">
            {FAQ_ITEMS.map((faq, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left"
                  >
                    <span className="text-sm font-semibold tracking-wide uppercase text-white sm:text-base">
                      {faq.question}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-[#c6ff38]">
                      {open ? (
                        <Minus className="h-3.5 w-3.5" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>
                  {open ? (
                    <p className="pb-4 pr-8 text-sm leading-6 text-[#a1a1aa]">
                      {faq.answer}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 6: Bottom CTA Banner & Multi-Column Dark Footer */}
      <section className="relative overflow-hidden border-t border-white/[0.08] bg-[#060708]">
        <div className="relative mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-4 py-20 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(198,255,56,0.12),transparent_46%)]"
          />
          <div className="relative z-10 max-w-xl space-y-3">
            <h2 className="font-display text-4xl leading-[0.94] font-bold uppercase text-white sm:text-5xl">
              Transform your
              <br />
              <span className="text-[#c6ff38]">training today</span>
            </h2>
            <p className="text-sm leading-6 text-[#a1a1aa]">
              Start logging structured sets immediately—no credit card or
              account required to explore every feature.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 gap-2 rounded-full bg-[#c6ff38] px-7 text-sm font-bold tracking-wide uppercase text-[#0b0c0e] hover:bg-[#d6ff66]"
            >
              <Link href="/workout">
                Start workout
                <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
              </Link>
            </Button>
          </div>
        </div>

        <footer className="border-t border-white/[0.08] bg-[#040506]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
            <div className="col-span-2 space-y-3 md:col-span-1">
              <div className="inline-flex items-center gap-1.5 font-display text-2xl font-bold tracking-[0.06em] uppercase text-white">
                <Zap className="h-5 w-5 fill-[#c6ff38] text-[#c6ff38]" />
                <span>KINETIQ</span>
              </div>
              <p className="max-w-xs text-xs leading-5 text-[#85858b]">
                Adaptive strength training, guided intervals, and offline-first
                progress tracking.
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-mono font-semibold uppercase text-[#d4d4d8]">
                Training
              </p>
              <div className="flex flex-col gap-2 text-[#85858b]">
                <Link href="/workout" className="hover:text-[#c6ff38]">
                  Today&apos;s workout
                </Link>
                <Link href="/exercises" className="hover:text-[#c6ff38]">
                  Exercise library
                </Link>
                <Link href="/recommendations" className="hover:text-[#c6ff38]">
                  Recommendations
                </Link>
                <Link href="/assistant" className="hover:text-[#c6ff38]">
                  AI Coach
                </Link>
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-mono font-semibold uppercase text-[#d4d4d8]">
                Analytics
              </p>
              <div className="flex flex-col gap-2 text-[#85858b]">
                <Link href="/progress" className="hover:text-[#c6ff38]">
                  Progress analytics
                </Link>
                <Link href="/history" className="hover:text-[#c6ff38]">
                  Workout history
                </Link>
                <Link href="/consistency" className="hover:text-[#c6ff38]">
                  Consistency
                </Link>
                <Link href="/onboarding" className="hover:text-[#c6ff38]">
                  Baseline setup
                </Link>
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-mono font-semibold uppercase text-[#d4d4d8]">
                Account
              </p>
              <div className="flex flex-col items-start gap-2 text-[#85858b]">
                <Link href="/profile" className="hover:text-[#c6ff38]">
                  Profile
                </Link>
                <Link href="/settings" className="hover:text-[#c6ff38]">
                  Settings &amp; wearables
                </Link>
                <Link href="/notifications" className="hover:text-[#c6ff38]">
                  Notifications
                </Link>
                {isPreviewMode ? (
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="font-medium text-[#c6ff38] hover:underline"
                  >
                    Sign in / Create account
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          <div className="border-t border-white/[0.06] px-4 py-4 text-center font-mono text-[11px] text-[#6a6a72]">
            © {new Date().getFullYear()} KINETIQ · Adaptive Fitness Platform
          </div>
        </footer>
      </section>
    </div>
  );
}

function MiniRing({
  label,
  value,
  pct,
  stroke,
}: {
  label: string;
  value: string;
  pct: number;
  stroke: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <div className="relative flex h-12 w-12 items-center justify-center">
        <svg viewBox="0 0 48 48" className="h-12 w-12 -rotate-90">
          <circle
            cx="24"
            cy="24"
            r={radius}
            fill="none"
            stroke="#272932"
            strokeWidth="4"
          />
          <circle
            cx="24"
            cy="24"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped / 100)}
          />
        </svg>
        <span className="absolute font-mono text-[10px] font-semibold text-foreground tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}

function MotivationQuote({ preference }: { preference: QuotePreference }) {
  const [quoteIndex, setQuoteIndex] = useState(0);
  const quotes = MOTIVATION_QUOTES[preference];
  const quote = quotes[quoteIndex % quotes.length];

  useEffect(() => {
    const rotation = window.setInterval(() => {
      setQuoteIndex(current => (current + 1) % quotes.length);
    }, 5000);
    return () => window.clearInterval(rotation);
  }, [quotes.length]);

  return (
    <Card className="rounded-[22px] p-0">
      <CardContent className="flex h-full flex-col justify-between p-6">
        <p className="font-mono text-xs text-muted-foreground">Training cue</p>
        <p
          className="mt-3 text-base font-medium leading-6 text-foreground"
          aria-live="polite"
        >
          {quote}
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Matched to your profile motivation style
        </p>
      </CardContent>
    </Card>
  );
}
