import { beforeEach, describe, expect, it, vi } from "vitest";

import crypto from "node:crypto";

const db = vi.hoisted(() => ({
  consumeAuthChallenge: vi.fn(),
  createAuthChallenge: vi.fn(),
  createLocalUser: vi.fn(),
  getLatestActiveChallenge: vi.fn(),
  getUserByEmail: vi.fn(),
  getUserByPhone: vi.fn(),
  incrementAuthChallengeAttempts: vi.fn(),
  invalidateAuthChallenge: vi.fn(),
  markUserEmailVerified: vi.fn(),
  markUserPhoneVerified: vi.fn(),
  updateUserPassword: vi.fn(),
  upsertUserProfile: vi.fn(),
}));

const providers = vi.hoisted(() => {
  const otpSend = vi.fn().mockResolvedValue({ providerMessageId: "otp" });
  const emailSend = vi.fn().mockResolvedValue({ providerMessageId: "email" });
  const sendWelcomeConfirmationEmail = vi
    .fn()
    .mockResolvedValue({ providerMessageId: "welcome" });
  return {
    otpSend,
    emailSend,
    sendWelcomeConfirmationEmail,
    buildOtpEmailHtml: vi.fn((code: string) => `<p>${code}</p>`),
    getEmailProvider: vi.fn(() => ({
      send: emailSend,
    })),
    getOtpProvider: vi.fn(() => ({ send: otpSend })),
  };
});

vi.mock("./db", () => db);
vi.mock("./auth/providers", () => providers);

import {
  hashChallenge,
  hashPassword,
  requestPhoneOtp,
  signInWithEmail,
  signUpWithEmail,
  verifyEmailCode,
  verifyPassword,
  verifyPhoneOtp,
} from "./auth/service";
import { resetRateLimitsForTest } from "./rateLimit";

