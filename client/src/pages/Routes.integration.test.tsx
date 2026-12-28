// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { fireEvent, within } from "@testing-library/dom";

(globalThis as any).React = React;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

type ErrorFlags = Partial<Record<string, boolean>>;
type LoadingFlags = Partial<Record<string, boolean>>;

const sim = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let authUser: any = null;
  let profileData: any = null;
  let workouts: any[] = [];
  let setsByWorkout = new Map<number, any[]>();
  let coachMessages: Array<{ role: "user" | "assistant"; content: string }> =
    [];
  let errorFlags: ErrorFlags = {};
  let loadingFlags: LoadingFlags = {};
  let calls = {
    profileSave: [] as any[],
    logSet: [] as any[],
    complete: [] as any[],
    reminderPrefs: [] as any[],
    wearableImport: [] as any[],
    assistantAsk: [] as any[],
  };

  function notify() {
    listeners.forEach(fn => fn());
  }

  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    notify,
    calls,
    setErrors(next: ErrorFlags) {
      errorFlags = next;
      notify();
    },
    setLoading(next: LoadingFlags) {
      loadingFlags = next;
      notify();
    },
    getAuthUser: () => authUser,
    setAuthUser(user: any) {
      authUser = user;
      notify();
    },
    getProfile: () => profileData,
    setProfile(profile: any) {
      profileData = profile;
      notify();
    },
    getError: (key: string) => Boolean(errorFlags[key]),
    getLoading: (key: string) => Boolean(loadingFlags[key]),
    setWorkouts(next: any[]) {
      workouts = next;
      notify();
    },
    getWorkouts: () => workouts,
    getSetsMap: () => setsByWorkout,
    getCoachMessages: () => coachMessages,
    setCoachMessages(
      next: Array<{ role: "user" | "assistant"; content: string }>
    ) {
      coachMessages = next;
      notify();
    },
    reset() {
      authUser = null;
      profileData = null;
      workouts = [];
      setsByWorkout = new Map();
      coachMessages = [];
      errorFlags = {};
      loadingFlags = {};
      calls = {
        profileSave: [],
        logSet: [],
        complete: [],
        reminderPrefs: [],
        wearableImport: [],
        assistantAsk: [],
      };
    },
  };
});

function useSimTick() {
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const unsub = sim.subscribe(() => setTick(t => t + 1));
    return () => {
      unsub();
    };
  }, []);
}

function makeQueryResult(key: string, getData: () => any) {
  useSimTick();
  const isLoading = sim.getLoading(key);
  const isError = sim.getError(key);
  return {
    data: isLoading || isError ? undefined : getData(),
    isLoading,
    isError,
    isFetched: !isLoading,
    error: isError ? new Error(`${key} error`) : null,
    refetch: vi.fn(async () => ({ data: getData() })),
  };
}

function makeMutation<TInput = any, TOutput = any>(
  handler: (input: TInput) => Promise<TOutput> | TOutput
) {
  const [isPending, setIsPending] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [error, setError] = React.useState<any>(null);

  const mutateAsync = async (input: TInput) => {
    setIsPending(true);
    setError(null);
    try {
      const result = await handler(input);
      setIsSuccess(true);
      sim.notify();
      return result;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setIsPending(false);
    }
  };

  const mutate = (
    input: TInput,
    callbacks?: {
      onSuccess?: (res: TOutput) => void;
      onError?: (err: any) => void;
    }
  ) => {
    void mutateAsync(input)
      .then(res => callbacks?.onSuccess?.(res))
      .catch(err => callbacks?.onError?.(err));
  };

  return { mutate, mutateAsync, isPending, isSuccess, error };
}

