/**
 * Typed errors let the controller / error middleware map failures to HTTP
 * status codes without string-matching messages. `isOperational` separates
 * expected failures (bad input) from bugs (which should be logged + alerted).
 */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 500,
    public readonly isOperational: boolean = true,
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input.") { super(message, 400); }
}
export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized.") { super(message, 401); }
}
export class ForbiddenError extends AppError {
  constructor(message = "Forbidden.") { super(message, 403); }
}
export class NotFoundError extends AppError {
  constructor(message = "Not found.") { super(message, 404); }
}
export class ConflictError extends AppError {
  constructor(message = "Conflict.") { super(message, 409); }
}
export class TooManyRequestsError extends AppError {
  constructor(message = "Too many requests.") { super(message, 429); }
}
export class InternalError extends AppError {
  constructor(message = "Something went wrong. Please try again.") { super(message, 500, false); }
}
export class ServiceUnavailableError extends AppError {
  constructor(message = "Service temporarily unavailable.") { super(message, 503); }
}
