import { randomBytes } from "crypto";
import fileTypeChecker from "file-type-checker"
import { cloudinary } from "../config/couldinary";
import {
  AppError, ConflictError, ForbiddenError, InternalError, NotFoundError,
  ServiceUnavailableError, TooManyRequestsError, UnauthorizedError, ValidationError,
} from "../errors/AppError";
import { Mailer } from "../config/mailConfig";
import { githubAccessToken, githubEmailInfo, githubProfileInfo, oAuth2Client } from "../config/oAuthConfig";
import { PasswordEncoder } from "../config/PasswordEncoder";
import {
  AuthUserResponseDTO, IUserResponseDTO, UpdateUserDTO, UpdateUserResponseDTO,
  UserAuthRecordDTO, UserCursorPage, UserProfileResponseDTO, UserResponseDTO,
} from "../models/User";
import { IUserRepository } from "../repositories/IUserRepository";
import { JwtToken } from "../utils/JwtToken";
import {
  RESET_TOKEN_TTL_MINUTES, generateExpiryTime, generateResetToken,
  generateVerificationCode, hashSecret, safeEqual,
} from "../utils/OTPGeneratorUtils";
import {
  isValidEmail, isValidName, isValidPassword, normalizeEmail, normalizeName,
} from "../utils/UserUtils";
import { Response } from "express";

const MAX_OTP_ATTEMPTS = 5;
const OTP_FORMAT = /^\d{6}$/;
const RESET_TOKEN_FORMAT = /^[a-f0-9]{64}$/;
const GENERIC_OTP_ERROR = "Invalid or expired verification code.";
const GENERIC_LOGIN_ERROR = "Invalid email or password.";
const MAX_CURSOR_LENGTH = 64;

