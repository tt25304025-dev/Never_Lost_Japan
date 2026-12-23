import { ZodError } from "zod";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ApiErrorBody } from "../types";

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: ContentfulStatusCode = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

function isAppError(err: unknown): err is AppError {
  return (
    !!err &&
    typeof err === "object" &&
    (err as AppError).name === "AppError" &&
    typeof (err as AppError).code === "string" &&
    typeof (err as AppError).status === "number"
  );
}

export function toErrorBody(
  err: unknown,
  requestId: string,
): { status: ContentfulStatusCode; body: ApiErrorBody } {
  if (err instanceof ZodError || err instanceof SyntaxError || (err instanceof HTTPException && err.status === 400)) {
    return { status: 400, body: { error: { code: "VALIDATION", message: "Invalid request input", requestId } } };
  }
  if (isAppError(err)) {
    return {
      status: err.status,
      body: {
        error: {
          code: err.code,
          message: err.message,
          requestId,
          details: err.details,
        },
      },
    };
  }
  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
        requestId,
      },
    },
  };
}
