import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Dumbbell,
  Info,
  MessageSquareText,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePreviewMode } from "@/contexts/PreviewContext";
import { enqueueOfflineSet } from "@/lib/offlineQueue";
import { trpc } from "@/lib/trpc";
import { formatReasonLabel } from "@/lib/trainingCopy";
import {
  type CoachVoiceGender,
  loadVoiceCoachSettings,
  saveVoiceCoachSettings,
  speakCoachLine,
  stopCoachSpeech,
} from "@/lib/voiceCoach";
import { toast } from "sonner";

type Session = NonNullable<
  ReturnType<typeof trpc.workout.start.useMutation>["data"]
> & {
  status: "started";
  workout?: {
    id: number;
    exercises?: Array<{ id: number; slug: string; sets: number }>;
  };
};

function triggerHapticAndSound(
  kind: "tick" | "complete",
  audioEnabled: boolean
) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(kind === "complete" ? [140, 60, 200] : 35);
  }
  if (!audioEnabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, delaySec: number, durationSec: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delaySec);
      gain.gain.setValueAtTime(0.14, ctx.currentTime + delaySec);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + delaySec + durationSec
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delaySec);
      osc.stop(ctx.currentTime + delaySec + durationSec);
    };
    if (kind === "tick") {
      playTone(540, 0, 0.08);
    } else {
      playTone(720, 0, 0.14);
      playTone(960, 0.16, 0.22);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Web Audio unavailable
  }
}