describe("authentication challenge security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTest();
    db.getUserByPhone.mockResolvedValue(undefined);
    db.createLocalUser.mockResolvedValue({ id: 42 });
    providers.otpSend.mockResolvedValue({ providerMessageId: "otp" });
  });

  it("rejects an expired phone challenge before user lookup", async () => {
    db.getLatestActiveChallenge.mockResolvedValueOnce(undefined);

    await expect(verifyPhoneOtp("+14155552671", "123456")).rejects.toThrow(
      "invalid or expired"
    );
    expect(db.getUserByPhone).not.toHaveBeenCalled();
  });

  it("rejects a phone challenge after the maximum attempts", async () => {
    db.getLatestActiveChallenge.mockResolvedValueOnce({
      id: 11,
      attemptCount: 5,
      challengeHash: "not-the-code",
    });

    await expect(verifyPhoneOtp("+14155552671", "123456")).rejects.toThrow(
      "invalid or expired"
    );
    expect(db.incrementAuthChallengeAttempts).not.toHaveBeenCalled();
  });

  it("rejects a phone number that is not in E.164 format", async () => {
    await expect(requestPhoneOtp("415-555-2671")).rejects.toThrow(
      "valid mobile number with the country code"
    );
    expect(db.getLatestActiveChallenge).not.toHaveBeenCalled();
    expect(db.createAuthChallenge).not.toHaveBeenCalled();
  });

  it("invalidates a challenge when OTP delivery is rejected", async () => {
    db.getLatestActiveChallenge
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ id: 21 });
    providers.otpSend.mockRejectedValueOnce(
      new Error("This phone number is not reachable by SMS")
    );

    await expect(requestPhoneOtp("+14155552671")).rejects.toThrow(
      "not reachable by SMS"
    );
    expect(db.invalidateAuthChallenge).toHaveBeenCalledWith(21);
  });

  it("blocks a resend inside the configured abuse window", async () => {
    db.getLatestActiveChallenge.mockResolvedValueOnce({
      id: 12,
      sentAt: new Date(),
      attemptCount: 0,
      challengeHash: "unused",
    });

    await expect(requestPhoneOtp("+14155552671")).rejects.toThrow(
      "wait before requesting"
    );
    expect(db.createAuthChallenge).not.toHaveBeenCalled();
    expect(providers.getOtpProvider).not.toHaveBeenCalled();
  });

  it("rejects weak passwords on email signup", async () => {
    for (const weak of [
      "Sh1!",
      "alllower1!",
      "ALLUPPER1!",
      "NoNumber!!",
      "NoSpecial1",
    ]) {
      await expect(
        signUpWithEmail({
          fullName: "Test Athlete",
          email: "athlete@example.com",
          password: weak,
        })
      ).rejects.toThrow("uppercase letter");
    }
    expect(db.createLocalUser).not.toHaveBeenCalled();
  });

  it("always leaves new email signups unverified and sends an email OTP", async () => {
    db.getUserByEmail.mockResolvedValueOnce(undefined);
    db.createLocalUser.mockResolvedValueOnce({
      id: 99,
      email: "athlete@example.com",
      name: "Test Athlete",
    });
    db.getLatestActiveChallenge.mockResolvedValueOnce(undefined);

    await signUpWithEmail({
      fullName: "Test Athlete",
      email: "athlete@example.com",
      password: "StrongPass1!",
    });

    expect(db.createLocalUser).toHaveBeenCalledWith(
      expect.objectContaining({
        emailVerifiedAt: null,
      })
    );
    expect(db.createAuthChallenge).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "email",
        purpose: "email_verification",
      })
    );
    expect(providers.emailSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "athlete@example.com",
        subject: "Verify your KINETIQ account",
      })
    );
  });

  it("persists email verification and sends a confirmation email before returning the user", async () => {
    const challengeHash = hashChallenge("123456");
    const user = { id: 7, email: "athlete@example.com", name: "Alex" };
    db.getLatestActiveChallenge.mockResolvedValueOnce({
      id: 14,
      attemptCount: 0,
      challengeHash,
    });
    db.getUserByEmail.mockResolvedValue(user);

    await expect(
      verifyEmailCode("athlete@example.com", "123456")
    ).resolves.toEqual(user);

    expect(db.consumeAuthChallenge).toHaveBeenCalledWith(14);
    expect(db.markUserEmailVerified).toHaveBeenCalledWith(7);
    expect(providers.sendWelcomeConfirmationEmail).toHaveBeenCalledWith(
      "athlete@example.com",
      "Alex",
      "email"
    );
  });

  it("uses keyed HMAC-SHA256 for OTP hashes, OWASP scrypt params for passwords, and rate limits login attempts", async () => {
    const rawSha = crypto.createHash("sha256").update("123456").digest("hex");
    expect(hashChallenge("123456")).not.toBe(rawSha);

    const encoded = await hashPassword("StrongPass1!");
    expect(encoded.startsWith("scrypt$131072$8$1$")).toBe(true);
    expect(await verifyPassword("StrongPass1!", encoded)).toBe(true);
    expect(await verifyPassword("WrongPass1!", encoded)).toBe(false);

    db.getUserByEmail.mockResolvedValue(undefined);
    for (let i = 0; i < 8; i++) {
      await expect(
        signInWithEmail("brute@example.com", "WrongPass1!")
      ).rejects.toThrow("Invalid email or password");
    }
    await expect(
      signInWithEmail("brute@example.com", "WrongPass1!")
    ).rejects.toThrow("Too many sign-in attempts");
  });

  it("rejects an email verification challenge after the maximum attempts", async () => {
    db.getLatestActiveChallenge.mockResolvedValueOnce({
      id: 13,
      attemptCount: 5,
      challengeHash: "not-the-code",
    });

    await expect(
      verifyEmailCode("athlete@example.com", "123456")
    ).rejects.toThrow("invalid or expired");
    expect(db.incrementAuthChallengeAttempts).not.toHaveBeenCalled();
  });
});
