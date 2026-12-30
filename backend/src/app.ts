import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { URL } from 'node:url';
import { hashPassword, signJwt, verifyJwt, verifyPassword, type JwtClaims } from './auth';
import type { AppConfig } from './config';
import { generateDailyGigs, getCurrentUtcDate, isValidUtcDateString } from './dailyGigs';
import {
  loadMasterData,
  type LifepathId,
  type MasterData,
  type SupportedLang,
} from './dataLoader';
import { GameDatabase, type PlayerProfile } from './db';
import {
  ApiError,
  badRequest,
  conflict,
  notFound,
  unauthorized,
} from './errors';
import {
  buildGachaConfig,
  generateRandomSeed64,
  pullMany,
  resolveBannerPool,
  SplitMix64,
  type PityState,
} from './gachaEngine';
import { resolveEndings, validateDialogueChoice } from './narrativeEngine';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_LIFEPATHS = new Set<LifepathId>(['corpo_auditor', 'street_fixer', 'blackwall_diver']);

export interface AppInstance {
  server: http.Server;
  db: GameDatabase;
  masterData: MasterData;
  config: AppConfig;
  close(): Promise<void>;
}

function setSecurityAndCorsHeaders(res: http.ServerResponse, corsOrigin: string): void {
  res.setHeader('Access-Control-Allow-Origin', corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(res: http.ServerResponse, statusCode: number, body: unknown, corsOrigin: string): void {
  setSecurityAndCorsHeaders(res, corsOrigin);
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

function sendError(res: http.ServerResponse, error: ApiError, corsOrigin: string): void {
  const payload: { error: { code: string; message: string; details?: Record<string, unknown> } } = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  };
  sendJson(res, error.statusCode, payload, corsOrigin);
}

async function readJsonBody(req: http.IncomingMessage, maxBodyBytes: number): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > maxBodyBytes) {
      throw badRequest('BODY_TOO_LARGE', `Request body exceeds limit of ${maxBodyBytes} bytes.`);
    }
    chunks.push(buf);
  }

  if (totalBytes === 0) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (raw.length === 0) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw badRequest('INVALID_JSON', 'Request body must be valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw badRequest('INVALID_JSON_OBJECT', 'Request body must be a JSON object.');
  }

  return parsed as Record<string, unknown>;
}

function extractBearerToken(req: http.IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) {
    throw unauthorized('INVALID_AUTH_HEADER', 'Authorization header must use Bearer <token>.');
  }
  return match[1];
}

function requireAuth(req: http.IncomingMessage, db: GameDatabase, config: AppConfig): JwtClaims {
  const token = extractBearerToken(req);
  if (!token) {
    throw unauthorized('AUTH_REQUIRED', 'Bearer JWT token is required.');
  }
  const claims = verifyJwt(token, config.jwtSecret);
  const user = db.getUserById(claims.sub);
  if (!user) {
    throw unauthorized('USER_NOT_FOUND', 'Authenticated user no longer exists.');
  }
  return claims;
}

function optionalAuth(req: http.IncomingMessage, db: GameDatabase, config: AppConfig): JwtClaims | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const claims = verifyJwt(token, config.jwtSecret);
  const user = db.getUserById(claims.sub);
  if (!user) {
    throw unauthorized('USER_NOT_FOUND', 'Authenticated user no longer exists.');
  }
  return claims;
}

function safeDecodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    throw badRequest('INVALID_PATH_PARAM', 'Malformed URL path parameter.');
  }
}

function parseSlot(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return 0;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(num) || num < 0 || num > 9) {
    throw badRequest('INVALID_SAVE_SLOT', 'Save slot must be an integer between 0 and 9.');
  }
  return num;
}

function requireProfile(db: GameDatabase, userId: string): PlayerProfile {
  const profile = db.getProfile(userId);
  if (!profile) {
    throw notFound('PROFILE_NOT_FOUND', 'Player profile not found.');
  }
  return profile;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /UNIQUE constraint failed/i.test(error.message);
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function tryResolveContainedFile(baseDir: string, relativePath: string): string | null {
  if (relativePath.includes('\0')) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(relativePath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const cleaned = decoded.replace(/^\/+/, '');
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.some((seg) => seg === '..' || seg.startsWith('.') || seg === 'build_codex.py')) {
    return null;
  }
  const root = path.resolve(baseDir);
  const candidate = path.resolve(root, segments.join(path.sep));
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    return null;
  }
  if (!fs.existsSync(candidate)) return null;
  const stat = fs.statSync(candidate);
  if (!stat.isFile()) return null;
  return candidate;
}

