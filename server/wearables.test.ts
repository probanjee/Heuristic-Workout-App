import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  getUserProfile: vi.fn(),
  upsertUserProfile: vi.fn(),
}));

vi.mock("./db", async () => {
  const actual = await vi.importActual<typeof import("./db")>("./db");
  return { ...actual, ...dbMocks };
});

import { appRouter } from "./routers";

function authContext(): TrpcContext {
  return {
    user: {
      id: 7,
      openId: "wearable-test-user",
      name: "Athlete",
      email: "athlete@example.com",
      loginMethod: "email",
      passwordHash: null,
      emailVerifiedAt: new Date(),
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

describe("wearables.importRecovery", () => {
  it("maps low readiness and short sleep into recovery-scaled profile settings", async () => {
    dbMocks.getUserProfile.mockResolvedValueOnce({
      onboardingStep: 8,
      onboardingCompleted: 1,
      sleepQuality: 4,
      fatigueLevel: 2,
    });
    dbMocks.upsertUserProfile.mockResolvedValueOnce({
      id: 1,
      userId: 7,
      sleepQuality: 2,
      fatigueLevel: 5,
      recoveryFeeling: "sore",
    });

    const caller = appRouter.createCaller(authContext());
    const result = await caller.wearables.importRecovery({
      provider: "apple_health",
      sleepHours: 4.1,
      readinessScore: 20,
      hrvMs: 28,
      restingHrBpm: 68,
    });

    expect(result.sleepQuality).toBe(2);
    expect(result.fatigueLevel).toBe(5);
    expect(result.recoveryFeeling).toBe("sore");
    expect(dbMocks.upsertUserProfile).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        sleepQuality: 2,
        fatigueLevel: 5,
        recoveryFeeling: "sore",
      })
    );
  });

  it("maps strong readiness and sleep into energized calibration", async () => {
    dbMocks.getUserProfile.mockResolvedValueOnce(null);
    dbMocks.upsertUserProfile.mockResolvedValueOnce({
      id: 1,
      userId: 7,
      sleepQuality: 5,
      fatigueLevel: 1,
      recoveryFeeling: "energized",
    });

    const caller = appRouter.createCaller(authContext());
    const result = await caller.wearables.importRecovery({
      provider: "garmin",
      sleepHours: 8.2,
      readinessScore: 90,
    });

    expect(result.sleepQuality).toBe(5);
    expect(result.fatigueLevel).toBe(1);
    expect(result.recoveryFeeling).toBe("energized");
  });
});
