import { Prisma } from "@prisma/client";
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
import { IUserRepository } from "./IUserRepository";
import { BaseRepository } from "./BaseRepository";

// Explicit `select`s: never fetch (or accidentally return) columns we don't need.
const PUBLIC_SELECT = {
  id: true, name: true, email: true, role: true, status: true, createdAt: true, profileImage: true, refreshToken: true
} satisfies Prisma.UserSelect;

const AUTH_SELECT = {
  ...PUBLIC_SELECT,
  password: true, is_activated: true, verificationCode: true,
  codeExpiry: true, verificationAttempts: true,
} satisfies Prisma.UserSelect;

const MAX_SEARCH_RESULTS = 50;
const DEFAULT_PAGE_SIZE = 5;

export class UserRepository extends BaseRepository implements IUserRepository  {

  private async paginate(where: Prisma.UserWhereInput, userId: string, cursor: string | undefined, limit: number): Promise<UserCursorPage<IUserResponseDTO>> {
    const take = Math.min(Math.max(limit, 1), MAX_SEARCH_RESULTS);

    const rows = await this.prisma.user.findMany({
      where: {AND: [
        where, {id: {not: userId}},
        {
          FriendRequestSent: {
            none: {
              OR: [{senderId: userId}, {receiverId: userId}],
              isAccepted: true,
            }
          }
        }
      ]},
      select: {...PUBLIC_SELECT, bio: true},
      orderBy: [{createdAt: "desc"}, {id: "desc"}],
      take: take + 1,
      ...(cursor ? {cursor: {id: cursor}, skip: 1}: {})
    });

    const hasMore = rows.length > take;
    const users = hasMore ? rows.slice(0, take): rows;
    return {users, nextCursor: hasMore ? users[users.length - 1].id : null};
  }

  extractData(userId: string): Promise<UserProfileResponseDTO | null> {
    return this.run("extractData", () =>
      this.prisma.user.findUnique({ where: { id: userId }, select: PUBLIC_SELECT }),
    );
  }

  findById(id: string): Promise<UserResponseDTO | null> {
    return this.run("findById", () =>
      this.prisma.user.findUnique({ where: { id }, select: PUBLIC_SELECT }),
    );
  }

  findPage(userId: string, lastUserId?: string, limit = DEFAULT_PAGE_SIZE): Promise<UserCursorPage<IUserResponseDTO>> {
    return this.run("findUserPage", () =>  this.paginate({}, userId, lastUserId, limit));
  }

  findByEmail(email: string): Promise<UserAuthRecordDTO | null> {
    return this.run("findByEmail", () =>
      this.prisma.user.findUnique({ where: { email }, select: AUTH_SELECT }),
    );
  }

  findByName(name: string, limit = 20): Promise<UserResponseDTO[]> {
    return this.run("findByName", () =>
      this.prisma.user.findMany({
        where: { name: { contains: name, mode: "insensitive" } },
        select: PUBLIC_SELECT, // the old version returned every user's password hash here
        orderBy: { name: "asc" },
        take: Math.min(Math.max(limit, 1), MAX_SEARCH_RESULTS),
      }),
    );
  }

  isEmailExists(email: string): Promise<boolean> {
    return this.run("isEmailExists", async () => {
      const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
      return user !== null;
    });
  }

