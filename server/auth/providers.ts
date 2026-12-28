import nodemailer from "nodemailer";
import { ENV } from "../_core/env";

export type OtpMessage = { to: string; code: string; expiresInMinutes: number };
export type EmailMessage = { to: string; subject: string; html: string };

export interface OtpProvider {
  send(message: OtpMessage): Promise<{ providerMessageId: string }>;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<{ providerMessageId: string }>;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOtpEmailHtml(
  code: string,
  purpose: "verification" | "password_reset"
) {
  const safeCode = escapeHtml(code);
  const heading =
    purpose === "verification"
      ? "Verify your KINETIQ account"
      : "Reset your KINETIQ password";
  const bodyCopy =
    purpose === "verification"
      ? "Use the 6-digit verification code below to confirm your email address and finish creating your account."
      : "Use the 6-digit code below to reset your password. If you did not request this, you can safely ignore this email.";

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#0b0c0e;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f4f4f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#17191e;border:1px solid #2b2f38;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:28px 28px 8px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#c6ff38;">KINETIQ</div>
          <h1 style="margin:12px 0 0;font-size:22px;line-height:1.25;color:#f4f4f5;">${heading}</h1>
          <p style="margin:12px 0 0;font-size:14px;line-height:1.55;color:#a1a1aa;">${bodyCopy}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 28px;">
          <div style="background:#111215;border:1px solid rgba(198,255,56,0.35);border-radius:12px;padding:18px;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.24em;color:#c6ff38;">
            ${safeCode}
          </div>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#a1a1aa;">
            This code expires in 10 minutes. Never share your verification code with anyone.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildWelcomeEmailHtml(
  name: string,
  method: "email" | "google"
) {
  const safeName = escapeHtml(name.trim() || "Athlete");
  const confirmationCopy =
    method === "google"
      ? "Your Google account has been connected to KINETIQ and you are signed in."
      : "Your email address is verified and your KINETIQ account is now active.";

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#0b0c0e;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f4f4f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#17191e;border:1px solid #2b2f38;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:28px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#c6ff38;">KINETIQ</div>
          <h1 style="margin:12px 0 0;font-size:22px;line-height:1.25;color:#f4f4f5;">Welcome to KINETIQ, ${safeName}</h1>
          <p style="margin:12px 0 0;font-size:14px;line-height:1.55;color:#a1a1aa;">${confirmationCopy}</p>
          <p style="margin:14px 0 0;font-size:14px;line-height:1.55;color:#d4d4d8;">
            Set your recovery baseline, equipment toggles, and training goal to receive adaptive daily workouts with interval timers, rapid set logging, and progress analytics.
          </p>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#a1a1aa;">
            If you did not authorize this account activity, please update your password or contact support.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

class MockOtpProvider implements OtpProvider {
  async send(message: OtpMessage) {
    if (!ENV.isProduction) {
      console.info(
        `[Auth Mock OTP] Delivery requested for ${message.to}; verification remains server-side.`
      );
    }
    return { providerMessageId: `mock_otp_${Date.now()}` };
  }
}

class MockEmailProvider implements EmailProvider {
  async send(message: EmailMessage) {
    if (!ENV.isProduction) {
      console.info(
        `[Auth Mock Email] Delivery requested for ${message.to}: ${message.subject}`
      );
    }
    return { providerMessageId: `mock_email_${Date.now()}` };
  }
}

class SmtpEmailProvider implements EmailProvider {
  async send(message: EmailMessage) {
    const port =
      Number.isFinite(ENV.smtpPort) && ENV.smtpPort > 0 ? ENV.smtpPort : 587;
    const secure = Boolean(ENV.smtpSecure || port === 465);
    const transporter = nodemailer.createTransport({
      host: ENV.smtpHost,
      port,
      secure,
      auth: {
        user: ENV.smtpUser,
        pass: ENV.smtpPass,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
    });
    const fromAddress = ENV.smtpFrom || ENV.smtpUser;
    const info = await transporter.sendMail({
      from: fromAddress.includes("<")
        ? fromAddress
        : `KINETIQ <${fromAddress}>`,
      to: message.to,
      subject: message.subject,
      html: message.html,
    });
    return { providerMessageId: info.messageId || `smtp_${Date.now()}` };
  }
}

class TwilioOtpProvider implements OtpProvider {
  async send(message: OtpMessage) {
    const body = new URLSearchParams({
      To: message.to,
      From: ENV.twilioPhoneNumber,
      Body: `Your KINETIQ verification code is ${message.code}. It expires in ${message.expiresInMinutes} minutes.`,
    });
    const credentials = Buffer.from(
      `${ENV.twilioAccountSid}:${ENV.twilioAuthToken}`
    ).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${ENV.twilioAccountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    if (!response.ok) {
      let providerCode: number | undefined;
      try {
        const details = (await response.json()) as { code?: number | string };
        providerCode =
          details.code === undefined ? undefined : Number(details.code);
      } catch {
        // Keep provider response bodies out of application errors and logs.
      }
      if (providerCode === 21211 || providerCode === 21614) {
        throw new Error(
          "This phone number is not reachable by SMS. Use a valid mobile number with its country code."
        );
      }
      if (providerCode === 21606 || providerCode === 21212) {
        throw new Error(
          "SMS delivery is not available from the configured sender. Please contact support."
        );
      }
      if (providerCode === 21608) {
        throw new Error(
          "This destination is not verified for the current SMS account. Verify it in Twilio or use a production sender."
        );
      }
      if (providerCode === 21610) {
        throw new Error(
          "This number has opted out of SMS messages. Use a different mobile number."
        );
      }
      if (providerCode === 30006) {
        throw new Error(
          "This number cannot receive text messages. Use a mobile number with its country code."
        );
      }
      if (providerCode === 30007) {
        throw new Error(
          "The carrier blocked this message. Check the number and try again later."
        );
      }
      if (providerCode === 21408 || providerCode === 20003) {
        throw new Error(
          "SMS service configuration needs attention. Please contact support."
        );
      }
      throw new Error(
        "SMS service rejected the request. Check the number in international format and try again."
      );
    }
    const result = (await response.json()) as { sid: string };
    return { providerMessageId: result.sid };
  }
}

class ResendEmailProvider implements EmailProvider {
  async send(message: EmailMessage) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ENV.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: ENV.resendFromEmail,
        to: [message.to],
        subject: message.subject,
        html: message.html,
      }),
    });
    if (!response.ok)
      throw new Error(`Resend delivery failed with status ${response.status}`);
    const result = (await response.json()) as { id: string };
    return { providerMessageId: result.id };
  }
}

