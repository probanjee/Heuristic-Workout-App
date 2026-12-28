export type PasswordCriteria = {
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
};

export const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 8 characters and include 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character.";

export function getPasswordCriteria(password: string): PasswordCriteria {
  return {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
}

export function isValidEmail(email: string) {
  return /^\S+@\S+\.\S+$/.test(email.trim());
}

export function isValidPassword(password: string) {
  const criteria = getPasswordCriteria(password);
  return (
    criteria.minLength &&
    criteria.uppercase &&
    criteria.lowercase &&
    criteria.number &&
    criteria.special
  );
}

export function isValidInternationalPhone(phone: string) {
  return /^\+[1-9]\d{7,14}$/.test(phone.trim());
}

export function isValidOtp(otp: string) {
  return /^\d{6}$/.test(otp);
}
