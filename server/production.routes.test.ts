import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  const users = new Map<string, any>();
  const profiles = new Map<number, any>();
  const workouts = new Map<number, any>();
  const setsByWorkout = new Map<number, any[]>();
  const coachByUser = new Map<number, any[]>();
  let nextWorkoutId = 500;
  let nextExerciseRowId = 900;
  let nextSetId = 1500;

  return {
    users,
    profiles,
    workouts,
    setsByWorkout,
    coachByUser,
    reset() {
      users.clear();
      profiles.clear();
      workouts.clear();
      setsByWorkout.clear();
      coachByUser.clear();
      nextWorkoutId = 500;
      nextExerciseRowId = 900;
      nextSetId = 1500;
    },
    getUserByOpenId: vi.fn(async (openId: string) => users.get(openId)),
    getExerciseCatalog: vi.fn(async () => [
      {
        id: 1,
        slug: "bodyweight-squat",
        name: "Bodyweight Squat",
        primaryMuscle: "legs",
        secondaryMuscles: ["glutes"],
        movementPattern: "squat",
        difficulty: "beginner",
        equipment: "bodyweight",
        defaultSets: 3,
        defaultReps: "12-15",
        restSeconds: 60,
        instructions: "Control depth.",
      },
    ]),
    getUserProfile: vi.fn(
      async (userId: number) => profiles.get(userId) ?? null
    ),
    upsertUserProfile: vi.fn(
      async (userId: number, input: Record<string, unknown>) => {
        const current = profiles.get(userId) ?? {
          id: userId,
          userId,
          onboardingStep: 0,
          onboardingCompleted: 0,
          reminderEnabled: 0,
          preferredWorkoutTime: null,
        };
        const updated = {
          ...current,
          ...input,
          updatedAt: new Date(),
        };
        profiles.set(userId, updated);
        return updated;
      }
    ),
    updateUserIdentity: vi.fn(async (userId: number, name: string) => {
      for (const user of users.values()) {
        if (user.id === userId) {
          user.name = name;
          return user;
        }
      }
      return null;
    }),
    startDailyWorkout: vi.fn(
      async (userId: number, workoutDate: string, plan: any) => {
        const id = ++nextWorkoutId;
        const exercises = (plan.exercises ?? []).map(
          (ex: any, idx: number) => ({
            id: ++nextExerciseRowId,
            workoutId: id,
            slug: ex.slug,
            name: ex.name,
            sets: ex.sets,
            reps: ex.reps ?? "10",
            position: idx + 1,
          })
        );
        const record = {
          id,
          userId,
          workoutDate,
          title: plan.title,
          goal: plan.goal,
          durationMinutes: plan.durationMinutes,
          reasonCodes: plan.reasonCodes ?? [],
          status: "in_progress" as const,
          energy: null,
          difficulty: null,
          notes: null,
          completedAt: null,
          exercises,
        };
        workouts.set(id, record);
        setsByWorkout.set(id, []);
        return record;
      }
    ),
    logWorkoutSet: vi.fn(async (userId: number, input: any) => {
      const workout = workouts.get(input.workoutId);
      if (!workout || workout.userId !== userId) {
        throw new Error("Workout session not found for user");
      }
      const row = {
        id: ++nextSetId,
        userId,
        ...input,
        createdAt: new Date(),
      };
      const existing = setsByWorkout.get(input.workoutId) ?? [];
      setsByWorkout.set(input.workoutId, [...existing, row]);
      return row;
    }),
    completeDailyWorkout: vi.fn(
      async (userId: number, workoutId: number, feedback: any) => {
        const workout = workouts.get(workoutId);
        if (!workout || workout.userId !== userId) {
          throw new Error("Workout session not found");
        }
        const completed = {
          ...workout,
          status: "completed" as const,
          energy: feedback.energy ?? null,
          difficulty: feedback.difficulty ?? null,
          notes: feedback.notes ?? null,
          completedAt: new Date(),
        };
        workouts.set(workoutId, completed);
        return completed;
      }
    ),
    getWorkoutHistory: vi.fn(async (userId: number) => {
      return Array.from(workouts.values())
        .filter(w => w.userId === userId)
        .map(w => ({
          id: w.id,
          workoutDate: w.workoutDate,
          title: w.title,
          goal: w.goal,
          durationMinutes: w.durationMinutes,
          status: w.status,
          energy: w.energy,
          difficulty: w.difficulty,
          notes: w.notes,
          completedAt: w.completedAt,
          setCount: (setsByWorkout.get(w.id) ?? []).length,
        }));
    }),
    getWorkoutProgress: vi.fn(async (userId: number) => {
      const userWorkouts = Array.from(workouts.values()).filter(
        w => w.userId === userId
      );
      const completed = userWorkouts.filter(w => w.status === "completed");
      const totalMinutes = completed.reduce(
        (sum, w) => sum + Number(w.durationMinutes || 0),
        0
      );
      return {
        totalSessions: userWorkouts.length,
        completedSessions: completed.length,
        completionRate: userWorkouts.length
          ? Math.round((completed.length / userWorkouts.length) * 100)
          : 0,
        totalMinutes,
        currentStreak: completed.length > 0 ? 1 : 0,
        averageEnergy: completed[0]?.energy ?? null,
        averageDifficulty: completed[0]?.difficulty ?? null,
        trend: [
          {
            date: new Date().toISOString().slice(0, 10),
            completed: completed.length,
            minutes: totalMinutes,
          },
        ],
      };
    }),
    getExerciseMix: vi.fn(async (userId: number) => {
      const userWorkouts = Array.from(workouts.values()).filter(
        w => w.userId === userId
      );
      const counts = new Map<string, number>();
      for (const workout of userWorkouts) {
        const logged = setsByWorkout.get(workout.id) ?? [];
        for (const row of logged) {
          const ex = workout.exercises.find(
            (item: any) => item.id === row.workoutExerciseId
          );
          const name = ex?.name ?? "Exercise";
          counts.set(name, (counts.get(name) ?? 0) + 1);
        }
      }
      return Array.from(counts.entries()).map(([name, sets]) => ({
        name,
        sets,
      }));
    }),
    getNotificationActivity: vi.fn(async (userId: number) => {
      const events = Array.from(workouts.values())
        .filter(w => w.userId === userId)
        .map(w => ({
          id: String(w.id),
          label: `${w.title} (${w.status})`,
          date: w.workoutDate,
          status: w.status,
        }));
      return { events };
    }),
    getCoachMessages: vi.fn(
      async (userId: number) => coachByUser.get(userId) ?? []
    ),
    appendCoachMessage: vi.fn(
      async (
        userId: number,
        role: "user" | "assistant",
        content: string,
        focusExerciseSlug?: string
      ) => {
        const list = coachByUser.get(userId) ?? [];
        list.push({
          id: list.length + 1,
          userId,
          role,
          content,
          focusExerciseSlug: focusExerciseSlug ?? null,
          createdAt: new Date(),
        });
        coachByUser.set(userId, list);
      }
    ),
    clearCoachMessages: vi.fn(async (userId: number) => {
      coachByUser.set(userId, []);
    }),
  };
});

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return { ...actual, ...state };
});