function buildTodayPlan() {
  const p = sim.getProfile();
  if (!p || !p.onboardingCompleted) {
    return {
      status: "profile_needed" as const,
      missingFields: ["primaryGoal", "fitnessLevel"],
    };
  }
  const highFatigue = (p.fatigueLevel ?? 2) >= 4 || (p.sleepQuality ?? 3) <= 2;
  const ex = {
    id: 1,
    slug: "bodyweight-squat",
    name: highFatigue ? "Recovery Tempo Squat" : "Bodyweight Squat",
    primaryMuscle: "legs",
    secondaryMuscles: ["glutes"],
    movementPattern: "squat",
    mode: "reps" as const,
    sets: highFatigue ? 2 : 3,
    reps: "10-12",
    targetSeconds: null,
    restSeconds: highFatigue ? 90 : 60,
    position: 1,
    difficulty: "beginner" as const,
    equipment: "bodyweight",
    instructions: "Keep knees aligned over midfoot.",
    tutorialSteps: ["Brace trunk", "Lower smoothly"],
    tutorialMedia: null,
  };
  return {
    status: "ready" as const,
    workoutDate: new Date().toISOString().slice(0, 10),
    title: highFatigue ? "Recovery Scaled Strength" : "Lower + Core Strength",
    goal: p.primaryGoal ?? "strength",
    goalFit: "94%",
    summary: "Adapted dynamically from profile readiness and gear.",
    durationMinutes: highFatigue ? 30 : (p.workoutDurationMinutes ?? 45),
    exerciseCount: 1,
    reasons: highFatigue
      ? ["GOAL_ALIGNMENT", "RECOVERY_ADJUSTMENT"]
      : ["GOAL_ALIGNMENT", "PROGRESSIVE_OVERLOAD"],
    reasonCodes: highFatigue
      ? ["GOAL_ALIGNMENT", "RECOVERY_ADJUSTMENT"]
      : ["GOAL_ALIGNMENT", "PROGRESSIVE_OVERLOAD"],
    explanation: "Planned from saved user profile.",
    exercises: [ex],
  };
}

