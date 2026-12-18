import {
  CreateUserDTO,
  IUserResponseDTO,
  ThirdPartyDTO,
  UpdateUserDTO,
  UpdateUserResponseDTO,
  UserAuthRecordDTO,
  UserCursorPage,
  UserProfileResponseDTO,
  UserResponseDTO,
} from "../models/User";

export interface IUserRepository {
  // ---- Reads (all return whitelisted fields only, except findByEmail) ----
  extractData(userId: string): Promise<UserProfileResponseDTO | null>;
  findById(id: string): Promise<UserResponseDTO | null>;
  /** INTERNAL: includes password + OTP hashes. Service must strip before returning. */
  findByEmail(email: string): Promise<UserAuthRecordDTO | null>;
  findByName(name: string, limit?: number): Promise<UserResponseDTO[]>;
  isEmailExists(email: string): Promise<boolean>;
  findPage(userId: string, lastUserId?: string): Promise<UserCursorPage<IUserResponseDTO>>;

  // ---- Writes ----
  create(data: CreateUserDTO): Promise<UserResponseDTO>;
  update(data: UpdateUserDTO): Promise<UpdateUserResponseDTO>;
  delete(id: string): Promise<boolean>;
  createViaThirdParty(data: ThirdPartyDTO): Promise<UserResponseDTO>;
  updateProfileImage(userId: string, image: string): Promise<{ response: string, url: string }>;
  updateRefreshToken(id: string, token: string): Promise<null>;

  // ---- OTP ----
  setVerificationCode(
    email: string,
    codeHash: string,
    expiry: Date,
  ): Promise<void>;
  /** Atomically increments and returns the new attempt count. */
  incrementOtpAttempts(email: string): Promise<number>;
  /** Atomic: succeeds only if hash matches and code is unexpired. Returns null otherwise. */
  confirmOTP(email: string, codeHash: string): Promise<UserResponseDTO | null>;

  // ---- Password reset ----
  /** Returns the user if the email exists, null otherwise. */
  setPasswordResetToken(
    email: string,
    tokenHash: string,
    expiry: Date,
  ): Promise<UserResponseDTO | null>;
  /** Atomic, single-use. Returns null if token is invalid/expired/already used. */
  resetPasswordWithToken(
    tokenHash: string,
    passwordHash: string,
  ): Promise<UserResponseDTO | null>;
}