function serveFile(res: http.ServerResponse, filePath: string, corsOrigin: string): void {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  const data = fs.readFileSync(filePath);
  setSecurityAndCorsHeaders(res, corsOrigin);
  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', data.length);
  if (ext === '.html') {
    res.setHeader('Cache-Control', 'no-cache');
  } else if (ext === '.png' || ext === '.webp' || ext === '.jpg' || ext === '.wav') {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  }
  res.end(data);
}

export function createApp(config: AppConfig): AppInstance {
  const masterData = loadMasterData(config.dataDir);
  const db = new GameDatabase(config.dbPath);
  const gachaConfig = buildGachaConfig(masterData.liveops.economy);
  const maxSeasonXp = masterData.liveops.season.xpPerTier * masterData.liveops.season.maxTier;

  const getUnlockedSeasonTier = (seasonXp: number): number => {
    if (seasonXp <= 0) return 0;
    const tier = Math.floor(seasonXp / masterData.liveops.season.xpPerTier);
    return Math.min(tier, masterData.liveops.season.maxTier);
  };

  const formatPublicPity = (bannerId: string, pity: PityState) => ({
    bannerId,
    pullsSinceSsr: pity.pullsSinceSsr,
    pullsSinceSr: pity.pullsSinceSr,
    guaranteedFeatured: pity.guaranteedFeatured,
    totalPulls: pity.totalPulls,
  });

  const handleRequest = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<void> => {
    const method = (req.method ?? 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      setSecurityAndCorsHeaders(res, config.corsOrigin);
      res.statusCode = 204;
      res.end();
      return;
    }

    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = reqUrl.pathname;

    // GET /health
    if (method === 'GET' && pathname === '/health') {
      sendJson(
        res,
        200,
        {
          status: 'ok',
          service: 'soulbreach-2047-backend',
          version: '1.0.0',
          dataVersion: masterData.version,
          timestamp: new Date().toISOString(),
        },
        config.corsOrigin
      );
      return;
    }

    // GET /v1/master-data
    if (method === 'GET' && pathname === '/v1/master-data') {
      const langParam = reqUrl.searchParams.get('lang');
      let i18nPayload: Record<string, Record<string, string>>;
      let langField: SupportedLang | undefined;
      let stringsField: Record<string, string> | undefined;

      if (langParam !== null) {
        if (langParam !== 'ko' && langParam !== 'en') {
          throw badRequest('UNSUPPORTED_LANG', "Query parameter 'lang' must be 'ko' or 'en'.");
        }
        langField = langParam;
        stringsField = masterData.i18n[langParam];
        i18nPayload = { [langParam]: stringsField };
      } else {
        i18nPayload = masterData.i18n;
      }

      sendJson(
        res,
        200,
        {
          version: masterData.version,
          ...(langField ? { lang: langField, strings: stringsField } : {}),
          counts: masterData.counts,
          districts: masterData.districts,
          factions: masterData.factions,
          characters: masterData.characters,
          quests: masterData.quests,
          dialogues: masterData.dialogues,
          cyberware: masterData.cyberware,
          quickhacks: masterData.quickhacks,
          liveops: masterData.liveops,
          timeline: masterData.timeline,
          i18n: i18nPayload,
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/auth/guest
    if (method === 'POST' && pathname === '/v1/auth/guest') {
      const body = await readJsonBody(req, config.maxBodyBytes);
      const id = crypto.randomUUID();
      const shortId = id.slice(0, 8);
      const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
      const username = rawUsername.length >= 2 && rawUsername.length <= 32 ? rawUsername : `Runner-${shortId}`;
      const email = `guest_${id}@guest.local`;
      const randomPassword = crypto.randomBytes(24).toString('hex');
      const { hash, salt } = hashPassword(randomPassword);

      const { user, profile } = db.createUserWithProfile({
        id,
        email,
        username,
        passwordHash: hash,
        salt,
        isGuest: true,
      });

      const signed = signJwt({ sub: user.id, isGuest: true }, config.jwtSecret, config.jwtTtlSeconds);
      sendJson(
        res,
        201,
        { token: signed.token, expiresAt: signed.expiresAt, user, profile },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/auth/register
    if (method === 'POST' && pathname === '/v1/auth/register') {
      const body = await readJsonBody(req, config.maxBodyBytes);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!EMAIL_REGEX.test(email)) {
        throw badRequest('INVALID_EMAIL', 'A valid email address is required.');
      }
      if (username.length < 2 || username.length > 32) {
        throw badRequest('INVALID_USERNAME', 'Username must be between 2 and 32 characters.');
      }
      if (password.length < 6 || password.length > 128) {
        throw badRequest('INVALID_PASSWORD', 'Password must be between 6 and 128 characters.');
      }

      if (db.getUserByEmail(email)) {
        throw conflict('EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
      }

      const id = crypto.randomUUID();
      const { hash, salt } = hashPassword(password);

      let created: ReturnType<GameDatabase['createUserWithProfile']>;
      try {
        created = db.createUserWithProfile({
          id,
          email,
          username,
          passwordHash: hash,
          salt,
          isGuest: false,
        });
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw conflict('EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
        }
        throw error;
      }

      const signed = signJwt({ sub: created.user.id, isGuest: false }, config.jwtSecret, config.jwtTtlSeconds);
      sendJson(
        res,
        201,
        {
          token: signed.token,
          expiresAt: signed.expiresAt,
          user: created.user,
          profile: created.profile,
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/auth/login
    if (method === 'POST' && pathname === '/v1/auth/login') {
      const body = await readJsonBody(req, config.maxBodyBytes);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!email || !password) {
        throw badRequest('MISSING_CREDENTIALS', 'Email and password are required.');
      }

      const userRow = db.getUserByEmail(email);
      if (!userRow || !verifyPassword(password, userRow.passwordHash, userRow.salt)) {
        throw unauthorized('INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const profile = requireProfile(db, userRow.id);
      const signed = signJwt({ sub: userRow.id, isGuest: userRow.isGuest }, config.jwtSecret, config.jwtTtlSeconds);
      sendJson(
        res,
        200,
        {
          token: signed.token,
          expiresAt: signed.expiresAt,
          user: db.toPublicUser(userRow),
          profile,
        },
        config.corsOrigin
      );
      return;
    }

    // GET /v1/profile
    if (method === 'GET' && pathname === '/v1/profile') {
      const claims = requireAuth(req, db, config);
      const user = db.getUserById(claims.sub)!;
      const profile = requireProfile(db, claims.sub);
      const inventory = db.getInventory(claims.sub);
      sendJson(res, 200, { user, profile, inventory }, config.corsOrigin);
      return;
    }

    // POST /v1/profile/lifepath
    if (method === 'POST' && pathname === '/v1/profile/lifepath') {
      const claims = requireAuth(req, db, config);
      const body = await readJsonBody(req, config.maxBodyBytes);
      const lifepathRaw = typeof body.lifepath === 'string' ? body.lifepath.trim() : '';

      if (!VALID_LIFEPATHS.has(lifepathRaw as LifepathId)) {
        throw badRequest(
          'INVALID_LIFEPATH',
          "Lifepath must be one of 'corpo_auditor', 'street_fixer', or 'blackwall_diver'."
        );
      }

      const lifepath = lifepathRaw as LifepathId;
      const prologue = masterData.lifepathById.get(lifepath);
      if (!prologue) {
        throw notFound('LIFEPATH_NOT_FOUND', `Lifepath prologue not found: ${lifepath}`);
      }

      const result = db.transaction(() => {
        const profile = requireProfile(db, claims.sub);
        if (profile.lifepath !== null) {
          throw conflict('LIFEPATH_ALREADY_SET', `Lifepath has already been set to '${profile.lifepath}'.`);
        }

        const now = new Date().toISOString();
        const nextCredits = profile.credits + prologue.startingCredits;
        db.raw
          .prepare(
            `UPDATE player_profiles
             SET lifepath = ?, current_district = ?, credits = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .run(lifepath, prologue.startDistrictId, nextCredits, now, claims.sub);

        const catalogItem = masterData.craftableById.get(prologue.startingItemId);
        const grantedItem = db.addOrIncrementInventoryItem(
          claims.sub,
          prologue.startingItemId,
          catalogItem?.itemType ?? prologue.startingItemType,
          catalogItem?.rarity ?? 'R',
          now
        );

        const updatedFactionRep: Record<string, number> = {};
        for (const [factionId, delta] of Object.entries(prologue.startingFactionRep)) {
          updatedFactionRep[factionId] = db.addFactionRepDelta(claims.sub, factionId, delta);
        }

        return {
          profile: requireProfile(db, claims.sub),
          bonus: {
            creditsAdded: prologue.startingCredits,
            startDistrictId: prologue.startDistrictId,
            startingItem: grantedItem,
            updatedFactionRep,
          },
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // GET /v1/save
    if (method === 'GET' && pathname === '/v1/save') {
      const claims = requireAuth(req, db, config);
      const slot = parseSlot(reqUrl.searchParams.get('slot'));
      const save = db.getCloudSave(claims.sub, slot);
      if (!save) {
        throw notFound('SAVE_NOT_FOUND', `No cloud save found in slot ${slot}.`);
      }
      sendJson(res, 200, save, config.corsOrigin);
      return;
    }

    // PUT /v1/save
    if (method === 'PUT' && pathname === '/v1/save') {
      const claims = requireAuth(req, db, config);
      const body = await readJsonBody(req, config.maxBodyBytes);
      const slot = parseSlot(body.slot ?? reqUrl.searchParams.get('slot'));

      if (!('payload' in body) || body.payload === null || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
        throw badRequest('INVALID_SAVE_PAYLOAD', "Field 'payload' must be a non-null JSON object.");
      }

      const hasExpectedVersion = body.version !== undefined && body.version !== null;
      let expectedVersion: number | undefined;
      if (hasExpectedVersion) {
        if (typeof body.version !== 'number' || !Number.isInteger(body.version) || body.version < 0) {
          throw badRequest('INVALID_SAVE_VERSION', "Field 'version' must be a non-negative integer.");
        }
        expectedVersion = body.version;
      }

      const payloadJson = JSON.stringify(body.payload);
      const now = new Date().toISOString();

      const saved = db.transaction(() => {
        const existing = db.getCloudSave(claims.sub, slot);
        const currentVersion = existing ? existing.version : 0;

        if (expectedVersion !== undefined && expectedVersion !== currentVersion) {
          throw conflict(
            'SAVE_VERSION_CONFLICT',
            `Cloud save version mismatch for slot ${slot} (expected ${expectedVersion}, current ${currentVersion}).`,
            { slot, expectedVersion, currentVersion }
          );
        }

        const nextVersion = currentVersion + 1;
        db.raw
          .prepare(
            `INSERT INTO cloud_saves (user_id, slot, version, payload_json, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(user_id, slot) DO UPDATE SET
               version = excluded.version,
               payload_json = excluded.payload_json,
               updated_at = excluded.updated_at`
          )
          .run(claims.sub, slot, nextVersion, payloadJson, now);

        return {
          userId: claims.sub,
          slot,
          version: nextVersion,
          payload: body.payload,
          updatedAt: now,
        };
      });

      sendJson(res, 200, saved, config.corsOrigin);
      return;
    }

    // GET /v1/narrative/state
    if (method === 'GET' && pathname === '/v1/narrative/state') {
      const claims = requireAuth(req, db, config);
      const snapshot = db.getNarrativeSnapshot(claims.sub);
      const resolution = resolveEndings(snapshot, masterData.quests.endings);
      sendJson(
        res,
        200,
        {
          flags: snapshot.flags,
          factionReputation: snapshot.factionReputation,
          npcTrust: snapshot.npcTrust,
          npcBetrayed: snapshot.npcBetrayed,
          resolvedEnding: resolution.resolvedEnding,
          endings: resolution.endings,
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/narrative/choice
    if (method === 'POST' && pathname === '/v1/narrative/choice') {
      const claims = requireAuth(req, db, config);
      const body = await readJsonBody(req, config.maxBodyBytes);
      const dialogueId = typeof body.dialogueId === 'string' ? body.dialogueId.trim() : '';
      const nodeId = typeof body.nodeId === 'string' ? body.nodeId.trim() : '';
      const choiceId = typeof body.choiceId === 'string' ? body.choiceId.trim() : '';

      if (!dialogueId || !nodeId || !choiceId) {
        throw badRequest('MISSING_CHOICE_FIELDS', 'dialogueId, nodeId, and choiceId are required.');
      }

      const result = db.transaction(() => {
        const profile = requireProfile(db, claims.sub);
        const { choice } = validateDialogueChoice(
          masterData,
          dialogueId,
          nodeId,
          choiceId,
          profile.lifepath
        );

        const now = new Date().toISOString();
        const flagsCleared: string[] = [];
        for (const flag of choice.clearsFlags ?? []) {
          const del = db.raw
            .prepare(`DELETE FROM narrative_flags WHERE user_id = ? AND flag = ?`)
            .run(claims.sub, flag);
          if (Number(del.changes) > 0) {
            flagsCleared.push(flag);
          }
        }

        const flagsAdded: string[] = [];
        for (const flag of choice.setsFlags ?? []) {
          const ins = db.raw
            .prepare(
              `INSERT OR IGNORE INTO narrative_flags (user_id, flag, created_at)
               VALUES (?, ?, ?)`
            )
            .run(claims.sub, flag, now);
          if (Number(ins.changes) > 0) {
            flagsAdded.push(flag);
          }
        }

        const updatedFactionRep: Record<string, number> = {};
        for (const [factionId, delta] of Object.entries(choice.factionRepDelta ?? {})) {
          updatedFactionRep[factionId] = db.addFactionRepDelta(claims.sub, factionId, delta);
        }

        const updatedNpcTrust: Record<string, number> = {};
        for (const [npcId, delta] of Object.entries(choice.npcTrustDelta ?? {})) {
          updatedNpcTrust[npcId] = db.addNpcTrustDelta(claims.sub, npcId, delta);
        }

        const snapshot = db.getNarrativeSnapshot(claims.sub);
        const resolution = resolveEndings(snapshot, masterData.quests.endings);

        return {
          dialogueId,
          nodeId,
          choiceId,
          nextNodeId: choice.nextNodeId,
          lifepathCheckPassed: true,
          statCheck: choice.statCheck ?? null,
          flagsAdded,
          flagsCleared,
          updatedFactionRep,
          updatedNpcTrust,
          state: snapshot,
          resolvedEnding: resolution.resolvedEnding,
          endings: resolution.endings,
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // GET /v1/narrative/endings
    if (method === 'GET' && pathname === '/v1/narrative/endings') {
      const claims = requireAuth(req, db, config);
      const snapshot = db.getNarrativeSnapshot(claims.sub);
      const resolution = resolveEndings(snapshot, masterData.quests.endings);
      sendJson(res, 200, resolution, config.corsOrigin);
      return;
    }

    // GET /v1/gigs/daily
    if (method === 'GET' && pathname === '/v1/gigs/daily') {
      const claims = requireAuth(req, db, config);
      const dateParam = reqUrl.searchParams.get('date');
      const utcDate = dateParam !== null ? dateParam.trim() : getCurrentUtcDate();
      if (!isValidUtcDateString(utcDate)) {
        throw badRequest('INVALID_DATE', "Query parameter 'date' must be a valid YYYY-MM-DD UTC date.");
      }

      const gigs = generateDailyGigs(utcDate, masterData);
      const completedSet = db.getCompletedGigIds(claims.sub, utcDate);
      sendJson(
        res,
        200,
        {
          utcDate,
          gigs: gigs.map((gig) => ({
            ...gig,
            completed: completedSet.has(gig.gigId),
          })),
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/gigs/:gigId/complete
    const gigMatch = /^\/v1\/gigs\/([^/]+)\/complete$/.exec(pathname);
    if (method === 'POST' && gigMatch) {
      const claims = requireAuth(req, db, config);
      const gigId = safeDecodeParam(gigMatch[1]);
      const utcDate = getCurrentUtcDate();
      const todaysGigs = generateDailyGigs(utcDate, masterData);
      const targetGig = todaysGigs.find((g) => g.gigId === gigId);
      if (!targetGig) {
        throw notFound('GIG_NOT_FOUND', `Daily gig '${gigId}' is not active for UTC date ${utcDate}.`);
      }

      const result = db.transaction(() => {
        const alreadyDone = db.raw
          .prepare(
            `SELECT 1 FROM daily_gig_completions WHERE user_id = ? AND utc_date = ? AND gig_id = ?`
          )
          .get(claims.sub, utcDate, gigId);
        if (alreadyDone) {
          throw conflict('GIG_ALREADY_COMPLETED', `Gig '${gigId}' was already completed on ${utcDate}.`);
        }

        const now = new Date().toISOString();
        db.raw
          .prepare(
            `INSERT INTO daily_gig_completions (user_id, utc_date, gig_id, completed_at)
             VALUES (?, ?, ?, ?)`
          )
          .run(claims.sub, utcDate, gigId, now);

        const profile = requireProfile(db, claims.sub);
        const nextCredits = profile.credits + targetGig.rewards.credits;
        const nextNeuralKeys = profile.neuralKeys + targetGig.rewards.neuralKeys;
        const nextChromeShards = profile.chromeShards + targetGig.rewards.chromeShards;
        const nextSeasonXp = Math.min(maxSeasonXp, profile.seasonXp + targetGig.rewards.seasonXp);

        db.raw
          .prepare(
            `UPDATE player_profiles
             SET credits = ?, neural_keys = ?, chrome_shards = ?, season_xp = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .run(nextCredits, nextNeuralKeys, nextChromeShards, nextSeasonXp, now, claims.sub);

        return {
          gigId,
          utcDate,
          completedAt: now,
          rewardsGranted: targetGig.rewards,
          profile: requireProfile(db, claims.sub),
          unlockedSeasonTier: getUnlockedSeasonTier(nextSeasonXp),
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // GET /v1/banners
    if (method === 'GET' && pathname === '/v1/banners') {
      const claims = optionalAuth(req, db, config);
      const pityByBanner = claims ? db.getAllGachaPity(claims.sub) : {};

      const banners = masterData.liveops.banners.map((banner) => {
        const stored = pityByBanner[banner.id];
        return {
          ...banner,
          ...(claims
            ? {
                pityState: formatPublicPity(
                  banner.id,
                  stored ?? {
                    pullsSinceSsr: 0,
                    pullsSinceSr: 0,
                    guaranteedFeatured: false,
                    totalPulls: 0,
                  }
                ),
              }
            : {}),
        };
      });

      sendJson(
        res,
        200,
        {
          pityRules: {
            ...masterData.liveops.economy.pity,
            featuredRateUpChance: 0.5,
          },
          salvageValues: masterData.liveops.economy.salvageValues,
          craftCosts: masterData.liveops.economy.craftCosts,
          banners,
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/gacha/pull
    if (method === 'POST' && pathname === '/v1/gacha/pull') {
      const claims = requireAuth(req, db, config);
      const body = await readJsonBody(req, config.maxBodyBytes);
      const bannerId = typeof body.bannerId === 'string' ? body.bannerId.trim() : '';
      const count = body.count;

      if (!bannerId) {
        throw badRequest('MISSING_BANNER_ID', 'bannerId is required.');
      }
      if (count !== 1 && count !== 10) {
        throw badRequest('INVALID_PULL_COUNT', 'count must be either 1 or 10.');
      }

      const banner = masterData.bannerById.get(bannerId);
      if (!banner) {
        throw notFound('BANNER_NOT_FOUND', `Banner not found: ${bannerId}`);
      }

      const keyCost = count === 1 ? banner.pullCostKeys.single : banner.pullCostKeys.multi;
      const pool = resolveBannerPool(banner);

      const result = db.transaction(() => {
        const profile = requireProfile(db, claims.sub);
        if (profile.neuralKeys < keyCost) {
          throw badRequest(
            'INSUFFICIENT_NEURAL_KEYS',
            `Insufficient Neural Keys (${profile.neuralKeys} < ${keyCost}).`,
            { currentNeuralKeys: profile.neuralKeys, requiredNeuralKeys: keyCost }
          );
        }

        const existingPity = db.getGachaPity(claims.sub, bannerId);
        const pityState: PityState = existingPity
          ? {
              pullsSinceSsr: existingPity.pullsSinceSsr,
              pullsSinceSr: existingPity.pullsSinceSr,
              guaranteedFeatured: existingPity.guaranteedFeatured,
              totalPulls: existingPity.totalPulls,
            }
          : {
              pullsSinceSsr: 0,
              pullsSinceSr: 0,
              guaranteedFeatured: false,
              totalPulls: 0,
            };

        const seedBigInt = existingPity ? BigInt(existingPity.rngSeed) : generateRandomSeed64();
        const rng = new SplitMix64(seedBigInt);
        const ownedSet = new Set(db.getInventory(claims.sub).map((i) => i.itemId));

        const pulls = pullMany(count, pityState, ownedSet, pool, rng, gachaConfig);
        const now = new Date().toISOString();
        let totalShardsAwarded = 0;

        for (const pull of pulls) {
          totalShardsAwarded += pull.shardsAwarded;
          db.addOrIncrementInventoryItem(claims.sub, pull.itemId, pull.itemType, pull.rarity, now);
        }

        const nextNeuralKeys = profile.neuralKeys - keyCost;
        const nextChromeShards = profile.chromeShards + totalShardsAwarded;

        db.raw
          .prepare(
            `UPDATE player_profiles
             SET neural_keys = ?, chrome_shards = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .run(nextNeuralKeys, nextChromeShards, now, claims.sub);

        db.upsertGachaPity(claims.sub, {
          bannerId,
          pullsSinceSsr: pityState.pullsSinceSsr,
          pullsSinceSr: pityState.pullsSinceSr,
          guaranteedFeatured: pityState.guaranteedFeatured,
          totalPulls: pityState.totalPulls,
          rngSeed: rng.getState().toString(),
        });

        const updatedProfile = requireProfile(db, claims.sub);
        return {
          bannerId,
          count,
          keysSpent: keyCost,
          shardsAwardedTotal: totalShardsAwarded,
          pulls,
          pityState: formatPublicPity(bannerId, pityState),
          currencies: {
            credits: updatedProfile.credits,
            neuralKeys: updatedProfile.neuralKeys,
            chromeShards: updatedProfile.chromeShards,
            seasonXp: updatedProfile.seasonXp,
          },
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // POST /v1/craft
    if (method === 'POST' && pathname === '/v1/craft') {
      const claims = requireAuth(req, db, config);
      const body = await readJsonBody(req, config.maxBodyBytes);
      const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';

      if (!itemId) {
        throw badRequest('MISSING_ITEM_ID', 'itemId is required.');
      }

      const craftable = masterData.craftableById.get(itemId);
      if (!craftable) {
        throw notFound('ITEM_NOT_FOUND', `Craftable item not found: ${itemId}`);
      }

      const result = db.transaction(() => {
        const existingItem = db.getInventoryItem(claims.sub, itemId);
        if (existingItem) {
          throw conflict('ITEM_ALREADY_OWNED', `Item '${itemId}' is already owned.`);
        }

        const profile = requireProfile(db, claims.sub);
        if (profile.chromeShards < craftable.craftShardCost) {
          throw badRequest(
            'INSUFFICIENT_CHROME_SHARDS',
            `Insufficient Chrome Shards (${profile.chromeShards} < ${craftable.craftShardCost}).`,
            { currentChromeShards: profile.chromeShards, requiredChromeShards: craftable.craftShardCost }
          );
        }

        const now = new Date().toISOString();
        const remainingChromeShards = profile.chromeShards - craftable.craftShardCost;

        db.raw
          .prepare(
            `UPDATE player_profiles
             SET chrome_shards = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .run(remainingChromeShards, now, claims.sub);

        const inventoryItem = db.addOrIncrementInventoryItem(
          claims.sub,
          craftable.itemId,
          craftable.itemType,
          craftable.rarity,
          now
        );

        return {
          itemId: craftable.itemId,
          itemType: craftable.itemType,
          rarity: craftable.rarity,
          shardsSpent: craftable.craftShardCost,
          remainingChromeShards,
          inventoryItem,
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // GET /v1/season/current
    if (method === 'GET' && pathname === '/v1/season/current') {
      const claims = requireAuth(req, db, config);
      const profile = requireProfile(db, claims.sub);
      const season = masterData.liveops.season;
      const unlockedTier = getUnlockedSeasonTier(profile.seasonXp);
      const claimedTiers = db.getClaimedSeasonTiers(claims.sub, season.id);
      const claimedSet = new Set(claimedTiers);

      sendJson(
        res,
        200,
        {
          seasonId: season.id,
          nameKey: season.nameKey,
          xpPerTier: season.xpPerTier,
          maxTier: season.maxTier,
          seasonXp: profile.seasonXp,
          unlockedTier,
          claimedTiers,
          tiers: season.tiers.map((t) => ({
            tier: t.tier,
            requiredXp: t.tier * season.xpPerTier,
            isUnlocked: t.tier <= unlockedTier,
            isClaimed: claimedSet.has(t.tier),
            freeReward: t.freeReward,
            passReward: t.passReward,
          })),
        },
        config.corsOrigin
      );
      return;
    }

    // POST /v1/season/claim/:tier
    const seasonMatch = /^\/v1\/season\/claim\/([^/]+)$/.exec(pathname);
    if (method === 'POST' && seasonMatch) {
      const claims = requireAuth(req, db, config);
      const rawTier = safeDecodeParam(seasonMatch[1]);
      if (!/^\d+$/.test(rawTier)) {
        throw badRequest('INVALID_SEASON_TIER', 'Tier must be a positive integer between 1 and 30.');
      }

      const tierNumber = Number(rawTier);
      const season = masterData.liveops.season;
      if (!Number.isInteger(tierNumber) || tierNumber < 1 || tierNumber > season.maxTier) {
        throw badRequest('INVALID_SEASON_TIER', `Tier must be between 1 and ${season.maxTier}.`);
      }

      const tierData = season.tiers.find((t) => t.tier === tierNumber);
      if (!tierData) {
        throw notFound('SEASON_TIER_NOT_FOUND', `Season tier not found: ${tierNumber}`);
      }

      const result = db.transaction(() => {
        const profile = requireProfile(db, claims.sub);
        const unlockedTier = getUnlockedSeasonTier(profile.seasonXp);
        if (tierNumber > unlockedTier) {
          throw badRequest(
            'SEASON_TIER_LOCKED',
            `Season tier ${tierNumber} is locked (unlocked: ${unlockedTier}).`,
            { requestedTier: tierNumber, unlockedTier, seasonXp: profile.seasonXp }
          );
        }

        const alreadyClaimed = db.raw
          .prepare(
            `SELECT 1 FROM season_claims WHERE user_id = ? AND season_id = ? AND tier = ?`
          )
          .get(claims.sub, season.id, tierNumber);
        if (alreadyClaimed) {
          throw conflict('SEASON_TIER_ALREADY_CLAIMED', `Season tier ${tierNumber} has already been claimed.`);
        }

        const now = new Date().toISOString();
        db.raw
          .prepare(
            `INSERT INTO season_claims (user_id, season_id, tier, claimed_at)
             VALUES (?, ?, ?, ?)`
          )
          .run(claims.sub, season.id, tierNumber, now);

        const reward = tierData.freeReward;
        const addCredits = reward.credits ?? 0;
        const addKeys = reward.neuralKeys ?? 0;
        const addShards = reward.chromeShards ?? 0;

        db.raw
          .prepare(
            `UPDATE player_profiles
             SET credits = ?, neural_keys = ?, chrome_shards = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .run(
            profile.credits + addCredits,
            profile.neuralKeys + addKeys,
            profile.chromeShards + addShards,
            now,
            claims.sub
          );

        return {
          seasonId: season.id,
          tier: tierNumber,
          claimedAt: now,
          rewardsGranted: reward,
          claimedTiers: db.getClaimedSeasonTiers(claims.sub, season.id),
          profile: requireProfile(db, claims.sub),
        };
      });

      sendJson(res, 200, result, config.corsOrigin);
      return;
    }

    // Static hosting for unified Cloud Run deployment (GET only; keep /v1/* API errors strictly JSON)
    if (method === 'GET' && !pathname.startsWith('/v1/')) {
      if (pathname.startsWith('/art/')) {
        const rel = pathname.slice('/art/'.length);
        const filePath = tryResolveContainedFile(config.artDir, rel);
        if (filePath) {
          serveFile(res, filePath, config.corsOrigin);
          return;
        }
        throw notFound('ASSET_NOT_FOUND', `Art asset not found: ${pathname}`);
      }

      if (pathname === '/codex') {
        setSecurityAndCorsHeaders(res, config.corsOrigin);
        res.statusCode = 302;
        res.setHeader('Location', '/codex/');
        res.end();
        return;
      }

      if (pathname.startsWith('/codex/')) {
        const rel = pathname.slice('/codex/'.length) || 'index.html';
        let filePath = tryResolveContainedFile(config.codexDir, rel);
        if (!filePath && rel.startsWith('art/')) {
          filePath = tryResolveContainedFile(config.artDir, rel.slice('art/'.length));
        }
        if (filePath) {
          serveFile(res, filePath, config.corsOrigin);
          return;
        }
        throw notFound('CODEX_ASSET_NOT_FOUND', `Codex asset not found: ${pathname}`);
      }

      const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
      const exactFile = tryResolveContainedFile(config.webDir, rel);
      if (exactFile) {
        serveFile(res, exactFile, config.corsOrigin);
        return;
      }

      // SPA fallback only for extension-less routes (never mask missing .js/.css/.png files)
      if (!path.extname(pathname)) {
        const fallbackIndex = tryResolveContainedFile(config.webDir, 'index.html');
        if (fallbackIndex) {
          serveFile(res, fallbackIndex, config.corsOrigin);
          return;
        }
      }
    }

    throw notFound('ROUTE_NOT_FOUND', `No endpoint matches ${method} ${pathname}`);
  };

  const server = http.createServer((req, res) => {
    void handleRequest(req, res).catch((error: unknown) => {
      if (error instanceof ApiError) {
        sendError(res, error, config.corsOrigin);
        return;
      }
      const message = error instanceof Error ? error.message : 'Internal server error.';
      sendError(res, new ApiError(500, 'INTERNAL_ERROR', message), config.corsOrigin);
    });
  });

  const close = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if (!server.listening) {
        db.close();
        resolve();
        return;
      }
      server.close((err) => {
        db.close();
        if (err) reject(err);
        else resolve();
      });
    });

  return { server, db, masterData, config, close };
}