vi.mock("@/lib/trpc", () => {
  const utils = {
    auth: {
      me: {
        invalidate: vi.fn(async () => sim.notify()),
        setData: vi.fn((_k: any, val: any) => sim.setAuthUser(val)),
      },
    },
    profile: { get: { invalidate: vi.fn(async () => sim.notify()) } },
    recommendation: { today: { invalidate: vi.fn(async () => sim.notify()) } },
    workout: { today: { invalidate: vi.fn(async () => sim.notify()) } },
    progress: { summary: { invalidate: vi.fn(async () => sim.notify()) } },
    history: { list: { invalidate: vi.fn(async () => sim.notify()) } },
    analytics: { exerciseMix: { invalidate: vi.fn(async () => sim.notify()) } },
    notifications: {
      activity: { invalidate: vi.fn(async () => sim.notify()) },
    },
  };

  return {
    trpc: {
      useUtils: () => utils,
      auth: {
        me: {
          useQuery: () => makeQueryResult("auth.me", () => sim.getAuthUser()),
        },
        logout: {
          useMutation: () =>
            makeMutation(async () => {
              sim.setAuthUser(null);
              return { success: true };
            }),
        },
        changePassword: {
          useMutation: () => makeMutation(async () => ({ success: true })),
        },
        email: {
          signIn: {
            useMutation: () => makeMutation(async () => ({ success: true })),
          },
          signUp: {
            useMutation: () => makeMutation(async () => ({ success: true })),
          },
          verify: {
            useMutation: () => makeMutation(async () => ({ verified: true })),
          },
          requestPasswordReset: {
            useMutation: () => makeMutation(async () => ({ sent: true })),
          },
          resetPassword: {
            useMutation: () => makeMutation(async () => ({ reset: true })),
          },
        },
        phone: {
          requestOtp: {
            useMutation: () => makeMutation(async () => ({ sent: true })),
          },
          verifyOtp: {
            useMutation: () => makeMutation(async () => ({ success: true })),
          },
        },
      },
      profile: {
        get: {
          useQuery: () =>
            makeQueryResult("profile.get", () => sim.getProfile()),
        },
        save: {
          useMutation: (opts?: any) =>
            makeMutation(async (input: any) => {
              sim.calls.profileSave.push(input);
              const prev = sim.getProfile() ?? {
                id: 1,
                userId: 1,
                reminderEnabled: 0,
              };
              const next = {
                ...prev,
                ...input,
                onboardingCompleted: input.onboardingCompleted ? 1 : 0,
              };
              sim.setProfile(next);
              await opts?.onSuccess?.(next);
              return next;
            }),
        },
        updateIdentity: {
          useMutation: () =>
            makeMutation(async (input: { name: string }) => {
              const curr = sim.getAuthUser();
              const updated = { ...curr, name: input.name };
              sim.setAuthUser(updated);
              return updated;
            }),
        },
        uploadAvatar: {
          useMutation: () =>
            makeMutation(async () => ({ url: "/avatar.webp" })),
        },
      },
      recommendation: {
        today: {
          useQuery: () =>
            makeQueryResult("recommendation.today", () => buildTodayPlan()),
        },
      },
      workout: {
        today: {
          useQuery: () =>
            makeQueryResult("workout.today", () => buildTodayPlan()),
        },
        start: {
          useMutation: () =>
            makeMutation(async () => {
              const plan = buildTodayPlan();
              if (plan.status !== "ready") {
                return { status: "profile_needed" as const };
              }
              const workout = {
                id: 701,
                workoutDate: plan.workoutDate,
                title: plan.title,
                goal: plan.goal,
                durationMinutes: plan.durationMinutes,
                status: "in_progress" as const,
                energy: null,
                difficulty: null,
                notes: null,
                completedAt: null,
                exercises: plan.exercises.map((ex, idx) => ({
                  id: 800 + idx,
                  slug: ex.slug,
                  name: ex.name,
                  sets: ex.sets,
                })),
              };
              sim.setWorkouts([workout, ...sim.getWorkouts()]);
              return { status: "started" as const, workout };
            }),
        },
        logSet: {
          useMutation: () =>
            makeMutation(async (input: any) => {
              sim.calls.logSet.push(input);
              const list = sim.getSetsMap().get(input.workoutId) ?? [];
              sim.getSetsMap().set(input.workoutId, [...list, input]);
              return { ok: true };
            }),
        },
        complete: {
          useMutation: () =>
            makeMutation(async (input: any) => {
              sim.calls.complete.push(input);
              const next = sim.getWorkouts().map(w =>
                w.id === input.workoutId
                  ? {
                      ...w,
                      status: "completed" as const,
                      energy: input.energy ?? 4,
                      difficulty: input.difficulty ?? 3,
                      notes: input.notes ?? null,
                      completedAt: new Date(),
                    }
                  : w
              );
              sim.setWorkouts(next);
              return next.find(w => w.id === input.workoutId);
            }),
        },
      },
      history: {
        list: {
          useQuery: () =>
            makeQueryResult("history.list", () =>
              sim.getWorkouts().map(w => ({
                ...w,
                setCount: (sim.getSetsMap().get(w.id) ?? []).length,
              }))
            ),
        },
      },
      progress: {
        summary: {
          useQuery: () =>
            makeQueryResult("progress.summary", () => {
              const all = sim.getWorkouts();
              const completed = all.filter(w => w.status === "completed");
              return {
                totalSessions: all.length,
                completedSessions: completed.length,
                completionRate: all.length
                  ? Math.round((completed.length / all.length) * 100)
                  : 0,
                totalMinutes: completed.reduce(
                  (s, w) => s + Number(w.durationMinutes || 0),
                  0
                ),
                currentStreak: completed.length > 0 ? 1 : 0,
                averageEnergy: completed[0]?.energy ?? null,
                averageDifficulty: completed[0]?.difficulty ?? null,
                trend: Array.from({ length: 7 }, (_, i) => ({
                  date: `2026-12-${String(22 + i).padStart(2, "0")}`,
                  completed: i === 6 && completed.length > 0 ? 1 : 0,
                  minutes: i === 6 && completed.length > 0 ? 45 : 0,
                })),
              };
            }),
        },
      },
      analytics: {
        exerciseMix: {
          useQuery: () =>
            makeQueryResult("analytics.exerciseMix", () => {
              const sets = sim.getSetsMap().get(701) ?? [];
              return sets.length
                ? [{ name: "Bodyweight Squat", sets: sets.length }]
                : [];
            }),
        },
      },
      exercises: {
        catalog: {
          useQuery: () =>
            makeQueryResult("exercises.catalog", () => [
              {
                id: 1,
                slug: "bodyweight-squat",
                name: "Bodyweight Squat",
                primaryMuscle: "legs",
                movementPattern: "squat",
                difficulty: "beginner",
                equipment: "bodyweight",
                defaultSets: 3,
                defaultReps: "12-15",
                restSeconds: 60,
                instructions: "Lower smoothly with knees tracking over toes.",
              },
            ]),
        },
      },
      notifications: {
        activity: {
          useQuery: () =>
            makeQueryResult("notifications.activity", () => ({
              events: sim.getWorkouts().map(w => ({
                id: String(w.id),
                label: w.title,
                date: w.workoutDate,
                status: w.status,
              })),
            })),
        },
      },
      reminders: {
        preferences: {
          useMutation: (opts?: any) =>
            makeMutation(async (input: any) => {
              sim.calls.reminderPrefs.push(input);
              const curr = sim.getProfile() ?? { id: 1, userId: 1 };
              sim.setProfile({
                ...curr,
                reminderEnabled: input.enabled ? 1 : 0,
                preferredWorkoutTime: input.preferredWorkoutTime,
              });
              await opts?.onSuccess?.();
              return { profile: sim.getProfile() };
            }),
        },
      },
      wearables: {
        importRecovery: {
          useMutation: (opts?: any) =>
            makeMutation(async (input: any) => {
              sim.calls.wearableImport.push(input);
              const curr = sim.getProfile() ?? { id: 1, userId: 1 };
              const next = {
                ...curr,
                sleepQuality: 2,
                fatigueLevel: 4,
                recoveryFeeling: "sore",
              };
              sim.setProfile(next);
              const res = {
                provider: input.provider,
                sleepQuality: 2,
                fatigueLevel: 4,
                recoveryFeeling: "sore",
                profile: next,
              };
              await opts?.onSuccess?.(res);
              return res;
            }),
        },
      },
      assistant: {
        history: {
          useQuery: () =>
            makeQueryResult("assistant.history", () => sim.getCoachMessages()),
        },
        ask: {
          useMutation: (opts?: any) =>
            makeMutation(async (input: any) => {
              sim.calls.assistantAsk.push(input);
              const answer = `Grounded reply: ${input.question}`;
              sim.setCoachMessages([
                ...sim.getCoachMessages(),
                { role: "user", content: input.question },
                { role: "assistant", content: answer },
              ]);
              await opts?.onSuccess?.(answer);
              return answer;
            }),
        },
        clear: {
          useMutation: () =>
            makeMutation(async () => {
              sim.setCoachMessages([]);
              return { success: true };
            }),
        },
      },
    },
  };
});

