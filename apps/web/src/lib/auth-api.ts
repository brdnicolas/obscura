export class AuthError extends Error {
  readonly reason: 'invalid' | 'tooMany' | 'unknown';

  constructor(reason: AuthError['reason']) {
    super(reason);
    this.reason = reason;
  }
}

export async function getSession(): Promise<{ authenticated: boolean }> {
  const res = await fetch('/auth/session', { credentials: 'same-origin' });
  if (!res.ok) throw new AuthError('unknown');
  return res.json();
}

export async function login(password: string): Promise<void> {
  const res = await fetch('/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (res.ok) return;
  throw new AuthError(res.status === 401 ? 'invalid' : res.status === 429 ? 'tooMany' : 'unknown');
}

export async function logout(): Promise<void> {
  await fetch('/auth/logout', { method: 'POST', credentials: 'same-origin' });
}
