export type ConvertErrorCode =
  | "invalid-url"
  | "blocked"
  | "timeout"
  | "too-large"
  | "bad-status"
  | "not-html"
  | "fetch-failed"
  | "no-content";

export class ConvertError extends Error {
  constructor(readonly code: ConvertErrorCode) {
    super(code);
    this.name = "ConvertError";
  }
}
