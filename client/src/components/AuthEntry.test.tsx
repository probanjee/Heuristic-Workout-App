import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ auth: { me: { invalidate: vi.fn() } } }),
    auth: {
      email: {
        signUp: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
        signIn: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
        verify: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      },
      phone: {
        requestOtp: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
        verifyOtp: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
      },
    },
  },
}));

import AuthEntry from "./AuthEntry";

describe("AuthEntry rendering and validation", () => {
  it("renders the sign in entry interface with email and phone options", () => {
    const html = renderToString(React.createElement(AuthEntry));
    expect(html).toContain("Sign in to your workspace");
    expect(html).toContain("Sign in with email");
    expect(html).toContain("Phone + OTP");
  });

  it("keeps phone signup on the phone OTP channel", async () => {
    const { verificationChannel } = await import("@/lib/authFlow");
    expect(verificationChannel("phone")).toBe("phone_otp");
  });
});
