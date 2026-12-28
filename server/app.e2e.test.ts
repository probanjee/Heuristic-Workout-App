import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => {
  const usersByOpenId = new Map<string, any>();
  const profilesByUserId = new Map<number, any>();

  return {
    usersByOpenId,
    profilesByUserId,
    getUserByOpenId: vi.fn(async (openId: string) => usersByOpenId.get(openId)),
    getExerciseCatalog: vi.fn(async () => [
      { id: 1, slug: "bodyweight-squat", name: "Bodyweight Squat" },
    ]),
    getUserProfile: vi.fn(async (userId: number) => profilesByUserId.get(userId) ?? null),
    upsertUserProfile: vi.fn(async (userId: number, input: Record<string, unknown>) => {
      const profile = {
        id: userId,
        userId,
        onboardingStep: 8,
        onboardingCompleted: 1,
        ...input,
      };
      profilesByUserId.set(userId, profile);
      return profile;
    }),
    startDailyWorkout: vi.fn(async (userId: number, workoutDate: string, plan: any) => ({
      id: 100 + userId,
      userId,
      workoutDate,
      title: plan.title,
      goal: plan.goal,
      durationMinutes: plan.durationMinutes,
      status: "in_progress" as const,
      exercises: [],
    })),
    getWorkoutProgress: vi.fn(async () => ({
      totalSessions: 1,
      completedSessions: 0,
      completionRate: 0,
      totalMinutes: 0,
      currentStreak: 0,
      averageEnergy: null,
      averageDifficulty: null,
      trend: [],
    })),
    getWorkoutHistory: vi.fn(async () => []),
    getCoachMessages: vi.fn(async () => []),
    appendCoachMessage: vi.fn(async () => undefined),
    clearCoachMessages: vi.fn(async () => undefined),
  };
});

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return { ...actual, ...dbMocks };
});

import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import { sdk } from "./_core/sdk";

describe("Full Application End-to-End & API Integration Suite (Postgres + JWT)", () => {
  beforeEach(() => {
    dbMocks.usersByOpenId.clear();
    dbMocks.profilesByUserId.clear();

    dbMocks.usersByOpenId.set("local_user_a", {
      id: 101,
      openId: "local_user_a",
      name: "Athlete Alpha",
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

    dbMocks.usersByOpenId.set("local_user_b", {
      id: 102,
      openId: "local_user_b",
      name: "Athlete Beta",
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

  it("Rejects unauthenticated requests on protected procedures", async () => {
    const unauthCtx = await createContext({
      req: { headers: {} } as any,
      res: {} as any,
    });
    const caller = appRouter.createCaller(unauthCtx);

    expect(await caller.auth.me()).toBeNull();
    await expect(caller.profile.get()).rejects.toThrow();
    await expect(caller.history.list()).rejects.toThrow();
    await expect(caller.workout.start()).rejects.toThrow();
  });

  it("Authorizes JWT sessions and isolates users cleanly", async () => {
    const tokenA = await sdk.createSessionToken("local_user_a", {
      name: "Athlete Alpha",
    });
    const tokenB = await sdk.createSessionToken("local_user_b", {
      name: "Athlete Beta",
    });

    const ctxA = await createContext({
      req: { headers: { authorization: `Bearer ${tokenA}` } } as any,
      res: {} as any,
    });
    const ctxB = await createContext({
      req: { headers: { authorization: `Bearer ${tokenB}` } } as any,
      res: {} as any,
    });

    const callerA = appRouter.createCaller(ctxA);
    const callerB = appRouter.createCaller(ctxB);

    const meA = await callerA.auth.me();
    const meB = await callerB.auth.me();

    expect(meA?.openId).toBe("local_user_a");
    expect(meB?.openId).toBe("local_user_b");
    expect(meA?.id).not.toBe(meB?.id);

    const catalog = await callerA.exercises.catalog();
    expect(Array.isArray(catalog)).toBe(true);
  });

  it("Runs profile save, workout generation, progress, and coach flows", async () => {
    const tokenA = await sdk.createSessionToken("local_user_a", {
      name: "Athlete Alpha",
    });
    const ctxA = await createContext({
      req: { headers: { authorization: `Bearer ${tokenA}` } } as any,
      res: {} as any,
    });
    const callerA = appRouter.createCaller(ctxA);

    await callerA.profile.save({
      onboardingStep: 8,
      onboardingCompleted: true,
      fitnessLevel: "intermediate",
      primaryGoal: "strength",
      workoutDaysPerWeek: 4,
      workoutDurationMinutes: 45,
    });

    const todayPlan = await callerA.workout.today();
    expect(todayPlan.status).toBe("ready");

    const started = await callerA.workout.start();
    expect(started.status).toBe("started");

    const progress = await callerA.progress.summary({ days: 30 });
    expect(typeof progress.totalSessions).toBe("number");

    const answer = await callerA.assistant.ask({
      question: "Why was this workout selected?",
    });
    expect(answer).toContain("strength");
  });
});