vi.mock("./_core/llm", () => ({
  hasConfiguredLlmProvider: () => false,
  invokeLLM: vi.fn(),
}));

import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import { sdk } from "./_core/sdk";

async function authedCaller(openId: string) {
  const token = await sdk.createSessionToken(openId, { name: openId });
  const clearedCookies: string[] = [];
  const ctx = await createContext({
    req: { headers: { authorization: `Bearer ${token}` } } as any,
    res: {
      clearCookie: (name: string) => clearedCookies.push(name),
    } as any,
  });
  return {
    caller: appRouter.createCaller(ctx),
    clearedCookies,
  };
}

describe("Production backend route & persistence suite", () => {
  beforeEach(() => {
    state.reset();
    state.users.set("user_alpha", {
      id: 1,
      openId: "user_alpha",
      name: "Alpha Athlete",
      email: "alpha@example.com",
      loginMethod: "email",
      passwordHash: null,
      emailVerifiedAt: new Date(),
      phoneNumber: null,
      phoneVerifiedAt: null,
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    });
    state.users.set("user_beta", {
      id: 2,
      openId: "user_beta",
      name: "Beta Athlete",
      email: "beta@example.com",
      loginMethod: "email",
      passwordHash: null,
      emailVerifiedAt: new Date(),
      phoneNumber: null,
      phoneVerifiedAt: null,
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    });
  });

  it("blocks unauthenticated callers on every protected endpoint", async () => {
    const unauthCtx = await createContext({
      req: { headers: {} } as any,
      res: {} as any,
    });
    const caller = appRouter.createCaller(unauthCtx);

    await expect(caller.profile.get()).rejects.toThrow();
    await expect(caller.recommendation.today()).rejects.toThrow();
    await expect(caller.workout.today()).rejects.toThrow();
    await expect(caller.workout.start()).rejects.toThrow();
    await expect(
      caller.workout.logSet({
        workoutId: 1,
        workoutExerciseId: 1,
        setNumber: 1,
        targetReps: "10",
        actualReps: 10,
      })
    ).rejects.toThrow();
    await expect(caller.workout.complete({ workoutId: 1 })).rejects.toThrow();
    await expect(caller.history.list()).rejects.toThrow();
    await expect(caller.progress.summary()).rejects.toThrow();
    await expect(caller.analytics.exerciseMix()).rejects.toThrow();
    await expect(
      caller.reminders.preferences({
        enabled: true,
        preferredWorkoutTime: "07:00",
      })
    ).rejects.toThrow();
    await expect(caller.notifications.activity()).rejects.toThrow();
    await expect(caller.assistant.history()).rejects.toThrow();
    await expect(
      caller.wearables.importRecovery({
        provider: "apple_health",
        sleepHours: 7,
      })
    ).rejects.toThrow();
  });

  it("validates profile, onboarding, reminder, wearable, and workout schemas", async () => {
    const { caller } = await authedCaller("user_alpha");

    await expect(
      caller.profile.save({
        onboardingStep: 1,
        onboardingCompleted: false,
        age: 9,
      })
    ).rejects.toThrow();

    await expect(
      caller.profile.save({
        onboardingStep: 3,
        onboardingCompleted: false,
        workoutDaysPerWeek: 9,
      })
    ).rejects.toThrow();

    await expect(
      caller.reminders.preferences({
        enabled: true,
        preferredWorkoutTime: "25:99",
      })
    ).rejects.toThrow();

    await expect(
      caller.workout.logSet({
        workoutId: 0,
        workoutExerciseId: 1,
        setNumber: 1,
        targetReps: "10",
        actualReps: 10,
      })
    ).rejects.toThrow();

    await expect(
      caller.wearables.importRecovery({
        provider: "garmin",
        sleepHours: 36,
      })
    ).rejects.toThrow();

    await expect(caller.assistant.ask({ question: "a" })).rejects.toThrow();
  });

  it("drives end-to-end workout execution, readiness calibration, progress, history, reminders, and AI coach persistence", async () => {
    const { caller: alpha, clearedCookies } = await authedCaller("user_alpha");
    const { caller: beta } = await authedCaller("user_beta");

    // 1. Before onboarding is complete, recommendation reports incomplete
    const initialRec = await alpha.recommendation.today();
    expect(initialRec.status).toBe("incomplete");
    expect((await alpha.workout.today()).status).toBe("profile_needed");

    // 2. Onboarding completion saves profile & unlocks ready plan + recommendation
    await alpha.profile.save({
      onboardingStep: 8,
      onboardingCompleted: true,
      age: 30,
      fitnessLevel: "intermediate",
      primaryGoal: "build_muscle",
      workoutDaysPerWeek: 4,
      workoutDurationMinutes: 45,
      environment: "home",
      equipment: JSON.stringify(["bodyweight", "dumbbells", "pullup_bar"]),
      sleepQuality: 4,
      fatigueLevel: 2,
      recoveryFeeling: "steady",
    });

    const readyRec = await alpha.recommendation.today();
    expect(readyRec.status).toBe("ready");
    if (readyRec.status === "ready") {
      expect(readyRec.exerciseCount).toBeGreaterThan(0);
      expect(readyRec.reasons.length).toBeGreaterThan(0);
    }

    // 3. Wearable recovery import updates sleepQuality/fatigueLevel cleanly
    const wearableSync = await alpha.wearables.importRecovery({
      provider: "apple_health",
      sleepHours: 4.5,
      readinessScore: 22,
      hrvMs: 29,
      restingHrBpm: 68,
    });
    expect(wearableSync.recoveryFeeling).toBe("sore");
    expect(wearableSync.fatigueLevel).toBe(5);

    const savedProfile = await alpha.profile.get();
    expect(savedProfile?.fatigueLevel).toBe(5);
    expect(savedProfile?.recoveryFeeling).toBe("sore");

    // 4. Start workout -> log sets -> complete session -> visible in history/progress/mix/activity
    const started = await alpha.workout.start();
    expect(started.status).toBe("started");
    if (started.status !== "started") throw new Error("Expected started");
    const firstExercise = started.workout.exercises[0];
    expect(firstExercise).toBeTruthy();

    await alpha.workout.logSet({
      workoutId: started.workout.id,
      workoutExerciseId: firstExercise.id,
      setNumber: 1,
      targetReps: firstExercise.reps,
      actualReps: 12,
      loadKg: 14,
      perceivedExertion: 7,
    });

    const completed = await alpha.workout.complete({
      workoutId: started.workout.id,
      energy: 4,
      difficulty: 3,
      notes: "Felt steady even under recovery scaling.",
    });
    expect(completed?.status).toBe("completed");

    const history = await alpha.history.list({ days: 30 });
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      id: started.workout.id,
      status: "completed",
      setCount: 1,
      energy: 4,
      difficulty: 3,
      notes: "Felt steady even under recovery scaling.",
    });

    const progress = await alpha.progress.summary({ days: 30 });
    expect(progress.completedSessions).toBe(1);
    expect(progress.completionRate).toBe(100);
    expect(progress.totalMinutes).toBeGreaterThan(0);

    const mix = await alpha.analytics.exerciseMix({ days: 30 });
    expect(mix[0]?.sets).toBe(1);

    const activity = await alpha.notifications.activity();
    expect(activity.events).toHaveLength(1);

    // 5. Reminder preferences persist to profile
    const reminderRes = await alpha.reminders.preferences({
      enabled: true,
      preferredWorkoutTime: "06:45",
    });
    expect(reminderRes.profile.reminderEnabled).toBe(1);
    expect(reminderRes.profile.preferredWorkoutTime).toBe("06:45");

    // 6. Assistant question & persistent history + clear
    const reply = await alpha.assistant.ask({
      question: "Why was my plan adjusted today?",
    });
    expect(reply.length).toBeGreaterThan(20);
    const messagesBeforeClear = await alpha.assistant.history();
    expect(messagesBeforeClear).toHaveLength(2);
    expect(messagesBeforeClear.map(m => m.role)).toEqual(["user", "assistant"]);

    await alpha.assistant.clear();
    expect(await alpha.assistant.history()).toEqual([]);

    // 7. Strict per-user data isolation for Beta
    expect(await beta.profile.get()).toBeNull();
    expect(await beta.history.list()).toEqual([]);
    expect((await beta.progress.summary()).completedSessions).toBe(0);

    // 8. Logout clears session cookie
    await alpha.auth.logout();
    expect(clearedCookies.length).toBeGreaterThan(0);
  });
});
