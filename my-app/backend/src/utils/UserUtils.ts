const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Anchored (^...$). The original was unanchored, so "ok@x.com<script>" passed.
const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

// Unicode letters, marks, spaces, apostrophe, dot, hyphen. Supports names such as
// "Anjali Sharma", "José", "O'Brien", "Jean-Luc".
const NAME_REGEX = /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u;

const MAX_PASSWORD_BYTES = 72; // bcrypt silently truncates beyond 72 bytes

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const normalizeName = (name: string): string => name.trim().replace(/\s+/g, " ");

export function isValidUUID(uuid: unknown): uuid is string {
  return typeof uuid === "string" && UUID_REGEX.test(uuid);
}

export function isValidEmail(email: unknown): email is string {
  return (
    typeof email === "string" &&
    email.length >= 6 &&
    email.length <= 254 &&
    EMAIL_REGEX.test(email)
  );
}

/**
 * Length-based policy (NIST 800-63B): any characters allowed, 8..72 bytes.
 * The old /^[\w]{8,}/ rejected symbols and spaces, which weakens passwords.
 */
export function isValidPassword(password: unknown): password is string {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES
  );
}

export function isValidName(name: unknown): name is string {
  if (typeof name !== "string") return false;
  const n = normalizeName(name);
  return n.length >= 2 && n.length <= 100 && NAME_REGEX.test(n);
}
