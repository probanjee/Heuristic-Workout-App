import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  getUserProfile: vi.fn(),
  getCoachMessages: vi.fn(async () => []),
  appendCoachMessage: vi.fn(async () => undefined),
  clearCoachMessages: vi.fn(async () => undefined),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return { ...actual, ...dbMocks };
});

import { appRouter } from "./routers";

function context(): TrpcContext {
  return {
    user: {
      id: 42,
      openId: "test-user",
      name: "Athlete",
      email: "athlete@example.com",
      loginMethod: "email",
      passwordHash: null,
      emailVerifiedAt: null,
      phoneNumber: null,
      phoneVerifiedAt: null,
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("assistant.ask procedure", () => {
  it("returns deterministic exercise guidance when LLM API key is absent", async () => {
    dbMocks.getUserProfile.mockResolvedValueOnce({
      primaryGoal: "strength",
      workoutDurationMinutes: 30,
      fitnessLevel: "beginner",
      equipment: "bodyweight",
      fatigueLevel: 2,
      sleepQuality: 4,
    });

    const caller = appRouter.createCaller(context());
    const answer = await caller.assistant.ask({
      question: "How should I set up for this exercise?",
      history: [{ role: "user", content: "Explain today's workout." }],
      focusExerciseSlug: "bodyweight-squat",
    });

    expect(answer).toContain("Bodyweight Squat");
    expect(answer).toContain("Key form cues");
    expect(answer).toContain("BUILT_IN_FORGE_API_KEY");
  });

  it("prompts onboarding when profile is incomplete", async () => {
    dbMocks.getUserProfile.mockResolvedValueOnce(null);

    const caller = appRouter.createCaller(context());
    const answer = await caller.assistant.ask({
      question: "Why was this workout selected?",
    });

    expect(answer).toContain("Onboarding");
  });
});
