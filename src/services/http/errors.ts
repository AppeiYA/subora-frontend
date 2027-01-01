export interface FieldDetail {
  field: string;
  message: string;
}

export const RATE_LIMIT_MESSAGE = "Too many attempts, try again later";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly details: FieldDetail[];

  constructor(status: number, message: string, code: string | null = null, details: FieldDetail[] = []) {
    super(status === 429 ? RATE_LIMIT_MESSAGE : message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  fieldError(field: string): string | null {
    return this.details.find((detail) => detail.field === field)?.message ?? null;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!isApiError(error)) return {};
  return Object.fromEntries(error.details.map((detail) => [detail.field, detail.message]));
}
