import { isHttpError } from '@immich/sdk';

/** Any failure talking to Immich, normalised so callers never handle SDK errors. */
export class ImmichError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ImmichError';
    this.status = status;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export function toImmichError(error: unknown): ImmichError {
  if (error instanceof ImmichError) return error;
  if (isHttpError(error)) {
    const message = error.data?.message ?? `Immich responded ${error.status}`;
    return new ImmichError(message, error.status, { cause: error });
  }
  const message = error instanceof Error ? error.message : 'Unknown error while calling Immich';
  return new ImmichError(message, null, { cause: error });
}