export class UserService {
  /** Used to burn the same CPU time when the email doesn't exist (anti timing-enumeration). */
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordEncoder: PasswordEncoder,
    // Injected (with defaults) so they can be mocked in tests.
    private readonly jwtToken: JwtToken = new JwtToken(),
    private readonly mailer: Mailer = new Mailer(),
  ) {
    this.dummyHash = Promise.resolve(this.passwordEncoder.hashing(randomBytes(16).toString("hex")));
  }

  // ------------------------------------------------------------------ helpers

  private toPublicUser(u: UserAuthRecordDTO): UserResponseDTO {
    const { id, name, email, role, status, createdAt, profileImage, refreshToken } = u;
    return { id, name, email, role, status, createdAt, profileImage, refreshToken };
  }

  private issueSession(user: UserResponseDTO): AuthUserResponseDTO {
    // TODO: derive `admin` from user.role once roles are finalised.
    return { user, token: this.jwtToken.generate({ id: user.id, admin: user.role === "USER" ? false : true }) };
  }

  private cleanCursor(cursor: unknown): string | undefined {
      if (cursor === undefined || cursor === null || cursor === "") return undefined;
      if (typeof cursor !== "string" || cursor.length > MAX_CURSOR_LENGTH) {
        throw new ValidationError("Invalid cursor.");
      }
      return cursor;
    }

  /** Side-effect emails must not fail (or slow down) an operation that already succeeded. */
  private notify(label: string, task: Promise<unknown> | undefined): void {
    void Promise.resolve(task).catch((err) =>
      console.error(`[Mail:${label}]`, err instanceof Error ? err.message : "failed"),
    );
  }

  private oauthFailure(provider: string, error: unknown): never {
    if (error instanceof AppError) throw error;
    // Internal/provider messages can leak details: log them, return a generic one.
    console.error(`[${provider} Auth Error]`, error instanceof Error ? error.message : "unknown");
    throw new UnauthorizedError(`${provider} authentication failed.`);
  }

  // ------------------------------------------------------------------ profile

  public async retriveProfile(userId: string): Promise<UserProfileResponseDTO> {
    const user = await this.userRepository.extractData(userId);
    if (!user) throw new NotFoundError("User not found.");
    return user;
  }

  public async updateProfile(data: UpdateUserDTO): Promise<UpdateUserResponseDTO> {
    if (!data.id) throw new UnauthorizedError("Unauthorized user.");

    // Whitelist fields: callers can't smuggle in role/password/etc.
    const patch: UpdateUserDTO = { id: data.id };

    if (data.name !== undefined) {
      if (!isValidName(data.name)) throw new ValidationError("Invalid name.");
      patch.name = normalizeName(data.name);
    }
    if (data.email !== undefined) {
      const email = normalizeEmail(data.email);
      if (!isValidEmail(email)) throw new ValidationError("Invalid email.");
      patch.email = email;
    }
    if (patch.name === undefined && patch.email === undefined) {
      throw new ValidationError("Nothing to update.");
    }

    try {
      return await this.userRepository.update(patch);
    } catch (error) {
      if (error instanceof ConflictError) throw new ConflictError("Email already in use.");
      throw error;
    }
  }

  public async updateProfileImage(userId: string, image: string): Promise<{response: string}> {
      // Strip the data URI prefix (e.g., "data:image/png;base64,") if present
    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

    // Convert the Base64 string into a Buffer for magic-byte validation
    const imageBuffer = Buffer.from(base64Data, "base64");

    // Validate the file type using the Buffer
    const acceptedTypes = ["png", "jpeg"];
    const fileIsValid = fileTypeChecker.validateFileType(imageBuffer, acceptedTypes);

    if (!fileIsValid) {
      throw new ValidationError("Invalid Image extension, accepted only png, jpeg, jpg");
    }

    // Ensure Cloudinary receives a valid data URI string
    const uploadPayload = image.startsWith("data:")
      ? image
      : `data:image/jpeg;base64,${base64Data}`;

    const generateImageUrl = await cloudinary.uploader.upload(uploadPayload, {
      folder: "profile",
    });

    try {
      return await this.userRepository.updateProfileImage(userId, generateImageUrl.secure_url);
    } catch(error) {
      console.log("Upload Error", error.message);
      throw new Error("Server Error")
    }

  }

  public async search(name: string): Promise<UserResponseDTO[]> {
    const query = typeof name === "string" ? name.trim() : "";
    if (query.length < 2 || query.length > 100) {
      throw new ValidationError("Search query must be 2-100 characters.");
    }
    return this.userRepository.findByName(query, 20);
  }

  public async retriveNewUsers(userId: string, lastUserId?: string | null): Promise<UserCursorPage<IUserResponseDTO>> {
    return await this.userRepository.findPage(userId, this.cleanCursor(lastUserId));
  }

  // --------------------------------------------------------------- registration

  public async registerUser(name: string, rawEmail: string, password: string): Promise<{ status: string }> {
    const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");

    if (!isValidName(name)) throw new ValidationError("Invalid name. Please provide a valid name.");
    if (!isValidEmail(email)) throw new ValidationError("Invalid email. Please provide a valid email address.");
    if (!isValidPassword(password)) throw new ValidationError("Invalid password. Use 8-72 characters.");

    if (await this.userRepository.isEmailExists(email)) {
      // Trade-off: explicit message is friendlier but reveals registration; rate-limit this route.
      throw new ConflictError("Email already taken.");
    }

    const [hashedPassword, otp] = [this.passwordEncoder.hashing(password), generateVerificationCode()];

    // The unique index on email is the real guard against two simultaneous sign-ups;
    // the repository maps its violation (P2002) to ConflictError.
    const user = await this.userRepository.create({
      name: normalizeName(name),
      email,
      password: hashedPassword,
      verificationCode: hashSecret(otp), // store the hash, email the raw code
      codeExpiry: generateExpiryTime(),
    });

    const sent = await Promise.resolve(this.mailer.sendCode(email, otp)).catch(() => false);
    if (!sent) {
      // Compensate: otherwise the email is stuck "taken" by an account nobody can verify.
      await this.userRepository.delete(user.id).catch(() => undefined);
      throw new ServiceUnavailableError("Could not send verification email. Please try again.");
    }

    return { status: "OTP sent." };
  }

  public async resendOTP(rawEmail: string): Promise<{ status: string }> {
    const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
    if (!isValidEmail(email)) throw new ValidationError("Invalid email.");

    const user = await this.userRepository.findByEmail(email);
    if (user && !user.is_activated) {
      const otp = generateVerificationCode();
      await this.userRepository.setVerificationCode(email, hashSecret(otp), generateExpiryTime());
      this.notify("resendOTP", this.mailer.sendCode(email, otp));
    }
    // Same response whether or not the account exists.
    return { status: "If the account exists and is unverified, a new code was sent." };
  }

  public async verifyOTP(rawEmail: string, otp: string, res: Response): Promise<AuthUserResponseDTO> {
    const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
    if (!isValidEmail(email) || typeof otp !== "string" || !OTP_FORMAT.test(otp)) {
      throw new ValidationError(GENERIC_OTP_ERROR);
    }

    // Original crashed with a TypeError when the email didn't exist (null.codeExpiry).
    const record = await this.userRepository.findByEmail(email);
    if (!record || !record.verificationCode || !record.codeExpiry || record.codeExpiry.getTime() < Date.now()) {
      throw new ValidationError(GENERIC_OTP_ERROR);
    }

    // Increment BEFORE comparing so parallel guesses can't exceed the limit.
    const attempts = await this.userRepository.incrementOtpAttempts(email);
    if (attempts > MAX_OTP_ATTEMPTS) {
      throw new TooManyRequestsError("Too many attempts. Please request a new code.");
    }

    // Constant-time comparison of hashes (localeCompare is neither constant-time nor meant for secrets).
    if (!safeEqual(hashSecret(otp), record.verificationCode)) {
      throw new ValidationError(GENERIC_OTP_ERROR);
    }

    const user = await this.userRepository.confirmOTP(email, record.verificationCode);
    if (!user) throw new ValidationError(GENERIC_OTP_ERROR);

    const refreshToken = this.jwtToken.refreshToken({id: user.id, admin: user.role === "USER" ? false : true});

    await this.userRepository.updateRefreshToken(user.id, refreshToken);

    this.jwtToken.setRefreshTokenCookie(res, refreshToken)

    this.notify("verifySuccess", this.mailer.sendSuccessMessage(user.email));
    return this.issueSession(user);
  }

  // ---------------------------------------------------------------------- login

  public async validateUser(rawEmail: string, password: string, res: Response): Promise<AuthUserResponseDTO> {
    const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
    if (!isValidEmail(email) || !isValidPassword(password)) {
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }

    const record = await this.userRepository.findByEmail(email);

    // Always run one hash comparison, even for unknown emails, so response time doesn't leak existence.
    const hashToCompare = record?.password ?? (await this.dummyHash);
    const passwordOk = this.passwordEncoder.comparing(password, hashToCompare);

    if (!record || !record.password || !passwordOk) {
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }
    if (!record.is_activated) {
      // Checked after the password so it can't be used to probe which emails exist.
      throw new ForbiddenError("Please verify your email before logging in.");
    }

    const refreshToken = this.jwtToken.refreshToken({id: record.id, admin: record.role === "USER" ? false : true});

    await this.userRepository.updateRefreshToken(record.id, refreshToken);

    this.jwtToken.setRefreshTokenCookie(res, refreshToken);

    // The original returned the raw DB row: password hash + OTP went to the client.
    return this.issueSession(this.toPublicUser(record));
  }

  // -------------------------------------------------------------- password reset

  public async requestForPasswordReset(rawEmail: string): Promise<{ status: string }> {
    const email = normalizeEmail(typeof rawEmail === "string" ? rawEmail : "");
    if (!isValidEmail(email)) throw new ValidationError("Invalid email.");

    const clientUrl = process.env.CLIENT_API_URL;
    if (!clientUrl) {
      console.error("[Config] CLIENT_API_URL is not set");
      throw new InternalError();
    }

    const token = generateResetToken();
    const user = await this.userRepository.setPasswordResetToken(
      email,
      hashSecret(token), // DB stores only the hash
      generateExpiryTime(RESET_TOKEN_TTL_MINUTES),
    );

    if (user) {
      const link = `${clientUrl}/password_reset?token=${token}`;
      this.notify("resetLink", this.mailer.sendResetPasswordLink(user.name, user.email, link));
    }

    // Identical response either way (prevents account enumeration).
    return { status: "If that email is registered, a reset link has been sent." };
  }

  public async resetPassword(token: string, password: string): Promise<{ status: string }> {
    if (typeof token !== "string" || !RESET_TOKEN_FORMAT.test(token)) {
      throw new ValidationError("Invalid or expired reset link.");
    }
    if (!isValidPassword(password)) throw new ValidationError("Invalid password. Use 8-72 characters.");

    const hashedPassword = this.passwordEncoder.hashing(password);
    const user = await this.userRepository.resetPasswordWithToken(hashSecret(token), hashedPassword);
    if (!user) throw new ValidationError("Invalid or expired reset link.");

    this.notify("resetSuccess", this.mailer.sendResetPasswordSuccessMessage(user.name, user.email));
    return { status: "Password reset successful." };
  }

  // ---------------------------------------------------------------------- OAuth

  public async github(code: string): Promise<AuthUserResponseDTO> {
    try {
      const accessToken = await githubAccessToken(code);
      if (!accessToken) throw new UnauthorizedError("GitHub authentication failed.");

      // Independent requests: run in parallel. (Also removed console.log of profile/email PII.)
      const [profile, primaryEmail] = await Promise.all([
        githubProfileInfo(accessToken),
        githubEmailInfo(accessToken),
      ]);

      // Make sure githubEmailInfo returns the primary AND verified email.
      const email = typeof primaryEmail === "string" ? normalizeEmail(primaryEmail) : "";
      if (!isValidEmail(email)) throw new UnauthorizedError("No verified primary email on GitHub account.");

      const name = normalizeName(profile?.name ?? "").slice(0, 100) || email.split("@")[0];

      const user = await this.userRepository.createViaThirdParty({ name, email, method: "github" });
      return this.issueSession(user);
    } catch (error) {
      return this.oauthFailure("GitHub", error);
    }
  }

  public async google(code: string): Promise<AuthUserResponseDTO> {
    try {
      // NOTE: no oAuth2Client.setCredentials(tokens). `oAuth2Client` is a shared singleton,
      // so that call stored one user's tokens globally, a cross-request data race.
      const { tokens } = await oAuth2Client.getToken(code);
      if (!tokens.id_token) throw new UnauthorizedError("Google authentication failed.");

      const ticket = await oAuth2Client.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_API_CLIENT_ID,
      });
      const payload = ticket.getPayload();

      const email = payload?.email ? normalizeEmail(payload.email) : "";
      if (!payload || !isValidEmail(email) || payload.email_verified !== true) {
        throw new UnauthorizedError("Google account email is not verified.");
      }

      const name = normalizeName(payload.name ?? "").slice(0, 100) || email.split("@")[0];

      const user = await this.userRepository.createViaThirdParty({ name, email, method: "google" });
      return this.issueSession(user);
    } catch (error) {
      return this.oauthFailure("Google", error);
    }
  }

  // ---------------------------------------------------------------------- RefreshToken
  public async verifyingUser(token: string, res: Response): Promise<AuthUserResponseDTO> {
    try {
    const payload = this.jwtToken.verifyRefreshToken(token);

    const user = await this.userRepository.findById(payload.id);
    if(!user || user.refreshToken !== token) {
      throw new Error("Invalid token");
    }

    const accessToken = this.jwtToken.generate({id: user.id, admin: user.role === "USER" ? false : true});
    const refreshToken = this.jwtToken.refreshToken({id: user.id, admin: user.role === "USER" ? false : true});

    await this.userRepository.updateRefreshToken(user.id, refreshToken);
    this.jwtToken.setRefreshTokenCookie(res, refreshToken);

    return {token: accessToken, user};
    } catch(err) {
      return this.oauthFailure("RefreshToken", err);
    }
  }

   // ---------------------------------------------------------------------- Logout
   public async logout(token: string, res: Response): Promise<Boolean> {
    try {
      const decoded = this.jwtToken.verifyRefreshToken(token);
      if(decoded?.id) {
        await this.userRepository.updateRefreshToken(decoded.id, null);

        this.jwtToken.removeRefreshToken(res);

        return true;
      }
    } catch(err) {
      return this.oauthFailure("Logout", err);
    }
   }
}
