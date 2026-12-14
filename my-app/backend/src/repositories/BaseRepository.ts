import { Prisma, PrismaClient } from "@prisma/client";
import { AppError, ConflictError, InternalError, NotFoundError } from "../errors/AppError";

export class BaseRepository {
    constructor(protected readonly prisma: PrismaClient) {}

    /** One place for try/catch + Prisma error translation (was copy-pasted per method). */
    protected async run<T>(context: string, fn: () => Promise<T>): Promise<T> {
        try {
          return await fn();
        } catch (error) {
          if (error instanceof AppError) throw error;
          if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === "P2002") throw new ConflictError("Resource already exists.");
            if (error.code === "P2025") throw new NotFoundError("Resource not found.");
          }
          // Log code/message only: never the query payload (it may contain PII/secrets).
          console.error(`[${this.constructor.name}.${context}]`, error instanceof Error ? error.message : "unknown error");
          throw new InternalError();
        }
      }
}
