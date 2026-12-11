/** What the BFF tells a guest about a shared link (see apps/server routes/guest.ts). */
export interface GuestLink {
  title: string;
  description: string | null;
  albumId: string | null;
  assetCount: number;
  allowDownload: boolean;
  showMetadata: boolean;
  expiresAt: string | null;
}

export type GuestLinkState =
  { state: 'open'; link: GuestLink } | { state: 'password' } | { state: 'missing' };

const base = (key: string) => `/guest-api/${encodeURIComponent(key)}`;

export async function fetchGuestLink(key: string): Promise<GuestLinkState> {
  const res = await fetch(`${base(key)}/link`, { credentials: 'same-origin' });
  if (res.ok) return { state: 'open', link: (await res.json()) as GuestLink };
  if (res.status === 401) return { state: 'password' };
  if (res.status === 404) return { state: 'missing' };
  throw new Error(`Link check failed: ${res.status}`);
}

export class GuestLoginError extends Error {
  readonly reason: 'invalidPassword' | 'tooManyAttempts' | 'unknown';
  constructor(reason: GuestLoginError['reason']) {
    super(reason);
    this.reason = reason;
  }
}

export async function loginGuest(key: string, password: string): Promise<GuestLink> {
  const res = await fetch(`${base(key)}/login`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (res.ok) return (await res.json()) as GuestLink;
  throw new GuestLoginError(
    res.status === 401 ? 'invalidPassword' : res.status === 429 ? 'tooManyAttempts' : 'unknown',
  );
}
