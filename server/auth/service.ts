import crypto from "node:crypto";
import { promisify } from "node:util";
import { ENV } from "../_core/env";
import { checkRateLimit } from "../rateLimit";
import {
  consumeAuthChallenge,
  createAuthChallenge,
  createLocalUser,
  getLatestActiveChallenge,
  getUserByEmail,
  getUserById,
  getUserByPhone,
  incrementAuthChallengeAttempts,
  invalidateAuthChallenge,
  markUserEmailVerified,
  markUserPhoneVerified,
  updateUserPassword,
  upsertUserProfile,
} from "../db";
import {
  buildOtpEmailHtml,
  getEmailProvider,
  getOtpProvider,
  sendWelcomeConfirmationEmail,
} from "./providers";

const scrypt = promisify(crypto.scrypt);
const CHALLENGE_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_WINDOW_MS = 60 * 1000;
const MAX_CHALLENGE_ATTEMPTS = 5;

export const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character.";

export function isStrongPassword(password: string) {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

export function assertStrongPassword(password: string) {
  if (!isStrongPassword(password)) {
    throw new Error(PASSWORD_POLICY_MESSAGE);
  }
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string) {
  return phone.trim().replace(/[\s()-]/g, "");
}

function assertValidPhone(phone: string) {
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error(
      "Enter a valid mobile number with the country code, for example +14155552671."
    );
  }
}

// OWASP scrypt parameters (N=2^17, r=8, p=1) stored inline for future migration.
const SCRYPT_N = 131072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options?: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options ?? {}, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(password: string, encodedHash: string) {
  if (encodedHash.startsWith("scrypt$")) {
    const parts = encodedHash.split("$");
    if (parts.length !== 6) return false;
    const [, nStr, rStr, pStr, salt, storedHex] = parts;
    const N = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || !salt || !storedHex) {
      return false;
    }
    const stored = Buffer.from(storedHex, "hex");
    const derivedKey = await scryptAsync(password, salt, stored.length, {
      N,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
    return (
      stored.length === derivedKey.length &&
      crypto.timingSafeEqual(stored, derivedKey)
    );
  }
  const [salt, storedHex] = encodedHash.split(":");
  if (!salt || !storedHex) return false;
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  const stored = Buffer.from(storedHex, "hex");
  return (
    stored.length === derivedKey.length &&
    crypto.timingSafeEqual(stored, derivedKey)
  );
}

function createChallengeCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashChallenge(code: string) {
  const key = ENV.cookieSecret || "dev-only-otp-hmac-key";
  return crypto.createHmac("sha256", key).update(code).digest("hex");
}

async function assertResendAllowed(
  identifier: string,
  purpose: "phone_login" | "email_verification" | "password_reset"
) {
  const active = await getLatestActiveChallenge(identifier, purpose);
  if (active && Date.now() - active.sentAt.getTime() < OTP_RESEND_WINDOW_MS) {
    throw new Error("Please wait before requesting another verification code");
  }
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  birthDate?: string;
  deliveryMethod?: "email" | "phone";
}) {
  const normalizedEmail = normalizeEmail(input.email);
  const normalizedPhone = input.phone ? normalizePhone(input.phone) : undefined;
  if (normalizedPhone) {
    assertValidPhone(normalizedPhone);
  }
  assertStrongPassword(input.password);
  if (await getUserByEmail(normalizedEmail)) {
    throw new Error(
      "Unable to complete registration with this email. If you already have an account, sign in or reset your password."
    );
  }
  if (normalizedPhone && (await getUserByPhone(normalizedPhone))) {
    throw new Error(
      "Unable to complete registration with this phone number. Try signing in instead."
    );
  }

  let parsedBirthDate: Date | null = null;
  if (input.birthDate) {
    const candidate = new Date(input.birthDate);
    if (Number.isNaN(candidate.getTime()) || candidate >= new Date()) {
      throw new Error("Birthdate must be a valid date in the past");
    }
    parsedBirthDate = candidate;
  }

  const user = await createLocalUser({
    name: input.fullName.trim(),
    email: normalizedEmail,
    phoneNumber: normalizedPhone ?? null,
    passwordHash: await hashPassword(input.password),
    loginMethod: "email",
    emailVerifiedAt: null,
  });

  await upsertUserProfile(user.id, {
    onboardingStep: 0,
    onboardingCompleted: 0,
    birthDate: parsedBirthDate,
  });

  if (input.deliveryMethod === "phone" && normalizedPhone) {
    await requestPhoneOtp(normalizedPhone);
  } else {
    await requestEmailVerification(normalizedEmail, user.id);
  }

  return user;
}

export async function signInWithEmail(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const limit = checkRateLimit(`login:${normalizedEmail}`, 8, 15 * 60_000);
  if (!limit.allowed) {
    throw new Error(
      `Too many sign-in attempts. Try again in ${limit.retryAfterSec} seconds.`
    );
  }
  const user = await getUserByEmail(normalizedEmail);
  if (
    !user?.passwordHash ||
    !(await verifyPassword(password, user.passwordHash))
  ) {
    throw new Error("Invalid email or password");
  }
  return user;
}