  create(data: CreateUserDTO): Promise<UserResponseDTO> {
    return this.run("create", () =>
      this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          password: data.password,
          is_activated: false,
          verificationCode: data.verificationCode,
          codeExpiry: data.codeExpiry,
          verificationAttempts: 0,
        },
        select: PUBLIC_SELECT,
      }),
    );
  }

  update(data: UpdateUserDTO): Promise<UpdateUserResponseDTO> {
    return this.run("update", async () => {
      const patch: Prisma.UserUpdateInput = {};
      if (data.name !== undefined) patch.name = data.name;
      if (data.email !== undefined) patch.email = data.email;

      const select = { id: true, name: true, email: true } satisfies Prisma.UserSelect;

      if (Object.keys(patch).length === 0) {
        return this.prisma.user.findUniqueOrThrow({ where: { id: data.id }, select });
      }
      // A single UPDATE is already atomic; the old $transaction + 3 branches added nothing.
      return this.prisma.user.update({ where: { id: data.id }, data: patch, select });
    });
  }

  updateRefreshToken(id: string, token: string): Promise<null> {
    return this.run("updateRefreshToken", async () => {
      await this.prisma.user.update({
        where: {
          id,
        },
        data: {
          refreshToken: token
        },
      })

      return null;
    })
  }

  delete(id: string): Promise<boolean> {
    return this.run("delete", async () => {
      const result = await this.prisma.user.deleteMany({ where: { id } });
      return result.count > 0;
    });
  }

  updateProfileImage(userId: string, image: string): Promise<{ response: string; url: string}> {
    return this.run("updateProfile", async () => {
      const payload = await this.prisma.user.update({
        where: { id: userId },
        data: {
          profileImage: {
            create: {
               url: image ,
               userId
            },
          },
        },
        select: {
          profileImage: true,
        }
      });

      return {
        response: "Profile uploaded Successfully",
        url: payload.profileImage.url
      }
    });
  }

  // ------------------------------ OTP ------------------------------

  setVerificationCode(email: string, codeHash: string, expiry: Date): Promise<void> {
    return this.run("setVerificationCode", async () => {
      await this.prisma.user.updateMany({
        where: { email, is_activated: false },
        data: { verificationCode: codeHash, codeExpiry: expiry, verificationAttempts: 0 },
      });
    });
  }

  incrementOtpAttempts(email: string): Promise<number> {
    return this.run("incrementOtpAttempts", async () => {
      const row = await this.prisma.user.update({
        where: { email },
        data: { verificationAttempts: { increment: 1 } },
        select: { verificationAttempts: true },
      });
      return row.verificationAttempts;
    });
  }

  confirmOTP(email: string, codeHash: string): Promise<UserResponseDTO | null> {
    return this.run("confirmOTP", () =>
      this.prisma.$transaction(async (tx) => {
        // Conditional update = compare-and-set. Two parallel requests can't both succeed.
        const { count } = await tx.user.updateMany({
          where: { email, verificationCode: codeHash, codeExpiry: { gt: new Date() } },
          data: {
            verificationCode: null,
            codeExpiry: null,
            verificationAttempts: 0,
            is_activated: true, // the original never activated the account here
          },
        });
        if (count === 0) return null;
        return tx.user.findUnique({ where: { email }, select: PUBLIC_SELECT });
      }),
    );
  }

  // -------------------------- Password reset --------------------------

  setPasswordResetToken(email: string, tokenHash: string, expiry: Date): Promise<UserResponseDTO | null> {
    return this.run("setPasswordResetToken", async () => {
      try {
        return await this.prisma.user.update({
          where: { email },
          data: { passwordResetTokenHash: tokenHash, passwordResetExpiry: expiry },
          select: PUBLIC_SELECT,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null; // unknown email: service answers generically to avoid enumeration
        }
        throw error;
      }
    });
  }

  resetPasswordWithToken(tokenHash: string, passwordHash: string): Promise<UserResponseDTO | null> {
    return this.run("resetPasswordWithToken", () =>
      this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findFirst({
          where: { passwordResetTokenHash: tokenHash, passwordResetExpiry: { gt: new Date() } },
          select: { id: true },
        });
        if (!user) return null;

        // Re-check the token inside the UPDATE so it is strictly single-use under concurrency.
        const { count } = await tx.user.updateMany({
          where: { id: user.id, passwordResetTokenHash: tokenHash, passwordResetExpiry: { gt: new Date() } },
          data: { password: passwordHash, passwordResetTokenHash: null, passwordResetExpiry: null },
        });
        if (count === 0) return null;
        return tx.user.findUnique({ where: { id: user.id }, select: PUBLIC_SELECT });
      }),
    );
  }

  // ---------------------------- OAuth ----------------------------

  createViaThirdParty(data: ThirdPartyDTO): Promise<UserResponseDTO> {
    return this.run("createViaThirdParty", () =>
      this.prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { email: data.email },
          select: { id: true, is_activated: true },
        });

        if (!existing) {
          return tx.user.create({
            data: { name: data.name, email: data.email, auth_method: data.method, is_activated: true },
            select: PUBLIC_SELECT,
          });
        }

        if (!existing.is_activated) {
          // Pre-hijack defence: someone may have registered this email with a password
          // they know but never proved they own it. The provider just verified the real
          // owner, so wipe the attacker-set credentials before handing over the account.
          return tx.user.update({
            where: { id: existing.id },
            data: {
              password: null, verificationCode: null, codeExpiry: null,
              verificationAttempts: 0, is_activated: true, auth_method: data.method,
            },
            select: PUBLIC_SELECT,
          });
        }

        return tx.user.findUniqueOrThrow({ where: { id: existing.id }, select: PUBLIC_SELECT });
      }),
    );
  }
}
