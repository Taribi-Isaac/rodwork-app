export class ApiError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export class ApiRateLimitError extends ApiError {
  readonly retryAfter: number;

  constructor(retryAfter: number = 60) {
    super(
      `Too many attempts. Please wait ${retryAfter} seconds before trying again.`,
      'too_many_requests',
    );
    this.name = 'ApiRateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class ApiValidationError extends ApiError {
  constructor(
    message: string,
    code: string = 'validation_error',
  ) {
    super(message, code);
    this.name = 'ApiValidationError';
  }
}

export class ApiAuthError extends ApiError {
  readonly attemptsRemaining?: number;

  constructor(
    message: string,
    attemptsRemaining?: number,
    code: string = 'auth_error',
  ) {
    super(message, code);
    this.name = 'ApiAuthError';
    this.attemptsRemaining = attemptsRemaining;
  }
}

export class ApiNetworkError extends ApiError {
  constructor(
    message: string = "Couldn't connect. Check your internet and try again.",
  ) {
    super(message, 'network_error');
    this.name = 'ApiNetworkError';
  }
}
