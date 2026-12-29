import crypto from 'node:crypto';
import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  dbPath: string;
  jwtSecret: string;
  jwtTtlSeconds: number;
  dataDir: string;
  maxBodyBytes: number;
  corsOrigin: string;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const parsedPort = process.env.PORT !== undefined ? Number(process.env.PORT) : 3000;
  const port = Number.isInteger(parsedPort) && parsedPort >= 0 && parsedPort <= 65535 ? parsedPort : 3000;

  const parsedTtl = process.env.JWT_TTL_SECONDS !== undefined ? Number(process.env.JWT_TTL_SECONDS) : 86400;
  const jwtTtlSeconds = Number.isInteger(parsedTtl) && parsedTtl > 0 ? parsedTtl : 86400;

  const parsedMaxBody = process.env.MAX_BODY_BYTES !== undefined ? Number(process.env.MAX_BODY_BYTES) : 1_048_576;
  const maxBodyBytes = Number.isInteger(parsedMaxBody) && parsedMaxBody > 0 ? parsedMaxBody : 1_048_576;

  const rawDbPath = process.env.DB_PATH || path.join('.', 'data', 'soulbreach.db');
  const dbPath = rawDbPath === ':memory:' ? ':memory:' : path.resolve(rawDbPath);

  const defaultDataDir = path.resolve(__dirname, '..', '..', 'data');
  const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : defaultDataDir;

  const jwtSecret =
    process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
      ? process.env.JWT_SECRET.trim()
      : crypto.randomBytes(32).toString('hex');

  return {
    port,
    host: process.env.HOST || '0.0.0.0',
    dbPath,
    jwtSecret,
    jwtTtlSeconds,
    dataDir,
    maxBodyBytes,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    ...overrides,
  };
}