export async function changeUserPassword(
  userId: number,
  currentPassword: string,
  newPassword: string
) {
  assertStrongPassword(newPassword);
  const user = await getUserById(userId);
  if (!user) throw new Error("Account not found");
  if (user.passwordHash) {
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) throw new Error("Current password is incorrect");
  }
  await updateUserPassword(userId, await hashPassword(newPassword));
  return { success: true } as const;
}

export async function requestEmailVerification(email: string, userId?: number) {
  const normalizedEmail = normalizeEmail(email);
  await assertResendAllowed(normalizedEmail, "email_verification");
  const code = createChallengeCode();
  await createAuthChallenge({
    userId: userId ?? null,
    identifier: normalizedEmail,
    channel: "email",
    purpose: "email_verification",
    challengeHash: hashChallenge(code),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
  await getEmailProvider().send({
    to: normalizedEmail,
    subject: "Verify your KINETIQ account",
    html: buildOtpEmailHtml(code, "verification"),
  });
}

export async function verifyEmailCode(email: string, code: string) {
  const normalizedEmail = normalizeEmail(email);
  const challenge = await getLatestActiveChallenge(
    normalizedEmail,
    "email_verification"
  );
  if (!challenge || challenge.attemptCount >= MAX_CHALLENGE_ATTEMPTS)
    throw new Error("Verification code is invalid or expired");
  if (hashChallenge(code) !== challenge.challengeHash) {
    await incrementAuthChallengeAttempts(challenge.id);
    throw new Error("Verification code is invalid or expired");
  }
  await consumeAuthChallenge(challenge.id);
  const user = await getUserByEmail(normalizedEmail);
  if (!user) throw new Error("Email account not found");
  await markUserEmailVerified(user.id);
  const verifiedUser = await getUserByEmail(normalizedEmail);
  if (verifiedUser?.email) {
    try {
      await sendWelcomeConfirmationEmail(
        verifiedUser.email,
        verifiedUser.name || "Athlete",
        "email"
      );
    } catch (mailError) {
      console.warn(
        "[Auth Email] Account confirmation email failed:",
        mailError instanceof Error ? mailError.message : "unknown error"
      );
    }
  }
  return verifiedUser;
}

export async function requestPhoneOtp(phone: string) {
  const normalizedPhone = normalizePhone(phone);
  assertValidPhone(normalizedPhone);
  await assertResendAllowed(normalizedPhone, "phone_login");
  const existing = await getUserByPhone(normalizedPhone);
  const user =
    existing ??
    (await createLocalUser({
      phoneNumber: normalizedPhone,
      loginMethod: "phone",
    }));
  const code = createChallengeCode();
  await createAuthChallenge({
    userId: user.id,
    identifier: normalizedPhone,
    channel: "phone",
    purpose: "phone_login",
    challengeHash: hashChallenge(code),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
  const challenge = await getLatestActiveChallenge(
    normalizedPhone,
    "phone_login"
  );
  try {
    await getOtpProvider().send({
      to: normalizedPhone,
      code,
      expiresInMinutes: 10,
    });
  } catch (error) {
    if (challenge) await invalidateAuthChallenge(challenge.id);
    throw error;
  }
  return { userId: user.id };
}

export async function requestPasswordReset(email: string) {
  const normalizedEmail = normalizeEmail(email);
  const user = await getUserByEmail(normalizedEmail);
  if (!user) return;
  await assertResendAllowed(normalizedEmail, "password_reset");
  const code = createChallengeCode();
  await createAuthChallenge({
    userId: user.id,
    identifier: normalizedEmail,
    channel: "email",
    purpose: "password_reset",
    challengeHash: hashChallenge(code),
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
  });
  await getEmailProvider().send({
    to: normalizedEmail,
    subject: "Reset your KINETIQ password",
    html: buildOtpEmailHtml(code, "password_reset"),
  });
}

export async function resetPassword(
  email: string,
  code: string,
  password: string
) {
  assertStrongPassword(password);
  const normalizedEmail = normalizeEmail(email);
  const challenge = await getLatestActiveChallenge(
    normalizedEmail,
    "password_reset"
  );
  if (!challenge || challenge.attemptCount >= MAX_CHALLENGE_ATTEMPTS)
    throw new Error("Password reset code is invalid or expired");
  if (hashChallenge(code) !== challenge.challengeHash) {
    await incrementAuthChallengeAttempts(challenge.id);
    throw new Error("Password reset code is invalid or expired");
  }
  const user = await getUserByEmail(normalizedEmail);
  if (!user) throw new Error("Password reset code is invalid or expired");
  await consumeAuthChallenge(challenge.id);
  await updateUserPassword(user.id, await hashPassword(password));
  return getUserByEmail(normalizedEmail);
}

export async function verifyPhoneOtp(phone: string, code: string) {
  const normalizedPhone = normalizePhone(phone);
  const challenge = await getLatestActiveChallenge(
    normalizedPhone,
    "phone_login"
  );
  if (!challenge || challenge.attemptCount >= MAX_CHALLENGE_ATTEMPTS)
    throw new Error("Verification code is invalid or expired");
  if (hashChallenge(code) !== challenge.challengeHash) {
    await incrementAuthChallengeAttempts(challenge.id);
    throw new Error("Verification code is invalid or expired");
  }
  await consumeAuthChallenge(challenge.id);
  const user = await getUserByPhone(normalizedPhone);
  if (!user) throw new Error("Phone account not found");
  await markUserPhoneVerified(user.id);
  return user;
}
