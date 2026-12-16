import jwt, { SignOptions } from "jsonwebtoken";
import { UnauthorizedError } from "../errors/AppError";
import { Response } from "express";

export interface TokenPayload {
  id: string;
  admin: boolean;
}

export class JwtToken {
  private static readonly ALGORITHM = "HS256" as const;
  private static readonly ISSUER = "your-app-api";
  private static readonly AUDIENCE = "your-app-client";

  private readonly secret: string;
  private readonly expiresIn: SignOptions["expiresIn"];
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: SignOptions["expiresIn"];

  constructor(
    secret: string | undefined = process.env.JWT_SECRET,
    expiresIn: string = process.env.JWT_EXPIRES_IN ?? "1h",
    refreshSecret: string | undefined = process.env.REFRESH_TOKEN,
    refreshExpiresIn: string = process.env.REFRESH_EXPIRES_IN ?? "7d"
  ) {
    // Fail fast at startup instead of silently signing with a public default.
    if (!secret || secret.length < 32) {
      throw new Error("JWT_SECRET must be set and at least 32 characters long.");
    }
    this.secret = secret;
    this.expiresIn = expiresIn as SignOptions["expiresIn"];
    this.refreshSecret = refreshSecret;
    this.refreshExpiresIn = refreshExpiresIn as SignOptions["expiresIn"];
  }

  generate(payload: TokenPayload): string {
    return jwt.sign({ id: payload.id, admin: payload.admin }, this.secret, {
      algorithm: JwtToken.ALGORITHM,
      expiresIn: this.expiresIn,
      issuer: JwtToken.ISSUER,
      audience: JwtToken.AUDIENCE,
    });
  }

  refreshToken(payload: TokenPayload): string {
    return jwt.sign({
      id: payload.id, admin: payload.admin
    }, this.refreshSecret, {
      algorithm: JwtToken.ALGORITHM,
      expiresIn: this.refreshExpiresIn,
      issuer: JwtToken.ISSUER,
      audience: JwtToken.AUDIENCE,
    })
  }

  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: [JwtToken.ALGORITHM], // pin algorithm: blocks "alg: none" / downgrade tricks
        issuer: JwtToken.ISSUER,
        audience: JwtToken.AUDIENCE,
      });

      if (typeof decoded === "string" || typeof decoded.id !== "string") {
        throw new Error("Malformed payload");
      }
      return { id: decoded.id, admin: decoded.admin === true };
    } catch {
      throw new UnauthorizedError("Invalid or expired token.");
    }
  }

  setRefreshTokenCookie(res: Response, token: string) {
    res.cookie('refreshToken', token, {
      httpOnly: true, // Prevents XSS access
      secure: process.env.NODE_ENV === "PRODUCTION", // HTTPS only
      sameSite: process.env.NODE_ENV === "PRODUCTION" ? "none" : "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    })
  }

  verifyRefreshToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.refreshSecret, {
        algorithms: [JwtToken.ALGORITHM],
        issuer: JwtToken.ISSUER,
        audience: JwtToken.AUDIENCE
      })

      if(typeof decoded === "string" || typeof decoded.id !== "string") {
        throw new Error("Malformed payload");
      }

      return {id: decoded.id, admin: decoded.admin === true};
    } catch {
      throw new UnauthorizedError("Invalid or expired token.")
    }
  }

  removeRefreshToken(res: Response) {
    try {
      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: process.env.NODE_ENV === "PRODUCTION",
        sameSite: process.env.NODE_ENV === "PRODUCTION" ? 'none' : 'lax'
      })
    } catch {
      throw new UnauthorizedError("Unauthorized access");
    }
  }
}
