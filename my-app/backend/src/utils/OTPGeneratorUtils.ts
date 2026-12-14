import { createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";

export const OTP_TTL_MINUTES = 15;
export const RESET_TOKEN_TTL_MINUTES = 15;

/** Cryptographically secure 6-digit code (Math.random is predictable). */
export const generateVerificationCode = (): string =>
  randomInt(100_000, 1_000_000).toString();

export const generateExpiryTime = (minutes: number = OTP_TTL_MINUTES): Date =>
  new Date(Date.now() + minutes * 60_000);

/** 256-bit random token for password-reset links. */
export const generateResetToken = (): string => randomBytes(32).toString("hex");

/**
 * Keyed hash (HMAC) so a leaked database can't be used to recover OTPs/tokens.
 * Plain SHA-256 would let an attacker brute-force all 1,000,000 OTPs offline;
 * the server-side key makes that impossible.
 */
export const hashSecret = (value: string): string => {
  const key = process.env.HASH_SECRET;

  if (!key || key.length < 32) {
    throw new Error("HASH_SECRET must be set and at least 32 characters long.");
  }
  return createHmac("sha256", key).update(value).digest("hex");
};

/** Constant-time comparison of two hex digests. */
export const safeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};
