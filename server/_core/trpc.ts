import crypto from "node:crypto";
import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ENV } from "./env";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error, path }) {
    const requestId = crypto.randomUUID().slice(0, 8);
    if (error.code === "INTERNAL_SERVER_ERROR") {
      console.error(`[tRPC ${requestId}] ${path ?? "unknown"}:`, error.cause ?? error.message);
      return {
        ...shape,
        message: ENV.isProduction
          ? `Something went wrong. Reference: ${requestId}`
          : shape.message,
        data: {
          ...shape.data,
          stack: ENV.isProduction ? undefined : shape.data.stack,
          requestId,
        },
      };
    }
    return {
      ...shape,
      data: {
        ...shape.data,
        stack: ENV.isProduction ? undefined : shape.data.stack,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  })
);
