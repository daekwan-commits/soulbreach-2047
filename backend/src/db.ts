import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ItemType, LifepathId, Rarity } from './dataLoader';
import { clampFactionRep, clampNpcTrust, type NarrativeSnapshot } from './narrativeEngine';
import type { PityState } from './gachaEngine';

export interface UserRow {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  salt: string;
  isGuest: boolean;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  username: string;
  isGuest: boolean;
  createdAt: string;
}

export interface PlayerProfile {
  userId: string;
  lifepath: LifepathId | null;
  currentDistrict: string;
  level: number;
  credits: number;
  neuralKeys: number;
  chromeShards: number;
  seasonXp: number;
  activePartnerId: string | null;
  updatedAt: string;
}

export interface InventoryItem {
  itemId: string;
  itemType: ItemType;
  rarity: Rarity;
  quantity: number;
  firstAcquiredAt: string;
}

export interface CloudSaveRecord {
  userId: string;
  slot: number;
  version: number;
  payload: unknown;
  updatedAt: string;
}

export interface StoredGachaPity extends PityState {
  bannerId: string;
  rngSeed: string;
}

export const STARTER_CREDITS = 5000;
export const STARTER_NEURAL_KEYS = 20;
export const STARTER_CHROME_SHARDS = 120;
export const STARTER_DISTRICT = 'undermarket';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  is_guest INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_profiles (
  user_id TEXT PRIMARY KEY,
  lifepath TEXT,
  current_district TEXT NOT NULL DEFAULT 'undermarket',
  level INTEGER NOT NULL DEFAULT 1,
  credits INTEGER NOT NULL DEFAULT 5000,
  neural_keys INTEGER NOT NULL DEFAULT 20,
  chrome_shards INTEGER NOT NULL DEFAULT 120,
  season_xp INTEGER NOT NULL DEFAULT 0,
  active_partner_id TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cloud_saves (
  user_id TEXT NOT NULL,
  slot INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, slot),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS narrative_flags (
  user_id TEXT NOT NULL,
  flag TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, flag),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS faction_reputations (
  user_id TEXT NOT NULL,
  faction_id TEXT NOT NULL,
  reputation INTEGER NOT NULL DEFAULT 0 CHECK (reputation >= -100 AND reputation <= 100),
  PRIMARY KEY (user_id, faction_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS npc_trust (
  user_id TEXT NOT NULL,
  npc_id TEXT NOT NULL,
  trust INTEGER NOT NULL DEFAULT 0 CHECK (trust >= 0 AND trust <= 100),
  betrayed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, npc_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gacha_pity (
  user_id TEXT NOT NULL,
  banner_id TEXT NOT NULL,
  pulls_since_ssr INTEGER NOT NULL DEFAULT 0,
  pulls_since_sr INTEGER NOT NULL DEFAULT 0,
  guaranteed_featured INTEGER NOT NULL DEFAULT 0,
  total_pulls INTEGER NOT NULL DEFAULT 0,
  rng_seed TEXT NOT NULL,
  PRIMARY KEY (user_id, banner_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  rarity TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  first_acquired_at TEXT NOT NULL,
  PRIMARY KEY (user_id, item_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS daily_gig_completions (
  user_id TEXT NOT NULL,
  utc_date TEXT NOT NULL,
  gig_id TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, utc_date, gig_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS season_claims (
  user_id TEXT NOT NULL,
  season_id TEXT NOT NULL,
  tier INTEGER NOT NULL,
  claimed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, season_id, tier),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
`;

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath, { enableForeignKeyConstraints: true });
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(SCHEMA_SQL);
  return db;
}

export class GameDatabase {
  public readonly raw: DatabaseSync;

  constructor(dbPath: string) {
    this.raw = openDatabase(dbPath);
  }

  public close(): void {
    if (this.raw.isOpen) {
      this.raw.close();
    }
  }

  public transaction<T>(fn: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.raw.exec('COMMIT;');
      return result;
    } catch (error) {
      try {
        this.raw.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors if connection already rolled back.
      }
      throw error;
    }
  }

  public toPublicUser(row: UserRow): PublicUser {
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      isGuest: row.isGuest,
      createdAt: row.createdAt,
    };
  }

  public createUserWithProfile(params: {
    id: string;
    email: string;
    username: string;
    passwordHash: string;
    salt: string;
    isGuest: boolean;
  }): { user: PublicUser; profile: PlayerProfile } {
    const now = new Date().toISOString();
    return this.transaction(() => {
      this.raw
        .prepare(
          `INSERT INTO users (id, email, username, password_hash, salt, is_guest, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          params.id,
          params.email,
          params.username,
          params.passwordHash,
          params.salt,
          params.isGuest ? 1 : 0,
          now
        );

      this.raw
        .prepare(
          `INSERT INTO player_profiles (
             user_id, lifepath, current_district, level, credits, neural_keys, chrome_shards, season_xp, active_partner_id, updated_at
           ) VALUES (?, NULL, ?, 1, ?, ?, ?, 0, NULL, ?)`
        )
        .run(
          params.id,
          STARTER_DISTRICT,
          STARTER_CREDITS,
          STARTER_NEURAL_KEYS,
          STARTER_CHROME_SHARDS,
          now
        );

      const user: PublicUser = {
        id: params.id,
        email: params.email,
        username: params.username,
        isGuest: params.isGuest,
        createdAt: now,
      };
      const profile: PlayerProfile = {
        userId: params.id,
        lifepath: null,
        currentDistrict: STARTER_DISTRICT,
        level: 1,
        credits: STARTER_CREDITS,
        neuralKeys: STARTER_NEURAL_KEYS,
        chromeShards: STARTER_CHROME_SHARDS,
        seasonXp: 0,
        activePartnerId: null,
        updatedAt: now,
      };
      return { user, profile };
    });
  }

  public getUserByEmail(email: string): UserRow | null {
    const row = this.raw
      .prepare(
        `SELECT id, email, username, password_hash, salt, is_guest, created_at
         FROM users WHERE email = ?`
      )
      .get(email);
    if (!row) return null;
    return {
      id: String(row.id),
      email: String(row.email),
      username: String(row.username),
      passwordHash: String(row.password_hash),
      salt: String(row.salt),
      isGuest: Number(row.is_guest) === 1,
      createdAt: String(row.created_at),
    };
  }

  public getUserById(userId: string): PublicUser | null {
    const row = this.raw
      .prepare(
        `SELECT id, email, username, is_guest, created_at
         FROM users WHERE id = ?`
      )
      .get(userId);
    if (!row) return null;
    return {
      id: String(row.id),
      email: String(row.email),
      username: String(row.username),
      isGuest: Number(row.is_guest) === 1,
      createdAt: String(row.created_at),
    };
  }

  public getProfile(userId: string): PlayerProfile | null {
    const row = this.raw
      .prepare(
        `SELECT user_id, lifepath, current_district, level, credits, neural_keys, chrome_shards, season_xp, active_partner_id, updated_at
         FROM player_profiles WHERE user_id = ?`
      )
      .get(userId);
    if (!row) return null;
    return {
      userId: String(row.user_id),
      lifepath: row.lifepath === null ? null : (String(row.lifepath) as LifepathId),
      currentDistrict: String(row.current_district),
      level: Number(row.level),
      credits: Number(row.credits),
      neuralKeys: Number(row.neural_keys),
      chromeShards: Number(row.chrome_shards),
      seasonXp: Number(row.season_xp),
      activePartnerId: row.active_partner_id === null ? null : String(row.active_partner_id),
      updatedAt: String(row.updated_at),
    };
  }

  public getInventory(userId: string): InventoryItem[] {
    const rows = this.raw
      .prepare(
        `SELECT item_id, item_type, rarity, quantity, first_acquired_at
         FROM inventory WHERE user_id = ? ORDER BY first_acquired_at ASC, item_id ASC`
      )
      .all(userId);
    return rows.map((row) => ({
      itemId: String(row.item_id),
      itemType: String(row.item_type) as ItemType,
      rarity: String(row.rarity) as Rarity,
      quantity: Number(row.quantity),
      firstAcquiredAt: String(row.first_acquired_at),
    }));
  }

  public getInventoryItem(userId: string, itemId: string): InventoryItem | null {
    const row = this.raw
      .prepare(
        `SELECT item_id, item_type, rarity, quantity, first_acquired_at
         FROM inventory WHERE user_id = ? AND item_id = ?`
      )
      .get(userId, itemId);
    if (!row) return null;
    return {
      itemId: String(row.item_id),
      itemType: String(row.item_type) as ItemType,
      rarity: String(row.rarity) as Rarity,
      quantity: Number(row.quantity),
      firstAcquiredAt: String(row.first_acquired_at),
    };
  }

  public addOrIncrementInventoryItem(
    userId: string,
    itemId: string,
    itemType: ItemType,
    rarity: Rarity,
    nowIso: string
  ): InventoryItem {
    const existing = this.getInventoryItem(userId, itemId);
    if (existing) {
      const nextQty = existing.quantity + 1;
      this.raw
        .prepare(`UPDATE inventory SET quantity = ? WHERE user_id = ? AND item_id = ?`)
        .run(nextQty, userId, itemId);
      return { ...existing, quantity: nextQty };
    }
    this.raw
      .prepare(
        `INSERT INTO inventory (user_id, item_id, item_type, rarity, quantity, first_acquired_at)
         VALUES (?, ?, ?, ?, 1, ?)`
      )
      .run(userId, itemId, itemType, rarity, nowIso);
    return {
      itemId,
      itemType,
      rarity,
      quantity: 1,
      firstAcquiredAt: nowIso,
    };
  }

  public getCloudSave(userId: string, slot: number): CloudSaveRecord | null {
    const row = this.raw
      .prepare(
        `SELECT user_id, slot, version, payload_json, updated_at
         FROM cloud_saves WHERE user_id = ? AND slot = ?`
      )
      .get(userId, slot);
    if (!row) return null;
    return {
      userId: String(row.user_id),
      slot: Number(row.slot),
      version: Number(row.version),
      payload: JSON.parse(String(row.payload_json)),
      updatedAt: String(row.updated_at),
    };
  }

  public getNarrativeSnapshot(userId: string): NarrativeSnapshot {
    const flagRows = this.raw
      .prepare(`SELECT flag FROM narrative_flags WHERE user_id = ? ORDER BY flag ASC`)
      .all(userId);
    const repRows = this.raw
      .prepare(`SELECT faction_id, reputation FROM faction_reputations WHERE user_id = ? ORDER BY faction_id ASC`)
      .all(userId);
    const trustRows = this.raw
      .prepare(`SELECT npc_id, trust, betrayed FROM npc_trust WHERE user_id = ? ORDER BY npc_id ASC`)
      .all(userId);

    const factionReputation: Record<string, number> = {};
    for (const row of repRows) {
      factionReputation[String(row.faction_id)] = Number(row.reputation);
    }

    const npcTrust: Record<string, number> = {};
    const npcBetrayed: Record<string, boolean> = {};
    for (const row of trustRows) {
      const npcId = String(row.npc_id);
      npcTrust[npcId] = Number(row.trust);
      npcBetrayed[npcId] = Number(row.betrayed) === 1;
    }

    return {
      flags: flagRows.map((r) => String(r.flag)),
      factionReputation,
      npcTrust,
      npcBetrayed,
    };
  }

  public addFactionRepDelta(userId: string, factionId: string, delta: number): number {
    const row = this.raw
      .prepare(`SELECT reputation FROM faction_reputations WHERE user_id = ? AND faction_id = ?`)
      .get(userId, factionId);
    const current = row ? Number(row.reputation) : 0;
    const updated = clampFactionRep(current + delta);
    this.raw
      .prepare(
        `INSERT INTO faction_reputations (user_id, faction_id, reputation)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, faction_id) DO UPDATE SET reputation = excluded.reputation`
      )
      .run(userId, factionId, updated);
    return updated;
  }

  public addNpcTrustDelta(userId: string, npcId: string, delta: number): number {
    const row = this.raw
      .prepare(`SELECT trust FROM npc_trust WHERE user_id = ? AND npc_id = ?`)
      .get(userId, npcId);
    const current = row ? Number(row.trust) : 0;
    const updated = clampNpcTrust(current + delta);
    this.raw
      .prepare(
        `INSERT INTO npc_trust (user_id, npc_id, trust, betrayed)
         VALUES (?, ?, ?, 0)
         ON CONFLICT(user_id, npc_id) DO UPDATE SET trust = excluded.trust`
      )
      .run(userId, npcId, updated);
    return updated;
  }

  public getCompletedGigIds(userId: string, utcDate: string): Set<string> {
    const rows = this.raw
      .prepare(
        `SELECT gig_id FROM daily_gig_completions WHERE user_id = ? AND utc_date = ?`
      )
      .all(userId, utcDate);
    return new Set(rows.map((r) => String(r.gig_id)));
  }

  public getGachaPity(userId: string, bannerId: string): StoredGachaPity | null {
    const row = this.raw
      .prepare(
        `SELECT banner_id, pulls_since_ssr, pulls_since_sr, guaranteed_featured, total_pulls, rng_seed
         FROM gacha_pity WHERE user_id = ? AND banner_id = ?`
      )
      .get(userId, bannerId);
    if (!row) return null;
    return {
      bannerId: String(row.banner_id),
      pullsSinceSsr: Number(row.pulls_since_ssr),
      pullsSinceSr: Number(row.pulls_since_sr),
      guaranteedFeatured: Number(row.guaranteed_featured) === 1,
      totalPulls: Number(row.total_pulls),
      rngSeed: String(row.rng_seed),
    };
  }

  public getAllGachaPity(userId: string): Record<string, StoredGachaPity> {
    const rows = this.raw
      .prepare(
        `SELECT banner_id, pulls_since_ssr, pulls_since_sr, guaranteed_featured, total_pulls, rng_seed
         FROM gacha_pity WHERE user_id = ?`
      )
      .all(userId);
    const result: Record<string, StoredGachaPity> = {};
    for (const row of rows) {
      const bannerId = String(row.banner_id);
      result[bannerId] = {
        bannerId,
        pullsSinceSsr: Number(row.pulls_since_ssr),
        pullsSinceSr: Number(row.pulls_since_sr),
        guaranteedFeatured: Number(row.guaranteed_featured) === 1,
        totalPulls: Number(row.total_pulls),
        rngSeed: String(row.rng_seed),
      };
    }
    return result;
  }

  public upsertGachaPity(userId: string, state: StoredGachaPity): void {
    this.raw
      .prepare(
        `INSERT INTO gacha_pity (user_id, banner_id, pulls_since_ssr, pulls_since_sr, guaranteed_featured, total_pulls, rng_seed)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, banner_id) DO UPDATE SET
           pulls_since_ssr = excluded.pulls_since_ssr,
           pulls_since_sr = excluded.pulls_since_sr,
           guaranteed_featured = excluded.guaranteed_featured,
           total_pulls = excluded.total_pulls,
           rng_seed = excluded.rng_seed`
      )
      .run(
        userId,
        state.bannerId,
        state.pullsSinceSsr,
        state.pullsSinceSr,
        state.guaranteedFeatured ? 1 : 0,
        state.totalPulls,
        state.rngSeed
      );
  }

  public getClaimedSeasonTiers(userId: string, seasonId: string): number[] {
    const rows = this.raw
      .prepare(
        `SELECT tier FROM season_claims WHERE user_id = ? AND season_id = ? ORDER BY tier ASC`
      )
      .all(userId, seasonId);
    return rows.map((r) => Number(r.tier));
  }
}
