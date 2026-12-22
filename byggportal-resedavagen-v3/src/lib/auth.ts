import type { UserRole } from '@/types/portal';

export const SESSION_COOKIE_NAME = 'byggportal_session';

export interface PortalSession {
  role: UserRole;
  name: string;
  exp: number;
}

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.PORTAL_SESSION_SECRET &&
      !process.env.PORTAL_SESSION_SECRET.startsWith('byt-ut') &&
      process.env.PORTAL_BYGGHERRE_CODE
  );
}

/**
 * Skapar en HMAC-SHA256-signerad sessionstoken (Edge- och Node-kompatibel via Web Crypto).
 */
export async function signSession(session: PortalSession): Promise<string> {
  const secret = process.env.PORTAL_SESSION_SECRET || 'dev-local-preview-secret-change-in-prod';
  const payloadB64 = toBase64Url(JSON.stringify(session));
  const sigB64 = await hmacSha256(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySession(token: string | undefined): Promise<PortalSession | null> {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sigB64] = token.split('.');
  if (!payloadB64 || !sigB64) return null;

  const secret = process.env.PORTAL_SESSION_SECRET || 'dev-local-preview-secret-change-in-prod';
  const expectedSig = await hmacSha256(payloadB64, secret);

  if (!timingSafeEqualStr(sigB64, expectedSig)) {
    return null;
  }

  try {
    const json = fromBase64Url(payloadB64);
    const parsed = JSON.parse(json) as PortalSession;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!['byggherre', 'ka', 'entreprenor'].includes(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function matchAccessCodeToRole(code: string): UserRole | null {
  const trimmed = code.trim();
  if (!trimmed) return null;

  if (!isAuthConfigured()) {
    // Förhandsgranskningskoder innan .env.local är satt
    if (trimmed === '1234') return 'byggherre';
    if (trimmed.toLowerCase() === 'ka') return 'ka';
    if (trimmed.toLowerCase() === 'bygg') return 'entreprenor';
    return null;
  }

  if (process.env.PORTAL_BYGGHERRE_CODE && timingSafeEqualStr(trimmed, process.env.PORTAL_BYGGHERRE_CODE)) {
    return 'byggherre';
  }
  if (process.env.PORTAL_KA_CODE && timingSafeEqualStr(trimmed, process.env.PORTAL_KA_CODE)) {
    return 'ka';
  }
  if (process.env.PORTAL_ENTREPRENOR_CODE && timingSafeEqualStr(trimmed, process.env.PORTAL_ENTREPRENOR_CODE)) {
    return 'entreprenor';
  }
  return null;
}

async function hmacSha256(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  const bytes = new Uint8Array(sig);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const pad = b64url.length % 4 === 0 ? '' : '='.repeat(4 - (b64url.length % 4));
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
