export class RequestError extends Error {
  constructor(
    readonly status: number,
    code: string,
  ) {
    super(code);
  }
}