export function getOtpProvider(): OtpProvider {
  const configured =
    ENV.authMode === "production" &&
    ENV.authOtpMode === "production" &&
    ENV.twilioAccountSid &&
    ENV.twilioAuthToken &&
    ENV.twilioPhoneNumber;
  if (configured) return new TwilioOtpProvider();
  if (ENV.isProduction)
    throw new Error(
      "Twilio credentials are required for production phone verification (mock OTP is disabled in production)"
    );
  return new MockOtpProvider();
}

export function getEmailProvider(): EmailProvider {
  const mode = ENV.authEmailMode.trim().toLowerCase();
  const hasSmtp = Boolean(ENV.smtpHost && ENV.smtpUser && ENV.smtpPass);
  const hasResend = Boolean(ENV.resendApiKey && ENV.resendFromEmail);

  if (mode === "mock") {
    if (ENV.isProduction) {
      throw new Error("Mock email provider is disabled in production");
    }
    return new MockEmailProvider();
  }
  if (mode === "smtp") {
    if (!hasSmtp) {
      throw new Error(
        "SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are required when AUTH_EMAIL_MODE=smtp"
      );
    }
    return new SmtpEmailProvider();
  }
  if (mode === "resend") {
    if (!hasResend) {
      throw new Error(
        "Resend credentials (RESEND_API_KEY, RESEND_FROM_EMAIL) are required when AUTH_EMAIL_MODE=resend"
      );
    }
    return new ResendEmailProvider();
  }
  if (ENV.authMode === "production" && mode === "production") {
    if (hasSmtp) return new SmtpEmailProvider();
    if (hasResend) return new ResendEmailProvider();
  }
  if (mode === "" && hasSmtp) {
    return new SmtpEmailProvider();
  }
  if (ENV.isProduction) {
    throw new Error(
      "SMTP or Resend credentials are required for production email delivery (mock email is disabled in production)"
    );
  }
  return new MockEmailProvider();
}

export async function sendWelcomeConfirmationEmail(
  to: string,
  name: string,
  method: "email" | "google"
) {
  const normalizedEmail = to.trim().toLowerCase();
  const subject =
    method === "google"
      ? "Welcome to KINETIQ — Google sign-in confirmed"
      : "Welcome to KINETIQ — your account is confirmed";
  return getEmailProvider().send({
    to: normalizedEmail,
    subject,
    html: buildWelcomeEmailHtml(name, method),
  });
}
