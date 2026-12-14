import jwt, { SignOptions } from "jsonwebtoken";
import { UnauthorizedError } from "../errors/AppError";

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

  constructor(
    secret: string | undefined = process.env.JWT_SECRET,
    expiresIn: string = process.env.JWT_EXPIRES_IN ?? "1h",
  ) {
    // Fail fast at startup instead of silently signing with a public default.
    if (!secret || secret.length < 32) {
      throw new Error("JWT_SECRET must be set and at least 32 characters long.");
    }
    this.secret = secret;
    this.expiresIn = expiresIn as SignOptions["expiresIn"];
  }

  generate(payload: TokenPayload): string {
    return jwt.sign({ id: payload.id, admin: payload.admin }, this.secret, {
      algorithm: JwtToken.ALGORITHM,
      expiresIn: this.expiresIn,
      issuer: JwtToken.ISSUER,
      audience: JwtToken.AUDIENCE,
    });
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
}
