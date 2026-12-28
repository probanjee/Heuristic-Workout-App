// @vitest-environment jsdom
import React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  fireEvent,
  getByLabelText,
  getByRole,
  getByText,
  queryByText,
} from "@testing-library/dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastMock = vi.hoisted(() => ({
  error: vi.fn(),
  info: vi.fn(),
  success: vi.fn(),
}));

const trpcMocks = vi.hoisted(() => ({
  invalidateMe: vi.fn().mockResolvedValue(undefined),
  signUp: vi.fn().mockResolvedValue({
    success: true,
    signedIn: false,
    verificationChannel: "email",
  }),
  signIn: vi.fn().mockResolvedValue({ success: true }),
  verifyEmail: vi.fn().mockResolvedValue({ success: true }),
  resendVerification: vi.fn().mockResolvedValue({ success: true }),
  requestOtp: vi.fn().mockResolvedValue({ success: true }),
  verifyOtp: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("sonner", () => ({ toast: toastMock }));
vi.mock("@/components/TurnstileField", () => ({
  TURNSTILE_ENABLED: false,
  TurnstileField: () => null,
}));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: trpcMocks.invalidateMe } },
    }),
    auth: {
      email: {
        signUp: {
          useMutation: () => ({
            mutateAsync: trpcMocks.signUp,
            isPending: false,
          }),
        },
        signIn: {
          useMutation: () => ({
            mutateAsync: trpcMocks.signIn,
            isPending: false,
          }),
        },
        verify: {
          useMutation: () => ({
            mutateAsync: trpcMocks.verifyEmail,
            isPending: false,
          }),
        },
        resendVerification: {
          useMutation: () => ({
            mutateAsync: trpcMocks.resendVerification,
            isPending: false,
          }),
        },
      },
      phone: {
        requestOtp: {
          useMutation: () => ({
            mutateAsync: trpcMocks.requestOtp,
            isPending: false,
          }),
        },
        verifyOtp: {
          useMutation: () => ({
            mutateAsync: trpcMocks.verifyOtp,
            isPending: false,
          }),
        },
      },
    },
  },
}));
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: new Proxy({}, { get: () => "div" }),
  useReducedMotion: () => true,
}));

import AuthEntry from "./AuthEntry";

const toastError = toastMock.error;

let container: HTMLDivElement;
let root: Root;
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  toastError.mockReset();
  trpcMocks.signUp.mockClear();
  trpcMocks.signIn.mockClear();
  trpcMocks.requestOtp.mockClear();
  trpcMocks.verifyOtp.mockClear();
  trpcMocks.invalidateMe.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

describe("AuthEntry interactive behavior", () => {
  it("toggles password visibility with an accessible control", async () => {
    await act(async () => {
      root.render(React.createElement(AuthEntry));
    });

    const password = getByLabelText(container, "Password") as HTMLInputElement;
    expect(password.type).toBe("password");

    const toggle = getByRole(container, "button", { name: "Show password" });
    await act(async () => {
      fireEvent.click(toggle);
    });

    expect(password.type).toBe("text");
    expect(
      getByRole(container, "button", { name: "Hide password" })
    ).toBeTruthy();
  });

  it("reaches the phone OTP verification controls through the real phone mode", async () => {
    await act(async () => {
      root.render(React.createElement(AuthEntry));
    });

    await act(async () => {
      fireEvent.click(getByRole(container, "button", { name: "Phone + OTP" }));
    });
    const phone = container.querySelector("#auth-phone") as HTMLInputElement;
    expect(phone).toBeTruthy();
    await act(async () => {
      fireEvent.input(phone, { target: { value: "+14155552671" } });
      fireEvent.submit(
        getByRole(container, "button", { name: "Send verification code" })
      );
    });

    expect(trpcMocks.requestOtp).toHaveBeenCalledWith({
      phone: "+14155552671",
    });
    expect(container.querySelector("#auth-otp")).toBeTruthy();
    expect(
      getByRole(container, "button", { name: "Verify and continue" })
    ).toBeTruthy();
  });

  it("starts a resend countdown after a phone OTP is sent", async () => {
    await act(async () => {
      root.render(React.createElement(AuthEntry));
    });

    await act(async () => {
      fireEvent.click(getByRole(container, "button", { name: "Phone + OTP" }));
    });
    const phone = container.querySelector("#auth-phone") as HTMLInputElement;
    await act(async () => {
      fireEvent.input(phone, { target: { value: "+14155552671" } });
      fireEvent.submit(
        getByRole(container, "button", { name: "Send verification code" })
      );
    });

    const resendButton = getByRole(container, "button", {
      name: "Try again in 60s",
    }) as HTMLButtonElement;
    expect(resendButton.disabled).toBe(true);
    expect(
      getByText(container, "A new code can be requested when the timer ends.")
    ).toBeTruthy();
  });

  it("routes email signup through strong password validation and requires email OTP", async () => {
    await act(async () => {
      root.render(React.createElement(AuthEntry));
    });

    expect(queryByText(container, "Apple")).toBeNull();

    await act(async () => {
      fireEvent.click(
        getByRole(container, "button", { name: "Create an account" })
      );
    });

    await act(async () => {
      fireEvent.input(container.querySelector("#auth-full-name")!, {
        target: { value: "Test Athlete" },
      });
      fireEvent.input(container.querySelector("#auth-email")!, {
        target: { value: "athlete@example.com" },
      });
      fireEvent.input(container.querySelector("#auth-password")!, {
        target: { value: "weakpass123" },
      });
    });

    await act(async () => {
      fireEvent.submit(
        getByRole(container, "button", { name: "Create account" })
      );
    });
    expect(trpcMocks.signUp).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("uppercase letter")
    );

    await act(async () => {
      fireEvent.input(container.querySelector("#auth-password")!, {
        target: { value: "StrongPass1!" },
      });
    });

    await act(async () => {
      fireEvent.submit(
        getByRole(container, "button", { name: "Create account" })
      );
    });

    expect(trpcMocks.signUp).toHaveBeenCalledWith({
      fullName: "Test Athlete",
      email: "athlete@example.com",
      password: "StrongPass1!",
    });
    expect(trpcMocks.invalidateMe).not.toHaveBeenCalled();
    expect(container.querySelector("#auth-email-code")).toBeTruthy();
    expect(
      getByRole(container, "button", { name: "Verify email" })
    ).toBeTruthy();
  });

  it("renders validation feedback when signup receives invalid identity data", async () => {
    await act(async () => {
      root.render(React.createElement(AuthEntry));
    });

    await act(async () => {
      fireEvent.click(
        getByRole(container, "button", { name: "Create an account" })
      );
    });
    const submit = getByRole(container, "button", { name: "Create account" });
    await act(async () => {
      fireEvent.submit(submit);
    });

    expect(toastError).toHaveBeenCalledWith("Enter your full name.");
    expect(queryByText(container, "Create your account")).toBeTruthy();
  });
});
