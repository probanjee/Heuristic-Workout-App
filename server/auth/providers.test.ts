import { afterEach, describe, expect, it, vi } from "vitest";
import { ENV } from "../_core/env";

const sendMailMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ messageId: "<smtp-msg-1@heuristic>" })
);
const createTransportMock = vi.hoisted(() =>
  vi.fn(() => ({ sendMail: sendMailMock }))
);

vi.mock("nodemailer", () => ({
  default: { createTransport: createTransportMock },
  createTransport: createTransportMock,
}));

import {
  getEmailProvider,
  getOtpProvider,
  sendWelcomeConfirmationEmail,
} from "./providers";

describe("authentication provider safety", () => {
  it("does not expose OTP contents from the development adapter", async () => {
    const originalMode = ENV.authMode;
    const originalProduction = ENV.isProduction;
    ENV.authMode = "mock";
    ENV.isProduction = false;

    const result = await getOtpProvider().send({
      to: "+14155552671",
      code: "123456",
      expiresInMinutes: 10,
    });

    expect(result.providerMessageId).toMatch(/^mock_otp_/);
    expect(result.providerMessageId).not.toContain("123456");
    ENV.authMode = originalMode;
    ENV.isProduction = originalProduction;
  });

  it("maps a Twilio invalid-destination 400 to safe actionable feedback", async () => {
    const originalMode = ENV.authMode;
    const originalOtpMode = ENV.authOtpMode;
    const originalProduction = ENV.isProduction;
    const originalSid = ENV.twilioAccountSid;
    const originalToken = ENV.twilioAuthToken;
    const originalPhone = ENV.twilioPhoneNumber;
    ENV.authMode = "production";
    ENV.authOtpMode = "production";
    ENV.isProduction = true;
    ENV.twilioAccountSid = "ACtest";
    ENV.twilioAuthToken = "token";
    ENV.twilioPhoneNumber = "+14155552671";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 21211 }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(
      getOtpProvider().send({
        to: "+19995550123",
        code: "123456",
        expiresInMinutes: 10,
      })
    ).rejects.toThrow("not reachable by SMS");

    vi.unstubAllGlobals();
    ENV.authMode = originalMode;
    ENV.authOtpMode = originalOtpMode;
    ENV.isProduction = originalProduction;
    ENV.twilioAccountSid = originalSid;
    ENV.twilioAuthToken = originalToken;
    ENV.twilioPhoneNumber = originalPhone;
  });

  it("maps a Twilio trial-account destination rejection to verification guidance", async () => {
    const originalMode = ENV.authMode;
    const originalOtpMode = ENV.authOtpMode;
    const originalProduction = ENV.isProduction;
    const originalSid = ENV.twilioAccountSid;
    const originalToken = ENV.twilioAuthToken;
    const originalPhone = ENV.twilioPhoneNumber;
    ENV.authMode = "production";
    ENV.authOtpMode = "production";
    ENV.isProduction = true;
    ENV.twilioAccountSid = "ACtest";
    ENV.twilioAuthToken = "token";
    ENV.twilioPhoneNumber = "+14155552671";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 21608 }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(
      getOtpProvider().send({
        to: "+19995550123",
        code: "123456",
        expiresInMinutes: 10,
      })
    ).rejects.toThrow("not verified for the current SMS account");

    vi.unstubAllGlobals();
    ENV.authMode = originalMode;
    ENV.authOtpMode = originalOtpMode;
    ENV.isProduction = originalProduction;
    ENV.twilioAccountSid = originalSid;
    ENV.twilioAuthToken = originalToken;
    ENV.twilioPhoneNumber = originalPhone;
  });

  it("does not expose email content from the development adapter", async () => {
    const originalMode = ENV.authMode;
    const originalProduction = ENV.isProduction;
    ENV.authMode = "mock";
    ENV.isProduction = false;

    const result = await getEmailProvider().send({
      to: "athlete@example.com",
      subject: "Verify account",
      html: "secret verification code",
    });

    expect(result.providerMessageId).toMatch(/^mock_email_/);
    expect(result.providerMessageId).not.toContain("secret");
    ENV.authMode = originalMode;
    ENV.isProduction = originalProduction;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("uses SmtpEmailProvider when AUTH_EMAIL_MODE=smtp and sends branded OTP and welcome emails", async () => {
    const origEmailMode = ENV.authEmailMode;
    const origHost = ENV.smtpHost;
    const origPort = ENV.smtpPort;
    const origSecure = ENV.smtpSecure;
    const origUser = ENV.smtpUser;
    const origPass = ENV.smtpPass;
    const origFrom = ENV.smtpFrom;

    ENV.authEmailMode = "smtp";
    ENV.smtpHost = "smtp.example.com";
    ENV.smtpPort = 587;
    ENV.smtpSecure = false;
    ENV.smtpUser = "noreply@example.com";
    ENV.smtpPass = "app-password";
    ENV.smtpFrom = "noreply@example.com";

    try {
      const provider = getEmailProvider();
      expect(provider.constructor.name).toBe("SmtpEmailProvider");

      const sent = await sendWelcomeConfirmationEmail(
        "athlete@example.com",
        "Alex",
        "google"
      );
      expect(sent.providerMessageId).toBe("<smtp-msg-1@heuristic>");
      expect(createTransportMock).toHaveBeenCalledWith(
        expect.objectContaining({
          host: "smtp.example.com",
          port: 587,
          secure: false,
          auth: { user: "noreply@example.com", pass: "app-password" },
        })
      );
      expect(sendMailMock).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "athlete@example.com",
          subject: expect.stringContaining("Google sign-in confirmed"),
          html: expect.stringContaining("Alex"),
        })
      );
    } finally {
      ENV.authEmailMode = origEmailMode;
      ENV.smtpHost = origHost;
      ENV.smtpPort = origPort;
      ENV.smtpSecure = origSecure;
      ENV.smtpUser = origUser;
      ENV.smtpPass = origPass;
      ENV.smtpFrom = origFrom;
    }
  });

  it("throws a clear error when AUTH_EMAIL_MODE=smtp is missing SMTP credentials", () => {
    const origEmailMode = ENV.authEmailMode;
    const origHost = ENV.smtpHost;
    ENV.authEmailMode = "smtp";
    ENV.smtpHost = "";
    try {
      expect(() => getEmailProvider()).toThrow("SMTP credentials");
    } finally {
      ENV.authEmailMode = origEmailMode;
      ENV.smtpHost = origHost;
    }
  });
});
