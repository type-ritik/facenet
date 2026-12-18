import { IImages, ImageResponseDTO } from "./Images";

// Core database entity shape
export interface IUser {
  id: string;
  name: string;
  email: string;
  password: string | null; // null for OAuth-only accounts
  role: string | null;
  status: string | null;
  is_activated: boolean;
  auth_method: string | null;
  verificationCode: string | null; // stores an HMAC hash, never the raw OTP
  codeExpiry: Date | null;
  verificationAttempts: number;
  passwordResetTokenHash: string | null;
  passwordResetExpiry: Date | null;
  profileImageId: string | null;
  profileImage: ImageResponseDTO | null; // was non-nullable although profileImageId is nullable
  createdAt: Date;
  refreshToken: string | null;
}

/**
 * Responses are WHITELISTS (Pick), not blacklists (Omit). With Omit, every new
 * sensitive column added to IUser leaks to clients by default; with Pick it
 * stays private until someone deliberately exposes it.
 */
export type UserResponseDTO = Pick<
  IUser,
  "id" | "name" | "email" | "role" | "status" | "createdAt" | "profileImage" | "refreshToken"
>;

export type IUserResponseDTO = Pick<IUser,  "id" | "name" | "email" | "role" | "status" | "createdAt" | "profileImage"
>;

export type UserProfileResponseDTO = UserResponseDTO;

/** INTERNAL ONLY: contains the password hash and OTP hash. Never send to clients. */
export type UserAuthRecordDTO = Pick<
  IUser,
  | "id" | "name" | "email" | "password" | "role" | "status" | "is_activated"
  | "verificationCode" | "codeExpiry" | "verificationAttempts" | "createdAt" | "profileImage" | "refreshToken"
>;
/** @deprecated kept for backwards compatibility */
export type UserOTPResponseDTO = UserAuthRecordDTO;

export type CreateUserDTO = {
  name: string;
  email: string;
  password: string; // already hashed
  verificationCode: string; // already hashed
  codeExpiry: Date;
};

/** Input for profile updates: fields are genuinely optional. */
export type UpdateUserDTO = {
  id: string;
  name?: string;
  email?: string;
};

export type UpdateUserResponseDTO = {
  id: string;
  name: string;
  email: string;
};

export type UserStatusResponseDTO = {
  id: string;
  status: string;
};

export type AuthUserResponseDTO = {
  user: UserResponseDTO;
  token: string;
};

export type ThirdPartyDTO = {
  name: string;
  email: string;
  method: "github" | "google";
};

export type UserCursorPage<T> = {
  users: T[];
  nextCursor: string | null; // null = no more pages (was typed `string`, but returned null)
};

export const USER_SELECT = {
  id: true,
  name: true,
}
