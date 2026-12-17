// An error that is safe to show the user. Anything else becomes a generic 500.
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly code?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const notFound = (what = 'Not found') => new HttpError(404, what, 'not_found');

// Google, Stripe or the email service didn't do what was asked. Never 502 or 504: Cloudflare, in
// front of every server, swaps those for its own error page, so the browser loses the message and
// shows "Could not reach the server". A 503 from the app reaches the browser as sent.
export const OUTSIDE_SERVICE_FAILED = 503;
