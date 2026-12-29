import crypto from 'node:crypto';
import { unauthorized } from './errors';

const SCRYPT_KEY_LENGTH = 64;
const JWT_HEADER_B64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');

export interface JwtClaims {
  sub: string;
  isGuest: boolean;
  iat: number;
  exp: number;
}

export interface SignedToken {
  token: string;
  expiresAt: string;
  claims: JwtClaims;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return { hash: derived.toString('hex'), salt };
}

export function verifyPassword(password: string, expectedHashHex: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function signJwt(
  payload: { sub: string; isGuest: boolean },
  secret: string,
  ttlSeconds: number,
  nowEpochSeconds = Math.floor(Date.now() / 1000)
): SignedToken {
  const claims: JwtClaims = {
    sub: payload.sub,
    isGuest: payload.isGuest,
    iat: nowEpochSeconds,
    exp: nowEpochSeconds + ttlSeconds,
  };

  const bodyB64 = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signingInput = `${JWT_HEADER_B64}.${bodyB64}`;
  const signature = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');

  return {
    token: `${signingInput}.${signature}`,
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    claims,
  };
}

export function verifyJwt(
  token: string,
  secret: string,
  nowEpochSeconds = Math.floor(Date.now() / 1000)
): JwtClaims {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw unauthorized('INVALID_TOKEN', 'Malformed JWT.');
  }

  const [headerB64, bodyB64, signatureB64] = parts;
  if (!headerB64 || !bodyB64 || !signatureB64) {
    throw unauthorized('INVALID_TOKEN', 'Malformed JWT segments.');
  }

  let header: unknown;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  } catch {
    throw unauthorized('INVALID_TOKEN', 'Invalid JWT header encoding.');
  }

  if (
    typeof header !== 'object' ||
    header === null ||
    (header as { alg?: unknown }).alg !== 'HS256' ||
    (header as { typ?: unknown }).typ !== 'JWT'
  ) {
    throw unauthorized('INVALID_TOKEN', 'Unsupported JWT header.');
  }

  const signingInput = `${headerB64}.${bodyB64}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(signingInput).digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(signatureB64, 'base64url');
  } catch {
    throw unauthorized('INVALID_TOKEN', 'Invalid JWT signature encoding.');
  }

  if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    throw unauthorized('INVALID_TOKEN', 'JWT signature verification failed.');
  }

  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
  } catch {
    throw unauthorized('INVALID_TOKEN', 'Invalid JWT payload encoding.');
  }

  if (typeof claims !== 'object' || claims === null) {
    throw unauthorized('INVALID_TOKEN', 'Invalid JWT payload.');
  }

  const parsed = claims as Partial<JwtClaims>;
  if (
    typeof parsed.sub !== 'string' ||
    parsed.sub.length === 0 ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.iat !== 'number'
  ) {
    throw unauthorized('INVALID_TOKEN', 'Missing required JWT claims.');
  }

  if (parsed.exp <= nowEpochSeconds) {
    throw unauthorized('TOKEN_EXPIRED', 'JWT has expired.');
  }

  return {
    sub: parsed.sub,
    isGuest: Boolean(parsed.isGuest),
    iat: parsed.iat,
    exp: parsed.exp,
  };
}
