export type AppError =
  | { kind: 'not_found'; resource: string }
  | { kind: 'forbidden' }
  | { kind: 'validation'; issues: string[] }
  | { kind: 'mail_not_configured' }
  | { kind: 'provider'; provider: string; status: number }
  | { kind: 'store_not_configured'; store: string };

export class HttpError extends Error {
  readonly status: number;
  readonly clientMessage: string;

  constructor(status: number, clientMessage: string) {
    super(clientMessage);
    this.status = status;
    this.clientMessage = clientMessage;
  }
}

export function validationError(issues: string[]): HttpError {
  return new HttpError(400, issues[0] ?? 'Invalid request.');
}

export function toClientMessage(error: AppError): { status: number; message: string } {
  switch (error.kind) {
    case 'not_found':
      return { status: 404, message: `${error.resource} not found.` };
    case 'forbidden':
      return { status: 403, message: 'Admin access required.' };
    case 'validation':
      return { status: 400, message: error.issues[0] ?? 'Invalid request.' };
    case 'mail_not_configured':
      return { status: 503, message: 'Mail is not configured.' };
    case 'provider':
      return { status: 502, message: 'Mail provider rejected the message.' };
    case 'store_not_configured':
      return { status: 503, message: `${error.store} store not configured.` };
  }
}
