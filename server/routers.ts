import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME, SEVEN_DAYS_MS } from "@shared/const";
import { hasConfiguredLlmProvider, invokeLLM } from "./_core/llm";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { authEmail, authPhone } from "./auth/router";
import {
  changeUserPassword,
  isStrongPassword,
  PASSWORD_POLICY_MESSAGE,
} from "./auth/service";
import {
  appendCoachMessage,
  bumpUserSessionVersion,
  clearCoachMessages,
  completeDailyWorkout,
  deleteUserAccount,
  getCoachMessages,
  getExerciseCatalog,
  getExerciseMix,
  getNotificationActivity,
  getUserProfile,
  getWorkoutHistory,
  getWorkoutProgress,
  logWorkoutSet,
  startDailyWorkout,
  upsertUserProfile,
  updateUserIdentity,
} from "./db";
import { buildDailyRecommendation } from "./recommendations";
import { generateDailyWorkout } from "./workoutEngine";
import { storagePut } from "./storage";
import { checkRateLimit } from "./rateLimit";

async function setSessionCookie(
  ctx: { req: any; res: any },
  user: { openId: string; name: string | null; sessionVersion?: number }
): Promise<{ success: true }> {
  const token = await sdk.createSessionToken(user.openId, {
    name: user.name ?? "",
    sv: user.sessionVersion ?? 0,
  });
  ctx.res.cookie(COOKIE_NAME, token, {
    ...getSessionCookieOptions(ctx.req),
    maxAge: SEVEN_DAYS_MS,
  });
  return { success: true };
}

const profileInput = z.object({
  onboardingStep: z.number().int().min(0).max(8),
  onboardingCompleted: z.boolean().default(false),
  age: z.number().int().min(13).max(120).nullable().optional(),
  gender: z.string().max(32).nullable().optional(),
  heightCm: z.number().int().min(80).max(250).nullable().optional(),
  weightKg: z.number().int().min(25).max(400).nullable().optional(),
  fitnessLevel: z.string().max(32).nullable().optional(),
  primaryGoal: z.string().max(64).nullable().optional(),
  secondaryGoal: z.string().max(64).nullable().optional(),
  workoutDaysPerWeek: z.number().int().min(1).max(7).nullable().optional(),
  workoutDurationMinutes: z
    .number()
    .int()
    .min(10)
    .max(180)
    .nullable()
    .optional(),
  preferredWorkoutTime: z.string().max(16).nullable().optional(),
  environment: z.string().max(32).nullable().optional(),
  equipment: z.string().max(1000).nullable().optional(),
  exerciseExclusions: z.string().max(1000).nullable().optional(),
  sleepQuality: z.number().int().min(1).max(5).nullable().optional(),
  fatigueLevel: z.number().int().min(1).max(5).nullable().optional(),
  recoveryFeeling: z.string().max(32).nullable().optional(),
  quotePreference: z
    .enum(["balanced", "focus", "recovery", "encouragement"])
    .nullable()
    .optional(),
});

export const reminderPreferencesInput = z.object({
  enabled: z.boolean(),
  preferredWorkoutTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
});

export const workoutSetInput = z.object({
  workoutId: z.number().int().positive(),
  workoutExerciseId: z.number().int().positive(),
  setNumber: z.number().int().positive(),
  targetReps: z.string().min(1).max(32),
  actualReps: z.number().int().min(0).max(500),
  loadKg: z.number().int().min(0).max(1000).optional(),
  perceivedExertion: z.number().int().min(1).max(10).optional(),
  clientEventId: z.string().min(1).max(128).optional(),
});

