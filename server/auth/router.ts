import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import {
  isStrongPassword,
  PASSWORD_POLICY_MESSAGE,
  requestEmailVerification,
  requestPasswordReset,
  requestPhoneOtp,
  resetPassword,
  signInWithEmail,
  signUpWithEmail,
  verifyEmailCode,
  verifyPhoneOtp,
} from "./service";
import { verifyTurnstileToken } from "./turnstile";

type SessionSetter = (
  ctx: { req: any; res: any },
  user: { openId: string; name: string | null }
) => Promise<{ success: true }>;

const strongPasswordSchema = z
  .string()
  .min(8, PASSWORD_POLICY_MESSAGE)
  .max(128)
  .refine(isStrongPassword, PASSWORD_POLICY_MESSAGE);

function authFailure(error: unknown): never {
  throw new TRPCError({
    code: "BAD_REQUEST",
    message:
      error instanceof Error ? error.message : "Authentication request failed",
  });
}

export function authEmail(setSessionCookie: SessionSetter) {
  return router({
    signUp: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          password: strongPasswordSchema,
          fullName: z.string().trim().min(2).max(120),
          phone: z
            .string()
            .regex(/^\+[1-9]\d{7,14}$/)
            .optional(),
          birthDate: z.string().date().optional(),
          deliveryMethod: z.enum(["email", "phone"]).default("email"),
          turnstileToken: z.string().max(2048).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await verifyTurnstileToken({
          token: input.turnstileToken,
          expectedAction: "signup",
          req: ctx.req,
        });
        try {
          await signUpWithEmail(input);
          return {
            success: true,
            signedIn: false,
            verificationChannel: input.deliveryMethod,
          } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    signIn: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          password: z.string().min(1).max(128),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const user = await signInWithEmail(input.email, input.password);
          await setSessionCookie(ctx, user);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    verify: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          code: z.string().regex(/^\d{6}$/),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const user = await verifyEmailCode(input.email, input.code);
          if (!user) throw new Error("Email verification failed");
          await setSessionCookie(ctx, user);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    resendVerification: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          turnstileToken: z.string().max(2048).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await verifyTurnstileToken({
          token: input.turnstileToken,
          expectedAction: "email_resend",
          req: ctx.req,
        });
        try {
          await requestEmailVerification(input.email);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    requestPasswordReset: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          turnstileToken: z.string().max(2048).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await verifyTurnstileToken({
          token: input.turnstileToken,
          expectedAction: "reset_request",
          req: ctx.req,
        });
        try {
          await requestPasswordReset(input.email);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    resetPassword: publicProcedure
      .input(
        z.object({
          email: z.string().email(),
          code: z.string().regex(/^\d{6}$/),
          password: strongPasswordSchema,
          turnstileToken: z.string().max(2048).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await verifyTurnstileToken({
          token: input.turnstileToken,
          expectedAction: "reset_confirm",
          req: ctx.req,
        });
        try {
          await resetPassword(input.email, input.code, input.password);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
  });
}

export function authPhone(setSessionCookie: SessionSetter) {
  return router({
    requestOtp: publicProcedure
      .input(
        z.object({
          phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
          turnstileToken: z.string().max(2048).optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await verifyTurnstileToken({
          token: input.turnstileToken,
          expectedAction: "phone_otp",
          req: ctx.req,
        });
        try {
          await requestPhoneOtp(input.phone);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
    verifyOtp: publicProcedure
      .input(
        z.object({
          phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
          code: z.string().regex(/^\d{6}$/),
        })
      )
      .mutation(async ({ ctx, input }) => {
        try {
          const user = await verifyPhoneOtp(input.phone, input.code);
          await setSessionCookie(ctx, user);
          return { success: true } as const;
        } catch (error) {
          return authFailure(error);
        }
      }),
  });
}
