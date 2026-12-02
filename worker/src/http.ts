// Response helpers. Error bodies match the Rust server: { "error": "message" }.
export class ApiError extends Error {
  constructor(public status: number, message: string, public headers: Record<string, string> = {}) {
    super(message);
  }
}
export const bad = (message: string) => new ApiError(400, message);
export const missing = () => new ApiError(404, 'This record was not found.');

const API_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

export function json(value: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json', ...API_HEADERS, ...headers },
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) return json({ error: error.message }, error.status, error.headers);
  console.error('Unhandled error', error);
  return json({ error: 'Could not save this change. Try again.' }, 500);
}

export function withSecurityHeaders(response: Response): Response {
  const next = new Response(response.body, response);
  for (const [key, value] of Object.entries(API_HEADERS)) next.headers.set(key, value);
  return next;
}

export async function readJson<T>(request: Request, limit = 512 * 1024): Promise<T> {
  const text = await request.text();
  if (text.length > limit) throw new ApiError(413, 'The request is too large.');
  try {
    return JSON.parse(text) as T;
  } catch {
    throw bad('The request body is not valid JSON.');
  }
}
