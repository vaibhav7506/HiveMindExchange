export class CustomError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message = "Unauthorized") {
    super(401, message);
  }
}

export class NotFoundError extends CustomError {
  constructor(message = "Not Found") {
    super(404, message);
  }
}

export class BadRequestError extends CustomError {
  constructor(message = "Bad Request") {
    super(400, message);
  }
}

export class InsufficientBalanceError extends CustomError {
  constructor(message = "Insufficient USD balance") {
    super(403, message);
  }
}

export class InsufficientPositionError extends CustomError {
  constructor(message = "Insufficient position balance") {
    super(403, message);
  }
}

export class ConflictError extends CustomError {
  constructor(message = "Conflict occurred") {
    super(409, message);
  }
}