function AnimatedExerciseGuide({
  movementPattern,
  name,
  steps,
  tutorialMedia,
}: {
  movementPattern: string;
  name: string;
  steps: string[];
  tutorialMedia?: {
    src: string;
    sourceUrl: string;
    attribution?: string;
    license?: string;
  };
}) {
  const [mediaFailed, setMediaFailed] = useState(false);
  useEffect(() => {
    setMediaFailed(false);
  }, [tutorialMedia?.src]);
  const showMedia = Boolean(tutorialMedia && !mediaFailed);

  return (
    <aside className="exercise-guide" aria-label={`${name} movement guide`}>
      {showMedia && tutorialMedia ? (
        <figure className="exercise-guide-media">
          <img
            src={tutorialMedia.src}
            alt={`${name} exercise demonstration`}
            loading="lazy"
            onError={() => setMediaFailed(true)}
          />
          {tutorialMedia.attribution ? (
            <figcaption>
              <a
                href={tutorialMedia.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-white/30 underline-offset-2"
              >
                {tutorialMedia.attribution}
              </a>
              {tutorialMedia.license ? (
                <>
                  <span aria-hidden="true"> · </span>
                  {tutorialMedia.license}
                </>
              ) : null}
            </figcaption>
          ) : null}
        </figure>
      ) : (
        <div
          className={`exercise-guide-figure exercise-guide-${movementPattern}`}
          aria-hidden="true"
        >
          <span className="exercise-guide-motion-label">
            {movementPattern === "horizontal_push"
              ? "lower · press"
              : movementPattern === "carry"
                ? "hold · breathe"
                : "down · drive"}
          </span>
          <span className="exercise-guide-head" />
          <span className="exercise-guide-torso" />
          <span className="exercise-guide-arm exercise-guide-arm-left" />
          <span className="exercise-guide-arm exercise-guide-arm-right" />
          <span className="exercise-guide-leg exercise-guide-leg-left" />
          <span className="exercise-guide-leg exercise-guide-leg-right" />
        </div>
      )}
      <div className="min-w-0">
        <p className="font-mono text-xs text-muted-foreground">Form cues</p>
        <ol className="mt-2 space-y-1.5 text-xs leading-5 text-secondary-foreground">
          {steps.map((step, index) => (
            <li key={step}>
              <span className="mr-1.5 font-mono text-foreground">
                {index + 1}.
              </span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

export default function Workout() {
  const { isPreviewMode, openAuthModal } = usePreviewMode();
  const workout = trpc.workout.today.useQuery(undefined, {
    enabled: !isPreviewMode,
  });
  const plan = isPreviewMode ? undefined : workout.data;
  const [session, setSession] = useState<Session | null>(null);
  const [intervalAnnouncement, setIntervalAnnouncement] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [spotlightMediaFailed, setSpotlightMediaFailed] = useState(false);
  const [initialVoiceSettings] = useState(() => loadVoiceCoachSettings());
  const [audioCuesEnabled, setAudioCuesEnabled] = useState(
    initialVoiceSettings.enabled
  );
  const [coachGender, setCoachGender] = useState<CoachVoiceGender>(
    initialVoiceSettings.gender
  );
  const [loggedSets, setLoggedSets] = useState<Record<string, number>>({});
  const [reps, setReps] = useState<Record<string, string>>({});
  const [load, setLoad] = useState<Record<string, string>>({});
  const [rpe, setRpe] = useState<Record<string, string>>({});
  const [energy, setEnergy] = useState("4");
  const [difficulty, setDifficulty] = useState("3");
  const [notes, setNotes] = useState("");
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [exerciseTimers, setExerciseTimers] = useState<Record<string, number>>(
    {}
  );
  const [activeExerciseTimer, setActiveExerciseTimer] = useState<string | null>(
    null
  );
  const lastCueSecondRef = useRef<string | null>(null);

  const utils = trpc.useUtils();
  const start = trpc.workout.start.useMutation();
  const logSet = trpc.workout.logSet.useMutation();
  const complete = trpc.workout.complete.useMutation({
    onSuccess: async () => {
      if (audioCuesEnabled) {
        speakCoachLine(
          "Workout complete. Great session, everything is saved.",
          coachGender
        );
      }
      await Promise.all([
        utils.history.list.invalidate(),
        utils.progress.summary.invalidate(),
        utils.analytics.exerciseMix.invalidate(),
        utils.notifications.activity.invalidate(),
        utils.recommendation.today.invalidate(),
        utils.workout.today.invalidate(),
      ]);
    },
  });
  const isSessionComplete = complete.isSuccess;

  useEffect(() => {
    const current = loadVoiceCoachSettings();
    saveVoiceCoachSettings({
      ...current,
      enabled: audioCuesEnabled,
      gender: coachGender,
    });
  }, [audioCuesEnabled, coachGender]);

  useEffect(() => {
    return () => {
      stopCoachSpeech();
    };
  }, []);

  const sessionWorkout = session?.workout;
  const completedExercises =
    plan?.exercises.filter(
      exercise => (loggedSets[exercise.slug] ?? 0) >= exercise.sets
    ).length ?? 0;
  const completionPercent = plan?.exercises.length
    ? Math.round((completedExercises / plan.exercises.length) * 100)
    : 0;

  useEffect(() => {
    setSpotlightMediaFailed(false);
  }, [activeIndex]);

  useEffect(() => {
    if (!sessionStartedAt || timerPaused || isSessionComplete) return;
    const tick = window.setInterval(() => {
      setElapsedSeconds(current => current + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [isSessionComplete, sessionStartedAt, timerPaused]);

  useEffect(() => {
    if (!activeExerciseTimer) return;
    const timer = window.setInterval(() => {
      setExerciseTimers(current => {
        const prev = current[activeExerciseTimer] ?? 0;
        const nextValue = Math.max(0, prev - 1);
        const cueKey = `${activeExerciseTimer}:${nextValue}`;
        const activeTarget =
          plan?.exercises.find(ex => ex.slug === activeExerciseTimer)
            ?.targetSeconds ?? 0;
        if (
          activeTarget >= 20 &&
          nextValue === Math.floor(activeTarget / 2) &&
          lastCueSecondRef.current !== cueKey
        ) {
          lastCueSecondRef.current = cueKey;
          if (audioCuesEnabled) {
            speakCoachLine("Halfway there. Keep breathing.", coachGender);
          }
        }
        if (nextValue > 0 && nextValue <= 3 && lastCueSecondRef.current !== cueKey) {
          lastCueSecondRef.current = cueKey;
          triggerHapticAndSound("tick", audioCuesEnabled);
          if (audioCuesEnabled) {
            speakCoachLine(String(nextValue), coachGender);
          }
        }
        if (prev > 0 && nextValue === 0) {
          lastCueSecondRef.current = cueKey;
          triggerHapticAndSound("complete", audioCuesEnabled);
          if (audioCuesEnabled) {
            speakCoachLine("Interval complete. Log your set.", coachGender);
          }
          toast.success("Interval complete — log your set.");
          setIntervalAnnouncement("Interval complete. Log your set.");
          setActiveExerciseTimer(null);
        }
        return { ...current, [activeExerciseTimer]: nextValue };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExerciseTimer, audioCuesEnabled, coachGender, plan?.exercises]);

  useEffect(() => {
    if (!sessionWorkout || isPreviewMode) return;
    const storageKey = `adaptive-workout-timer:${sessionWorkout.id}`;
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored) as {
        elapsedSeconds?: number;
        paused?: boolean;
      };
      if (typeof parsed.elapsedSeconds === "number") {
        setElapsedSeconds(parsed.elapsedSeconds);
      }
      if (parsed.paused) {
        setTimerPaused(true);
        setSessionStartedAt(null);
      }
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  }, [isPreviewMode, sessionWorkout]);

  useEffect(() => {
    if (!sessionWorkout || isSessionComplete || isPreviewMode) return;
    window.localStorage.setItem(
      `adaptive-workout-timer:${sessionWorkout.id}`,
      JSON.stringify({ elapsedSeconds, paused: timerPaused })
    );
  }, [elapsedSeconds, isPreviewMode, isSessionComplete, sessionWorkout, timerPaused]);

  const formattedElapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;
  const sessionExercises = sessionWorkout?.exercises ?? [];
  const allSetsLogged = useMemo(
    () =>
      Boolean(
        plan?.status === "ready" &&
          plan.exercises.length > 0 &&
          plan.exercises.every(
            exercise => (loggedSets[exercise.slug] ?? 0) >= exercise.sets
          )
      ),
    [loggedSets, plan]
  );

  if (!isPreviewMode && workout.isLoading) {
    return (
      <div className="mx-auto max-w-5xl py-8 text-sm text-secondary-foreground">
        Loading today’s session…
      </div>
    );
  }

  if (!isPreviewMode && workout.isError) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        <Card className="rounded-[22px] border-destructive/30 p-0">
          <CardContent className="space-y-4 p-8">
            <h1 className="text-xl font-semibold text-foreground">
              Could not load today’s workout
            </h1>
            <p className="text-sm text-secondary-foreground">
              Verify your connection or sign in again, then retry loading your
              session plan.
            </p>
            <Button
              type="button"
              onClick={() => void workout.refetch()}
              className="rounded-full"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isPreviewMode) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        <Button
          asChild
          variant="ghost"
          className="gap-2 px-0 text-secondary-foreground"
        >
          <Link href="/">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back to
            dashboard
          </Link>
        </Button>
        <Card className="rounded-2xl p-0">
          <CardContent className="space-y-4 p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Today’s session
            </h1>
            <p className="max-w-xl text-sm leading-6 text-secondary-foreground">
              Sign in to generate your personalized workout, run interval
              timers, and save every set to your training log.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                type="button"
                size="lg"
                onClick={openAuthModal}
                className="rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
              >
                Sign in
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/exercises">Browse exercises</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!plan || plan.status === "profile_needed") {
    return (
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        <Button
          asChild
          variant="ghost"
          className="gap-2 px-0 text-secondary-foreground"
        >
          <Link href="/">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Back to
            dashboard
          </Link>
        </Button>
        <Card className="rounded-2xl p-0">
          <CardContent className="space-y-4 p-8">
            <Badge variant="secondary">Setup required</Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Build your first adaptive session
            </h1>
            <p className="max-w-xl text-sm leading-6 text-secondary-foreground">
              Complete onboarding so your session matches your goal, time,
              equipment, and recovery state.
            </p>
            <Button asChild size="lg" className="mt-2 rounded-full">
              <Link href="/onboarding">Complete onboarding</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeExercise =
    plan.exercises[Math.min(activeIndex, Math.max(0, plan.exercises.length - 1))];
  const nextExercise = plan.exercises[activeIndex + 1] ?? null;

  const startSession = () => {
    start.mutate(undefined, {
      onSuccess: result => {
        if (result.status === "started") {
          setSession(result as Session);
          setSessionStartedAt(Date.now());
          setElapsedSeconds(0);
          setTimerPaused(false);
          if (audioCuesEnabled && plan.exercises[0]) {
            const first = plan.exercises[0];
            speakCoachLine(
              `Session started. First up, ${first.name}. ${first.sets} sets.`,
              coachGender
            );
          }
        }
      },
    });
  };

  const handleLogSet = (
    slug: string,
    exercise: (typeof plan.exercises)[number]
  ) => {
    const persisted = sessionExercises.find(item => item.slug === slug);
    const setNumber = (loggedSets[slug] ?? 0) + 1;

    if (isPreviewMode) {
      triggerHapticAndSound("tick", audioCuesEnabled);
      setLoggedSets(current => ({ ...current, [slug]: setNumber }));
      if (
        setNumber >= exercise.sets &&
        activeIndex < plan.exercises.length - 1
      ) {
        const upcoming = plan.exercises[activeIndex + 1];
        if (audioCuesEnabled && upcoming) {
          speakCoachLine(`Set complete. Next up, ${upcoming.name}.`, coachGender);
        }
        setActiveIndex(current => current + 1);
      } else if (audioCuesEnabled) {
        speakCoachLine("Set logged.", coachGender);
      }
      return;
    }

    if (!sessionWorkout || !persisted) return;
    const payload = {
      workoutId: sessionWorkout.id,
      workoutExerciseId: persisted.id,
      setNumber,
      targetReps: exercise.reps || "60s",
      actualReps:
        exercise.mode === "timed"
          ? (exercise.targetSeconds ?? 0)
          : Number(
              reps[slug] || (exercise.reps || "8").replace(/[^0-9].*$/, "")
            ) || 0,
      loadKg: load[slug] ? Math.round(Number(load[slug])) : undefined,
      perceivedExertion: rpe[slug] ? Number(rpe[slug]) : undefined,
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineSet(payload);
      triggerHapticAndSound("tick", audioCuesEnabled);
      setLoggedSets(current => ({ ...current, [slug]: setNumber }));
      toast.info("Saved offline — will sync once connection resumes.");
      if (
        setNumber >= exercise.sets &&
        activeIndex < plan.exercises.length - 1
      ) {
        setActiveIndex(current => current + 1);
      }
      return;
    }

    logSet.mutate(payload, {
      onSuccess: () => {
        triggerHapticAndSound("tick", audioCuesEnabled);
        setLoggedSets(current => ({ ...current, [slug]: setNumber }));
        if (
          setNumber >= exercise.sets &&
          activeIndex < plan.exercises.length - 1
        ) {
          const upcoming = plan.exercises[activeIndex + 1];
          if (audioCuesEnabled && upcoming) {
            speakCoachLine(
              `Set complete. Next up, ${upcoming.name}.`,
              coachGender
            );
          }
          setActiveIndex(current => current + 1);
        } else if (audioCuesEnabled) {
          speakCoachLine("Set logged.", coachGender);
        }
      },
      onError: error => {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          enqueueOfflineSet(payload);
          setLoggedSets(current => ({ ...current, [slug]: setNumber }));
          toast.info("Connection dropped — set queued offline.");
        } else {
          toast.error(error?.message ?? "Could not log set.");
        }
      },
    });
  };

  const toggleExerciseTimer = (slug: string, seconds: number) => {
    if (activeExerciseTimer === slug) {
      setActiveExerciseTimer(null);
      return;
    }
    setExerciseTimers(current => ({
      ...current,
      [slug]: current[slug] > 0 ? current[slug] : seconds,
    }));
    setActiveExerciseTimer(slug);
    if (audioCuesEnabled) {
      const target = plan.exercises.find(item => item.slug === slug);
      speakCoachLine(
        `Starting ${target?.name ?? "interval"}, ${seconds} seconds. Hold steady.`,
        coachGender
      );
    }
  };

  const resetExerciseTimer = (slug: string, seconds: number) => {
    setActiveExerciseTimer(current => (current === slug ? null : current));
    setExerciseTimers(current => ({ ...current, [slug]: seconds }));
  };

  const toggleTimer = () => {
    if (!sessionWorkout || isSessionComplete) return;
    if (timerPaused) {
      setTimerPaused(false);
      setSessionStartedAt(Date.now());
      return;
    }
    setTimerPaused(true);
    setSessionStartedAt(null);
  };

  const finishSession = () => {
    if (!sessionWorkout) return;
    complete.mutate({
      workoutId: sessionWorkout.id,
      energy: Number(energy),
      difficulty: Number(difficulty),
      notes: notes || undefined,
    });
  };

  const stepField = (
    setter: React.Dispatch<React.SetStateAction<Record<string, string>>>,
    slug: string,
    delta: number,
    min: number,
    max: number,
    fallback: number
  ) => {
    setter(current => {
      const parsed = Number(current[slug]);
      const base = Number.isFinite(parsed) && current[slug] !== "" ? parsed : fallback;
      const next = Math.min(max, Math.max(min, Math.round((base + delta) * 10) / 10));
      return { ...current, [slug]: String(next) };
    });
  };

  const activeCount = activeExercise ? (loggedSets[activeExercise.slug] ?? 0) : 0;
  const activeSecondsRemaining = activeExercise
    ? (exerciseTimers[activeExercise.slug] ?? activeExercise.targetSeconds ?? 30)
    : 0;
  const activeTotalSeconds = activeExercise?.targetSeconds ?? 30;
  const ringRatio =
    activeExercise?.mode === "timed" && activeTotalSeconds > 0
      ? Math.max(0, Math.min(1, activeSecondsRemaining / activeTotalSeconds))
      : 1;
  const ringRadius = 48;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const spotlightStudioPhoto =
    activeExercise?.mode === "timed" ||
    activeExercise?.primaryMuscle === "core"
      ? "/images/stage-training-bg.jpg"
      : "/images/hero-workout-bg.jpg";
  const stageImageSrc =
    activeExercise?.tutorialMedia && !spotlightMediaFailed
      ? activeExercise.tutorialMedia.src
      : spotlightStudioPhoto;

  const defaultRepsGuess = activeExercise
    ? Number((activeExercise.reps || "10").replace(/[^0-9].*$/, "")) || 10
    : 10;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <div role="status" aria-live="polite" className="sr-only">
        {intervalAnnouncement}
      </div>
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              asChild
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-full"
              aria-label="Back to dashboard"
            >
              <Link href="/">
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </Button>
            <div>
              <p className="font-mono text-xs text-muted-foreground">
                Today’s session
              </p>
              <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                {plan.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAudioCuesEnabled(enabled => {
                  const next = !enabled;
                  if (!next) stopCoachSpeech();
                  return next;
                });
              }}
              className="h-9 gap-1.5 rounded-full text-xs"
              aria-pressed={audioCuesEnabled}
            >
              {audioCuesEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#b4f135]" strokeWidth={1.75} />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
              )}
              <span>{audioCuesEnabled ? "Voice cues on" : "Voice muted"}</span>
            </Button>
            <div
              role="radiogroup"
              aria-label="Voice assistant gender"
              className="inline-flex h-9 items-center rounded-full border border-border bg-secondary p-0.5 text-xs"
            >
              {(["female", "male"] as const).map(gender => {
                const active = coachGender === gender;
                return (
                  <button
                    key={gender}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setCoachGender(gender);
                      setAudioCuesEnabled(true);
                      speakCoachLine(
                        gender === "female"
                          ? "Female voice coach ready. Let's move with control."
                          : "Male voice coach ready. Let's get to work.",
                        gender
                      );
                    }}
                    className={`h-8 rounded-full px-3 font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b4f135] ${
                      active
                        ? "bg-[#b4f135] text-[#0b0c0e]"
                        : "text-[#d4d4d8] hover:text-foreground"
                    }`}
                  >
                    {gender}
                  </button>
                );
              })}
            </div>
            {!session && (
              <Button
                onClick={startSession}
                disabled={start.isPending}
                size="lg"
                className="h-10 gap-2 rounded-full bg-[#b4f135] px-5 font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
              >
                <Play className="h-4 w-4 fill-current" strokeWidth={1.75} />
                {start.isPending ? "Preparing…" : "Start session"}
              </Button>
            )}
            {session && !isSessionComplete && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={toggleTimer}
                  className="h-9 gap-2 rounded-full"
                  aria-label={timerPaused ? "Resume timer" : "Pause timer"}
                >
                  {timerPaused ? (
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  {timerPaused ? "Resume" : "Pause"}
                </Button>
                <Badge variant={timerPaused ? "secondary" : "default"}>
                  {timerPaused ? "Paused" : "In progress"}
                </Badge>
              </>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between font-mono text-base font-medium text-foreground tabular-nums">
            <span>{session ? formattedElapsed : "00:00"}</span>
            <span className="text-xs text-muted-foreground">
              Session progress · {completedExercises}/{plan.exercises.length}
            </span>
            <span className="text-[#b4f135]">{completionPercent}%</span>
          </div>
          <div
            className="mt-3 grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${Math.max(1, plan.exercises.length)}, minmax(0, 1fr))`,
            }}
          >
            {plan.exercises.map((exercise, idx) => {
              const count = loggedSets[exercise.slug] ?? 0;
              const isDone = count >= exercise.sets;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={exercise.slug}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Jump to ${exercise.name}`}
                  className={`h-2 rounded-full transition-colors ${
                    isDone
                      ? "bg-[#4cc38a]"
                      : isActive
                        ? "bg-[#b4f135]"
                        : "bg-secondary"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </header>

      {activeExercise && (
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden rounded-[24px] border border-white/10 bg-[#14161a] text-white shadow-[0_14px_34px_rgba(0,0,0,0.4)] sm:min-h-[470px]">
            <img
              src={stageImageSrc}
              alt={`${activeExercise.name} exercise demonstration`}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
              onError={() => setSpotlightMediaFailed(true)}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(14,16,19,0.78)_0%,rgba(14,16,19,0.28)_44%,rgba(14,16,19,0.88)_84%,rgba(14,16,19,0.98)_100%)]"
            />

            <div className="relative z-10 flex items-start justify-between gap-3 p-5 sm:p-6">
              <div>
                <p className="font-mono text-xs text-[#d4d4d8] tabular-nums">
                  {activeExercise.sets} sets ·{" "}
                  {activeExercise.mode === "timed"
                    ? `${activeExercise.targetSeconds ?? 30} sec`
                    : `${activeExercise.reps} reps`}
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {activeExercise.name}
                </h2>
              </div>
              <Link
                href={`/assistant?exercise=${encodeURIComponent(activeExercise.slug)}&q=${encodeURIComponent(`Give me form cues and pacing advice for ${activeExercise.name}.`)}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#111215]/75 px-3 text-xs font-medium text-white backdrop-blur-md hover:bg-[#1f2229]"
              >
                <ClipboardList className="h-3.5 w-3.5 text-[#b4f135]" strokeWidth={1.5} />
                Ask Coach
              </Link>
            </div>

            <div className="relative z-10 flex flex-1 items-center justify-center px-5">
              {activeExercise.mode === "timed" ? (
                <button
                  type="button"
                  onClick={() =>
                    toggleExerciseTimer(
                      activeExercise.slug,
                      activeExercise.targetSeconds ?? 30
                    )
                  }
                  aria-label={
                    activeExerciseTimer === activeExercise.slug
                      ? "Pause interval timer"
                      : "Start interval timer"
                  }
                  className="group relative flex h-32 w-32 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b4f135]"
                >
                  <svg viewBox="0 0 116 116" className="h-32 w-32 -rotate-90">
                    <circle
                      cx="58"
                      cy="58"
                      r={ringRadius}
                      fill="rgba(17,18,21,0.62)"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="58"
                      cy="58"
                      r={ringRadius}
                      fill="none"
                      stroke="#b4f135"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - ringRatio)}
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="font-mono text-3xl font-semibold text-white tabular-nums">
                      {Math.floor(activeSecondsRemaining / 60)}:
                      {String(activeSecondsRemaining % 60).padStart(2, "0")}
                    </span>
                    <span className="mt-0.5 text-[10px] font-medium text-[#d4d4d8]">
                      {activeExerciseTimer === activeExercise.slug
                        ? "Tap to pause"
                        : "Tap to run"}
                    </span>
                  </div>
                </button>
              ) : null}
            </div>

            <div className="relative z-10 space-y-3 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-5 pt-4 sm:p-6 sm:pt-4">
              <div className="flex items-center justify-between font-mono text-xs text-white/85 tabular-nums">
                <span>
                  Set {Math.min(activeCount + 1, activeExercise.sets)} of{" "}
                  {activeExercise.sets}
                </span>
                <span>{activeExercise.restSeconds}s rest</span>
              </div>
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${activeExercise.sets}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: activeExercise.sets }, (_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full ${
                      i < activeCount ? "bg-[#b4f135]" : "bg-white/25"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-white/12 pt-3 text-xs text-[#a1a1aa]">
                <span>Coming up</span>
                <span className="font-medium text-white">
                  {nextExercise ? nextExercise.name : "Session wrap-up"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <Card className="rounded-[24px] p-0">
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      Active set logger
                    </p>
                    <h3 className="mt-0.5 text-base font-semibold text-foreground">
                      {activeExercise.name}
                    </h3>
                  </div>
                  <Badge variant="outline" className="font-mono tabular-nums">
                    {activeCount}/{activeExercise.sets}
                  </Badge>
                </div>

                {!session ? (
                  <div className="space-y-3 rounded-xl border border-border bg-background p-4">
                    <div className="flex gap-2.5 text-sm text-secondary-foreground">
                      <Info
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#b4f135]"
                        strokeWidth={1.75}
                      />
                      <p>
                        Start the session to begin the timer, track each set,
                        and save your workout log.
                      </p>
                    </div>
                    <Button
                      onClick={startSession}
                      disabled={start.isPending}
                      size="lg"
                      className="h-11 w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
                    >
                      <Play className="h-4 w-4 fill-current" />{" "}
                      {start.isPending ? "Preparing…" : "Start session"}
                    </Button>
                  </div>
                ) : isSessionComplete ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-[#4cc38a]/30 bg-[#4cc38a]/15 p-4 text-sm font-medium text-[#4cc38a]">
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                    Session completed and saved.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {activeExercise.mode === "timed" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="ink"
                          size="lg"
                          onClick={() =>
                            toggleExerciseTimer(
                              activeExercise.slug,
                              activeExercise.targetSeconds ?? 30
                            )
                          }
                          className="flex-1 rounded-full"
                        >
                          {activeExerciseTimer === activeExercise.slug ? (
                            <Pause className="h-4 w-4 text-[#b4f135]" />
                          ) : (
                            <Play className="h-4 w-4 text-[#b4f135]" />
                          )}
                          {activeExerciseTimer === activeExercise.slug
                            ? "Pause timer"
                            : "Start timer"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          onClick={() =>
                            resetExerciseTimer(
                              activeExercise.slug,
                              activeExercise.targetSeconds ?? 30
                            )
                          }
                          className="rounded-full"
                        >
                          <RotateCcw className="h-4 w-4" /> Reset
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-secondary-foreground">
                          Actual reps (set{" "}
                          {Math.min(activeCount + 1, activeExercise.sets)})
                        </span>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease reps"
                            onClick={() =>
                              stepField(
                                setReps,
                                activeExercise.slug,
                                -1,
                                0,
                                200,
                                defaultRepsGuess
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            value={reps[activeExercise.slug] ?? ""}
                            onChange={event =>
                              setReps(current => ({
                                ...current,
                                [activeExercise.slug]: event.target.value,
                              }))
                            }
                            inputMode="numeric"
                            placeholder={activeExercise.reps}
                            className="h-10 rounded-xl bg-secondary text-center font-mono"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase reps"
                            onClick={() =>
                              stepField(
                                setReps,
                                activeExercise.slug,
                                1,
                                0,
                                200,
                                defaultRepsGuess
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-secondary-foreground">
                          Load (kg)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease load"
                            onClick={() =>
                              stepField(
                                setLoad,
                                activeExercise.slug,
                                -2.5,
                                0,
                                500,
                                0
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            value={load[activeExercise.slug] ?? ""}
                            onChange={event =>
                              setLoad(current => ({
                                ...current,
                                [activeExercise.slug]: event.target.value,
                              }))
                            }
                            inputMode="decimal"
                            placeholder="0"
                            className="h-10 rounded-xl bg-secondary text-center font-mono"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase load"
                            onClick={() =>
                              stepField(
                                setLoad,
                                activeExercise.slug,
                                2.5,
                                0,
                                500,
                                0
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-secondary-foreground">
                          RPE (1–10)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease RPE"
                            onClick={() =>
                              stepField(
                                setRpe,
                                activeExercise.slug,
                                -1,
                                1,
                                10,
                                7
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <Input
                            value={rpe[activeExercise.slug] ?? ""}
                            onChange={event =>
                              setRpe(current => ({
                                ...current,
                                [activeExercise.slug]: event.target.value,
                              }))
                            }
                            inputMode="numeric"
                            placeholder="7"
                            className="h-10 rounded-xl bg-secondary text-center font-mono"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase RPE"
                            onClick={() =>
                              stepField(
                                setRpe,
                                activeExercise.slug,
                                1,
                                1,
                                10,
                                7
                              )
                            }
                            className="h-10 w-10 shrink-0 rounded-xl"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    <Button
                      onClick={() =>
                        handleLogSet(activeExercise.slug, activeExercise)
                      }
                      disabled={
                        activeCount >= activeExercise.sets ||
                        logSet.isPending ||
                        (!isPreviewMode &&
                          activeExercise.mode === "timed" &&
                          activeSecondsRemaining > 0)
                      }
                      size="lg"
                      className="h-11 w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
                    >
                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                      {activeCount >= activeExercise.sets
                        ? "Complete"
                        : !isPreviewMode &&
                            activeExercise.mode === "timed" &&
                            activeSecondsRemaining > 0
                          ? "Finish timer first"
                          : `Log set ${activeCount + 1}`}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="rounded-[24px] border border-white/[0.08] bg-[#14161a] p-5 text-white">
              <p className="text-sm font-semibold text-white">
                First time logging {activeExercise.name}?
              </p>
              <p className="mt-1.5 text-xs leading-5 text-[#a1a1aa]">
                {activeExercise.instructions}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {plan.reasonCodes.slice(0, 3).map(reason => (
                    <span
                      key={reason}
                      className="rounded-full bg-[#1f2229] px-2.5 py-0.5 font-mono text-[11px] text-[#d4d4d8]"
                    >
                      {formatReasonLabel(reason)}
                    </span>
                  ))}
                </div>
                <Link
                  href={`/assistant?exercise=${encodeURIComponent(activeExercise.slug)}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#b4f135] hover:underline"
                >
                  <MessageSquareText className="h-3.5 w-3.5" /> Coach cues
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <Card className="rounded-[24px] p-0">
        <CardHeader className="p-5 pb-4 sm:p-6 sm:pb-4">
          <CardTitle className="text-lg text-foreground">
            Session sequence
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
          {plan.exercises.map((exercise, index) => {
            const count = loggedSets[exercise.slug] ?? 0;
            const persisted = sessionExercises.find(
              item => item.slug === exercise.slug
            );
            const isSelected = index === activeIndex;
            return (
              <div
                key={exercise.slug}
                onClick={() => setActiveIndex(index)}
                className={`cursor-pointer rounded-2xl border p-4 transition-colors sm:p-5 ${
                  isSelected
                    ? "border-[#b4f135]/45 bg-[#1b1e25]"
                    : "border-border bg-background/60 hover:bg-secondary/60"
                }`}
              >
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
                  <div className="flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-xs text-muted-foreground">
                          {String(exercise.position).padStart(2, "0")} ·{" "}
                          {exercise.primaryMuscle}
                        </p>
                        {count >= exercise.sets && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#4cc38a]">
                            <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                            {"Exercise complete"}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-foreground">
                        {exercise.name}
                      </h3>
                      <p className="mt-1 text-sm text-secondary-foreground">
                        {exercise.instructions}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-secondary-foreground tabular-nums">
                      <Badge variant="secondary">
                        {exercise.mode === "timed"
                          ? `${exercise.targetSeconds ?? 0}s timer`
                          : `${exercise.reps} reps`}
                      </Badge>
                      <span>{exercise.sets} sets</span>
                      <span>·</span>
                      <span>{exercise.restSeconds}s rest</span>
                      {session && persisted && (
                        <span className="ml-auto text-muted-foreground">
                          {count} / {exercise.sets} sets logged
                        </span>
                      )}
                    </div>
                  </div>
                  <AnimatedExerciseGuide
                    movementPattern={exercise.movementPattern}
                    name={exercise.name}
                    steps={exercise.tutorialSteps}
                    tutorialMedia={exercise.tutorialMedia}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {session && !isSessionComplete && (
        <Card className="rounded-[24px] p-0">
          <CardHeader className="p-6 pb-4">
            <CardTitle className="text-lg text-foreground">
              Session feedback
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-6 pb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-secondary-foreground">
                Energy (1–5)
                <Input
                  type="number"
                  min="1"
                  max="5"
                  value={energy}
                  onChange={event => setEnergy(event.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-secondary font-mono"
                />
              </label>
              <label className="text-xs font-medium text-secondary-foreground">
                Difficulty (1–5)
                <Input
                  type="number"
                  min="1"
                  max="5"
                  value={difficulty}
                  onChange={event => setDifficulty(event.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-secondary font-mono"
                />
              </label>
            </div>
            <label className="block text-xs font-medium text-secondary-foreground">
              Session notes
              <Input
                value={notes}
                onChange={event => setNotes(event.target.value)}
                placeholder="How did the load and pacing feel"
                className="mt-1.5 h-10 rounded-xl bg-secondary"
              />
            </label>
            <Button
              onClick={finishSession}
              disabled={!allSetsLogged || complete.isPending}
              size="lg"
              className="w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754] sm:w-auto"
            >
              <Send className="h-4 w-4" strokeWidth={1.75} />
              {complete.isPending
                ? "Saving…"
                : allSetsLogged
                  ? "Complete workout"
                  : "Log all sets to finish"}
            </Button>
          </CardContent>
        </Card>
      )}

      {isSessionComplete && (
        <Card className="rounded-2xl border-[#4cc38a]/30 bg-[#4cc38a]/12 p-0">
          <CardContent className="flex items-center gap-3 p-5 text-[#4cc38a]">
            <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
            <p className="text-sm font-medium">
              Workout complete. Your session is saved and your next plan will
              learn from it.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric
          label="Duration"
          value={`${plan.durationMinutes}m`}
          icon={Clock3}
        />
        <Metric
          label="Exercises"
          value={`${plan.exercises.length}`}
          icon={Dumbbell}
        />
        <Metric
          label="Completed"
          value={`${completedExercises}/${plan.exercises.length}`}
          icon={CheckCircle2}
        />
        <Metric
          label="Status"
          value={
            isSessionComplete
              ? "Completed"
              : session
                ? "In progress"
                : "Ready"
          }
          icon={Clock3}
        />
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Clock3;
}) {
  return (
    <Card className="rounded-2xl p-0">
      <CardContent className="flex items-center gap-3 p-4">
        <Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