export const workoutCompletionInput = z.object({
  workoutId: z.number().int().positive(),
  energy: z.number().int().min(1).max(5).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
  notes: z.string().max(2000).optional(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    logoutAll: protectedProcedure.mutation(async ({ ctx }) => {
      await bumpUserSessionVersion(ctx.user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    changePassword: protectedProcedure
      .input(
        z.object({
          currentPassword: z.string().min(1).max(128),
          newPassword: z
            .string()
            .min(8, PASSWORD_POLICY_MESSAGE)
            .max(128)
            .refine(isStrongPassword, PASSWORD_POLICY_MESSAGE),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          return await changeUserPassword(
            ctx.user.id,
            input.currentPassword,
            input.newPassword
          );
        } catch (error) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              error instanceof Error
                ? error.message
                : "Could not update password",
          });
        }
      }),
    email: authEmail(setSessionCookie),
    phone: authPhone(setSessionCookie),
  }),
  exercises: router({
    catalog: protectedProcedure.query(() => getExerciseCatalog()),
  }),
  profile: router({
    get: protectedProcedure.query(({ ctx }) => getUserProfile(ctx.user.id)),
    updateIdentity: protectedProcedure
      .input(z.object({ name: z.string().trim().min(2).max(120) }))
      .mutation(({ ctx, input }) =>
        updateUserIdentity(ctx.user.id, input.name)
      ),
    uploadAvatar: protectedProcedure
      .input(
        z.object({
          fileName: z.string().min(1).max(160),
          contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
          dataUrl: z.string().max(7_000_000),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const match = input.dataUrl.match(
          /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/
        );
        if (!match || match[1] !== input.contentType)
          throw new Error("Unsupported avatar format");
        const bytes = Buffer.from(match[2], "base64");
        if (bytes.byteLength > 5 * 1024 * 1024)
          throw new Error("Avatar must be 5 MB or smaller");
        const ext =
          input.contentType === "image/jpeg"
            ? "jpg"
            : input.contentType.slice(6);
        const uploaded = await storagePut(
          `profiles/${ctx.user.id}/avatar.${ext}`,
          bytes,
          input.contentType
        );
        const profile = await upsertUserProfile(ctx.user.id, {
          avatarUrl: uploaded.url,
          avatarKey: uploaded.key,
        });
        return { profile, url: uploaded.url };
      }),
    save: protectedProcedure.input(profileInput).mutation(({ ctx, input }) => {
      const { onboardingCompleted, ...profile } = input;
      return upsertUserProfile(ctx.user.id, {
        ...profile,
        onboardingCompleted: onboardingCompleted ? 1 : 0,
      });
    }),
    deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
      await deleteUserAccount(ctx.user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  notifications: router({
    activity: protectedProcedure.query(({ ctx }) =>
      getNotificationActivity(ctx.user.id)
    ),
  }),
  analytics: router({
    exerciseMix: protectedProcedure
      .input(
        z
          .object({ days: z.number().int().min(7).max(180).default(30) })
          .optional()
      )
      .query(({ ctx, input }) =>
        getExerciseMix(ctx.user.id, input?.days ?? 30)
      ),
  }),
  reminders: router({
    preferences: protectedProcedure
      .input(reminderPreferencesInput)
      .mutation(async ({ ctx, input }) => {
        const profile = await upsertUserProfile(ctx.user.id, {
          reminderEnabled: input.enabled ? 1 : 0,
          preferredWorkoutTime: input.preferredWorkoutTime,
          onboardingStep: 8,
        });
        return {
          profile,
          activation: "deployment_required" as const,
          scheduled: false as const,
        };
      }),
  }),
  recommendation: router({
    today: protectedProcedure.query(async ({ ctx }) => {
      const profile = await getUserProfile(ctx.user.id);
      return buildDailyRecommendation(profile);
    }),
  }),
  history: router({
    list: protectedProcedure
      .input(
        z
          .object({ days: z.number().int().min(7).max(180).default(30) })
          .optional()
      )
      .query(({ ctx, input }) =>
        getWorkoutHistory(ctx.user.id, 100, input?.days ?? 30)
      ),
  }),
  progress: router({
    summary: protectedProcedure
      .input(
        z
          .object({ days: z.number().int().min(7).max(180).default(30) })
          .optional()
      )
      .query(({ ctx, input }) =>
        getWorkoutProgress(ctx.user.id, input?.days ?? 30)
      ),
  }),
  assistant: router({
    history: protectedProcedure.query(({ ctx }) =>
      getCoachMessages(ctx.user.id, 30)
    ),
    clear: protectedProcedure.mutation(async ({ ctx }) => {
      await clearCoachMessages(ctx.user.id);
      return { success: true } as const;
    }),
    ask: protectedProcedure
      .input(
        z.object({
          question: z.string().trim().min(2).max(1000),
          history: z
            .array(
              z.object({
                role: z.enum(["user", "assistant"]),
                content: z.string().max(4000),
              })
            )
            .max(12)
            .optional(),
          focusExerciseSlug: z.string().max(96).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const limit = checkRateLimit(`coach:${ctx.user.id}`, 20, 60_000);
        if (!limit.allowed) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `Coach rate limit reached. Try again in ${limit.retryAfterSec}s.`,
          });
        }
        const profile = await getUserProfile(ctx.user.id);
        const plan = generateDailyWorkout(profile);
        const focusExercise =
          plan.status === "ready" && input.focusExerciseSlug
            ? plan.exercises.find(item => item.slug === input.focusExerciseSlug)
            : undefined;

        const buildDeterministicFallback = (notice?: string) => {
          if (plan.status !== "ready") {
            return [
              "Complete your training profile in **Onboarding** first so today's workout and form guidance can match your goals, equipment, and recovery.",
              notice ? `\n*${notice}*` : "",
            ]
              .filter(Boolean)
              .join("\n");
          }

          if (focusExercise) {
            const cues = focusExercise.tutorialSteps
              .map((step, index) => `${index + 1}. ${step}`)
              .join("\n");
            return [
              `**${focusExercise.name}** (${focusExercise.sets} sets · ${focusExercise.mode === "timed" ? `${focusExercise.targetSeconds ?? 30}s` : `${focusExercise.reps} reps`} · ${focusExercise.restSeconds}s rest)`,
              "",
              focusExercise.instructions,
              "",
              "**Key form cues:**",
              cues,
              "",
              "If you feel sharp joint pain, stop that movement and consult a qualified professional.",
              notice ? `\n*${notice}*` : "",
            ]
              .filter(line => line !== "")
              .join("\n");
          }

          const reasonSummary = plan.reasonCodes
            .map(code => `- **${code.toLowerCase().replaceAll("_", " ")}**`)
            .join("\n");

          return [
            `Today's plan (**${plan.title}**, ${plan.durationMinutes} min) was built from your saved profile using:`,
            reasonSummary,
            "",
            `Planned movements: ${plan.exercises.map(ex => ex.name).join(", ")}.`,
            "Select any movement in the left context panel for specific setup and form cues.",
            notice ? `\n*${notice}*` : "",
          ].join("\n");
        };

        await appendCoachMessage(
          ctx.user.id,
          "user",
          input.question,
          input.focusExerciseSlug
        );

        let answer: string;
        if (!hasConfiguredLlmProvider()) {
          answer = buildDeterministicFallback(
            "Live conversational LLM responses are offline because no AI key (AI_GATEWAY_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY, or BUILT_IN_FORGE_API_KEY) is configured; showing deterministic guidance from your active server plan."
          );
        } else {
          try {
            const historyMessages = (input.history ?? []).map(item => ({
              role: item.role,
              content: item.content,
            }));

            const response = await invokeLLM({
              model: "gpt-5-mini",
              messages: [
                {
                  role: "system",
                  content: [
                    "You are the Session Coach inside KINETIQ Adaptive Fitness.",
                    "Give concise, practical, safety-conscious training guidance grounded strictly in the supplied profile and server-generated workout plan.",
                    "The deterministic planner is authoritative: never invent, replace, or prescribe a different workout.",
                    "If the user reports pain, injury, or medical symptoms, advise stopping the exercise and consulting a qualified healthcare or coaching professional.",
                    `Active server context: ${JSON.stringify({ profile, plan, focusExercise })}`,
                  ].join(" "),
                },
                ...historyMessages,
                {
                  role: "user",
                  content: input.question,
                },
              ],
              reasoning: { effort: "minimal" },
            });
            const content = response.choices[0]?.message?.content;
            answer =
              typeof content === "string"
                ? content
                : buildDeterministicFallback();
          } catch {
            answer = buildDeterministicFallback(
              "Live LLM phrasing failed; showing deterministic guidance from your active server plan."
            );
          }
        }

        await appendCoachMessage(
          ctx.user.id,
          "assistant",
          answer,
          input.focusExerciseSlug
        );
        return answer;
      }),
  }),
  wearables: router({
    importRecovery: protectedProcedure
      .input(
        z.object({
          provider: z.enum(["apple_health", "google_health_connect", "garmin"]),
          sleepHours: z.number().min(0).max(24).optional(),
          restingHrBpm: z.number().int().min(30).max(160).optional(),
          hrvMs: z.number().int().min(5).max(250).optional(),
          readinessScore: z.number().int().min(1).max(100).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const current = await getUserProfile(ctx.user.id);
        let sleepQuality = current?.sleepQuality ?? 3;
        if (typeof input.sleepHours === "number") {
          sleepQuality = Math.min(
            5,
            Math.max(1, Math.round(input.sleepHours / 1.7))
          );
        }
        let fatigueLevel = current?.fatigueLevel ?? 3;
        if (typeof input.readinessScore === "number") {
          fatigueLevel =
            input.readinessScore >= 80
              ? 1
              : input.readinessScore >= 65
                ? 2
                : input.readinessScore >= 45
                  ? 3
                  : input.readinessScore >= 25
                    ? 4
                    : 5;
        } else if (typeof input.hrvMs === "number") {
          fatigueLevel = input.hrvMs >= 65 ? 2 : input.hrvMs >= 40 ? 3 : 4;
        }
        const recoveryFeeling =
          fatigueLevel <= 2 && sleepQuality >= 4
            ? "energized"
            : fatigueLevel >= 4 || sleepQuality <= 2
              ? "sore"
              : "steady";

        const profile = await upsertUserProfile(ctx.user.id, {
          onboardingStep: current?.onboardingStep ?? 8,
          onboardingCompleted: current?.onboardingCompleted ?? 1,
          sleepQuality,
          fatigueLevel,
          recoveryFeeling,
        });
        return {
          provider: input.provider,
          sleepQuality,
          fatigueLevel,
          recoveryFeeling,
          profile,
        };
      }),
  }),
  workout: router({
    today: protectedProcedure.query(async ({ ctx }) => {
      const profile = await getUserProfile(ctx.user.id);
      return generateDailyWorkout(profile);
    }),
    start: protectedProcedure.mutation(async ({ ctx }) => {
      const profile = await getUserProfile(ctx.user.id);
      const plan = generateDailyWorkout(profile);
      if (
        plan.status !== "ready" ||
        !plan.title ||
        !plan.goal ||
        !plan.durationMinutes
      ) {
        return { status: "profile_needed" as const };
      }
      const workout = await startDailyWorkout(
        ctx.user.id,
        new Date().toISOString().slice(0, 10),
        {
          title: plan.title,
          goal: plan.goal,
          durationMinutes: plan.durationMinutes,
          reasonCodes: plan.reasonCodes,
          exercises: plan.exercises,
        }
      );
      return { status: "started" as const, workout };
    }),
    logSet: protectedProcedure
      .input(workoutSetInput)
      .mutation(({ ctx, input }) => logWorkoutSet(ctx.user.id, input)),
    complete: protectedProcedure
      .input(workoutCompletionInput)
      .mutation(({ ctx, input }) =>
        completeDailyWorkout(ctx.user.id, input.workoutId, {
          energy: input.energy,
          difficulty: input.difficulty,
          notes: input.notes,
        })
      ),
  }),
});

export type AppRouter = typeof appRouter;