vi.mock("streamdown", () => ({
  Streamdown: ({ children }: { children: string }) => <div>{children}</div>,
}));

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-container">{children}</div>
  ),
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-barchart">{children}</div>
  ),
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Bar: () => null,
}));

import App from "@/App";

let currentWidth = 1280;
let currentOnline = true;
let container: HTMLDivElement;
let root: Root;
const mqlListeners = new Set<(event: MediaQueryListEvent) => void>();

function setViewportWidth(width: number) {
  currentWidth = width;
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
  const event = {
    matches: width < 768,
    media: "(max-width: 767px)",
  } as MediaQueryListEvent;
  mqlListeners.forEach(fn => fn(event));
}

function setOnlineStatus(online: boolean) {
  currentOnline = online;
  window.dispatchEvent(new Event(online ? "online" : "offline"));
}

function navigateTo(path: string) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

async function flushUi() {
  for (let attempt = 0; attempt < 25; attempt++) {
    await act(async () => {
      await Promise.resolve();
      await new Promise(resolve => setTimeout(resolve, 25));
    });
    if (!container?.textContent?.includes("Loading...")) break;
  }
}

describe("Heuristic Workout App full-route integration suite (Desktop & Mobile)", () => {
  beforeEach(() => {
    sim.reset();
    window.localStorage.clear();
    window.sessionStorage.clear();
    currentWidth = 1280;
    currentOnline = true;

    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1280,
    });
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      get: () => currentOnline,
    });
    mqlListeners.clear();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn((query: string) => {
        const isMobileQuery = query.includes("max-width");
        return {
          matches: isMobileQuery ? currentWidth < 768 : false,
          media: query,
          onchange: null,
          addListener: vi.fn((cb: any) => {
            if (isMobileQuery) mqlListeners.add(cb);
          }),
          removeListener: vi.fn((cb: any) => mqlListeners.delete(cb)),
          addEventListener: vi.fn((_ev: string, cb: any) => {
            if (isMobileQuery) mqlListeners.add(cb);
          }),
          removeEventListener: vi.fn((_ev: string, cb: any) =>
            mqlListeners.delete(cb)
          ),
          dispatchEvent: vi.fn(),
        };
      }),
    });

    (globalThis as any).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollTo = vi.fn();

    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        databaseConfigured: true,
        databaseReachable: true,
      }),
    } as Response);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    navigateTo("/");
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("renders dashboard immediately on first visit with dismissible sign-in popup, lets guests jump straight to exercises, and never blocks direct /exercises visits", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    for (const width of [1280, 375]) {
      await act(async () => {
        root.unmount();
      });
      window.sessionStorage.clear();
      root = createRoot(container);
      await act(async () => {
        navigateTo("/");
        setViewportWidth(width);
        root.render(<App />);
      });
      await flushUi();

      // Dashboard is visible right away (sign-in is NOT a blocking 1st page)
      expect(container.textContent).toMatch(/Build your adaptive baseline|Workout plan/i);

      // Welcome sign-in popup stays compact without top video, Phone + OTP tab, or bottom browse pill
      const bodyView = within(document.body);
      expect(
        bodyView.getByRole("button", { name: /Continue with Google/i })
      ).toBeTruthy();
      expect(
        bodyView.queryByRole("button", { name: /Continue with Apple/i })
      ).toBeNull();
      expect(bodyView.queryByText(/Phone \+ OTP/i)).toBeNull();
      expect(
        bodyView.queryByRole("button", {
          name: /Continue without account · Browse exercises/i,
        })
      ).toBeNull();
      expect(
        bodyView.queryByLabelText(/KINETIQ training showcase video/i)
      ).toBeNull();

      const emailSubmit = bodyView.getByRole("button", {
        name: /Sign in with email/i,
      });
      await act(async () => {
        fireEvent.submit(emailSubmit.closest("form")!);
      });
      await flushUi();
      expect(
        bodyView.getAllByText(/Enter a valid email address\./i).length
      ).toBeGreaterThan(0);

      // Dismiss popup via Stay on this page as guest -> keeps dashboard visible
      await act(async () => {
        fireEvent.click(
          bodyView.getByRole("button", { name: /Stay on this page as guest/i })
        );
      });
      await flushUi();
      expect(container.textContent).toMatch(/Workout plan/i);
      expect(window.location.pathname).toBe("/");
    }

    // Fresh visitor opening /exercises directly does NOT get intercepted by auth popup
    await act(async () => {
      root.unmount();
    });
    window.sessionStorage.clear();
    root = createRoot(container);
    await act(async () => {
      navigateTo("/exercises");
      root.render(<App />);
    });
    await flushUi();
    expect(container.textContent).toMatch(/Movement catalog/i);
    expect(
      within(document.body).queryByRole("button", {
        name: /Sign in with email/i,
      })
    ).toBeNull();

    // Header Sign in button opens auth modal anytime over /exercises (no Demo data banner)
    expect(container.textContent).not.toMatch(/Demo data/i);
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /Sign in/i })
      );
    });
    await flushUi();
    expect(
      within(document.body).getByRole("button", { name: /Sign in with email/i })
    ).toBeTruthy();

    // /signin route renders clean 2-column showcase video without removed clutter
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      navigateTo("/signin");
      root.render(<App />);
    });
    await flushUi();
    const video = container.querySelector("video");
    expect(video?.getAttribute("src")).toBe("/videos/kinetiq-showcase.mp4");
    expect(video?.getAttribute("poster")).toBe("/images/showcase-poster.jpg");
    expect(container.textContent).not.toContain(
      "Explore interactive UI preview"
    );
    expect(container.textContent).not.toContain("PostgreSQL · Drizzle");
    expect(container.textContent).not.toContain("Upper Push Day");
    expect(container.textContent).not.toContain("Adaptive Fitness");
    expect(container.textContent).toContain("New to KINETIQ?");

    expect(consoleError).not.toHaveBeenCalled();
  });

  it("traverses every route in interactive UI preview cleanly across desktop sidebar and mobile dock without console errors", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    window.sessionStorage.setItem("heuristic-welcome-auth-dismissed-v1", "1");
    await act(async () => {
      root.render(<App />);
    });
    await flushUi();

    const routes: Array<[string, RegExp]> = [
      ["/", /Build your adaptive baseline|Workout plan/i],
      ["/workout", /Today’s session/i],
      ["/recommendations", /Complete your profile to unlock recommendations/i],
      ["/assistant", /Session Coach/i],
      ["/progress", /Sign in to view your real workout progress/i],
      ["/history", /Sign in to view your completed workouts/i],
      ["/exercises", /Movement catalog/i],
      ["/consistency", /Complete onboarding and a workout/i],
      ["/notifications", /Workout reminders/i],
      ["/profile", /Athlete account/i],
      ["/settings", /Wearable & health readiness sync/i],
      ["/onboarding", /Build your training profile/i],
      ["/reserved-feature", /Page not found/i],
      ["/404", /Page not found/i],
      ["/unknown/nested/route", /Page not found/i],
    ];

    for (const width of [1280, 375]) {
      await act(async () => {
        setViewportWidth(width);
      });
      for (const [route, expectedHeading] of routes) {
        await act(async () => {
          navigateTo(route);
        });
        await flushUi();
        expect(container.textContent).toMatch(expectedHeading);
      }
      if (width === 375) {
        expect(
          within(container).getByRole("navigation", {
            name: /Primary mobile navigation/i,
          })
        ).toBeTruthy();
      }
    }

    expect(consoleError).not.toHaveBeenCalled();
  });

  it("verifies authenticated readiness persistence, workout execution, offline set queue & reconnect flush, history/progress updates, and settings/notifications error & validation states", async () => {
    sim.setAuthUser({
      id: 1,
      openId: "user_alpha",
      name: "Alex Runner",
      email: "alex@example.com",
      loginMethod: "email",
    });
    sim.setProfile({
      id: 1,
      userId: 1,
      onboardingStep: 8,
      onboardingCompleted: 1,
      fitnessLevel: "intermediate",
      primaryGoal: "strength",
      workoutDaysPerWeek: 4,
      workoutDurationMinutes: 45,
      environment: "home",
      equipment: JSON.stringify(["bodyweight", "dumbbells"]),
      sleepQuality: 4,
      fatigueLevel: 2,
      recoveryFeeling: "steady",
      reminderEnabled: 0,
      preferredWorkoutTime: "07:00",
      quotePreference: "balanced",
    });

    // 1. Verify loading & error banner on Home "/"
    await act(async () => {
      sim.setErrors({ "recommendation.today": true });
      root.render(<App />);
    });
    await flushUi();
    expect(
      within(container).getByText(
        /Some live training data could not be loaded/i
      )
    ).toBeTruthy();

    await act(async () => {
      sim.setErrors({});
    });
    await flushUi();
    expect(within(container).getByText(/Lower \+ Core Strength/i)).toBeTruthy();

    // 2. Toggle Fatigue 4 & Resistance bands -> persists via profile.save & survives remount
    await act(async () => {
      const fourButtons = within(container).getAllByRole("button", {
        name: /^4$/i,
      });
      fireEvent.click(fourButtons[1]);
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /Resistance bands/i })
      );
    });
    await flushUi();
    expect(sim.calls.profileSave.length).toBeGreaterThanOrEqual(2);
    expect(sim.getProfile().fatigueLevel).toBe(4);
    expect(
      within(container).getByText(/Recovery Scaled Strength/i)
    ).toBeTruthy();

    // Simulate browser page refresh (unmount & remount)
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });
    await flushUi();
    expect(
      within(container).getByText(/Recovery Scaled Strength/i)
    ).toBeTruthy();

    // 3. Visit /workout, test error card, start session, offline enqueue + reconnect sync, complete workout
    await act(async () => {
      sim.setErrors({ "workout.today": true });
      navigateTo("/workout");
    });
    await flushUi();
    expect(
      within(container).getByText(/Could not load today’s workout/i)
    ).toBeTruthy();

    await act(async () => {
      sim.setErrors({});
    });
    await flushUi();

    await act(async () => {
      fireEvent.click(
        within(container).getAllByRole("button", { name: /Start session/i })[0]
      );
    });
    await flushUi();

    // Go offline before logging set 1 -> verifies offline queue banner
    await act(async () => {
      setOnlineStatus(false);
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /^Log set 1$/i })
      );
    });
    await flushUi();
    expect(within(container).getByText(/Offline · 1 queued/i)).toBeTruthy();

    // Reconnect -> DashboardLayout effect flushes queued set to trpc.workout.logSet
    await act(async () => {
      setOnlineStatus(true);
    });
    await flushUi();
    expect(sim.calls.logSet).toHaveLength(1);
    expect(container.textContent).not.toContain("Offline · 1 queued");

    // Log remaining set online & complete workout
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /^Log set 2$/i })
      );
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /Complete workout/i })
      );
    });
    await flushUi();
    expect(
      within(container).getByText(/Session completed and saved/i)
    ).toBeTruthy();

    // 4. Verify completed session appears in /history and /progress
    await act(async () => {
      navigateTo("/history");
    });
    await flushUi();
    expect(
      within(container).getByText(/Recovery Scaled Strength/i)
    ).toBeTruthy();
    expect(within(container).getAllByText(/completed/i).length).toBeGreaterThan(
      0
    );

    await act(async () => {
      navigateTo("/progress");
    });
    await flushUi();
    expect(within(container).getByText(/100% completion/i)).toBeTruthy();

    // 5. Verify /assistant chat & reply rendering
    await act(async () => {
      navigateTo("/assistant?q=Why%20was%20this%20workout%20selected%3F");
    });
    await flushUi();
    expect(sim.calls.assistantAsk.length).toBeGreaterThanOrEqual(1);
    expect(within(container).getByText(/Grounded reply:/i)).toBeTruthy();

    // 5. Verify /exercises empty filter & error state
    await act(async () => {
      navigateTo("/exercises");
    });
    await flushUi();
    await act(async () => {
      fireEvent.change(
        within(container).getByPlaceholderText(
          /Search name, muscle, equipment/i
        ),
        { target: { value: "nonexistent-movement" } }
      );
    });
    await flushUi();
    expect(
      within(container).getByText(/No verified movements match this filter\./i)
    ).toBeTruthy();

    // 6. Verify /notifications reminder toggle + /settings wearable sync
    await act(async () => {
      navigateTo("/notifications");
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /Turn on/i })
      );
    });
    await flushUi();
    expect(sim.calls.reminderPrefs).toHaveLength(1);
    expect(
      within(container).getByRole("button", { name: /Turn off/i })
    ).toBeTruthy();

    await act(async () => {
      navigateTo("/settings");
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", {
          name: /Calibrate training from health metrics/i,
        })
      );
    });
    await flushUi();
    expect(sim.calls.wearableImport).toHaveLength(1);

    // 7. Verify /onboarding validation error on goal step
    await act(async () => {
      sim.setProfile({
        ...sim.getProfile(),
        onboardingStep: 1,
        onboardingCompleted: 0,
        primaryGoal: null,
      });
      navigateTo("/onboarding");
    });
    await flushUi();
    await act(async () => {
      fireEvent.click(
        within(container).getByRole("button", { name: /Continue/i })
      );
    });
    await flushUi();
    expect(
      within(container).getByText(
        /Select a primary training goal before continuing\./i
      )
    ).toBeTruthy();
  });
});
