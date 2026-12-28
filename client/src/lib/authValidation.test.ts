import { describe, expect, it } from "vitest";
import {
  getPasswordCriteria,
  isValidEmail,
  isValidInternationalPhone,
  isValidOtp,
  isValidPassword,
} from "./authValidation";

describe("authentication validation", () => {
  it("accepts valid email and strong password input", () => {
    expect(isValidEmail("athlete@example.com")).toBe(true);
    expect(isValidPassword("StrongPass1!")).toBe(true);
    expect(getPasswordCriteria("StrongPass1!")).toEqual({
      minLength: true,
      uppercase: true,
      lowercase: true,
      number: true,
      special: true,
    });
  });

  it("rejects malformed email and passwords missing any required class", () => {
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidPassword("Sh1!")).toBe(false);
    expect(isValidPassword("strongpass1!")).toBe(false);
    expect(isValidPassword("STRONGPASS1!")).toBe(false);
    expect(isValidPassword("StrongPass!!")).toBe(false);
    expect(isValidPassword("StrongPass12")).toBe(false);
  });

  it("requires international phone format and exactly six OTP digits", () => {
    expect(isValidInternationalPhone("+14155552671")).toBe(true);
    expect(isValidInternationalPhone("4155552671")).toBe(false);
    expect(isValidOtp("123456")).toBe(true);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("12345a")).toBe(false);
  });
});
