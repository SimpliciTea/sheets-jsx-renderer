export class KnownError extends Error {
  details?: Record<string, unknown>;

  constructor(message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "KnownError";
    this.details = details;
  }
}
