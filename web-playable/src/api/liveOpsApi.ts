import { FALLBACK_MASTER } from '../data/fallbackMaster';
import type {
  ApiMode,
  AuthResponse,
  BannersResponse,
  CloudSaveRecord,
  CompleteGigResponse,
  CraftResponse,
  DailyGig,
  DailyGigsResponse,
  EndingEvaluation,
  EndingsResolution,
  GachaPullResponse,
  InventoryItem,
  LifepathId,
  LifepathResponse,
  MasterDataResponse,
  NarrativeChoiceResponse,
  NarrativeSnapshot,
  NarrativeStateResponse,
  PityState,
  PlayerProfile,
  ProfileResponse,
  PullOutcome,
  Rarity,
  SeasonClaimResponse,
  SeasonCurrentResponse,
} from '../types';

const JWT_STORAGE_KEY = 'sb2047_jwt';
const OFFLINE_STORAGE_KEY = 'sb2047_offline_state_v1';

interface OfflineState {
  profile: PlayerProfile;
  inventory: InventoryItem[];
  narrative: NarrativeSnapshot;
  completedGigs: Record<string, string[]>;
  pityByBanner: Record<string, PityState>;
  claimedTiers: number[];
  cloudSaves: Record<string, CloudSaveRecord>;
}

function defaultOfflineState(): OfflineState {
  const now = new Date().toISOString();
  return {
    profile: {
      userId: 'offline-operative',
      lifepath: null,
      currentDistrict: 'undermarket',
      level: 1,
      credits: 2500,
      neuralKeys: 12,
      chromeShards: 180,
      seasonXp: 1200,
      activePartnerId: 'sera_kang',
      updatedAt: now,
    },
    inventory: [
      { itemId: 'qh_overheat', itemType: 'quickhack', rarity: 'R', quantity: 1, firstAcquiredAt: now },
      { itemId: 'qh_optic_reboot', itemType: 'quickhack', rarity: 'R', quantity: 1, firstAcquiredAt: now },
    ],
    narrative: {
      flags: [],
      factionReputation: {},
      npcTrust: {},
      npcBetrayed: {},
    },
    completedGigs: {},
    pityByBanner: {},
    claimedTiers: [],
    cloudSaves: {},
  };
}

function utcDateToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.trunc(val)));
}

export class LiveOpsApiClient {
  private baseUrl: string;
  private jwt: string | null = null;
  private mode: ApiMode = 'LIVE';
  private masterData: MasterDataResponse = FALLBACK_MASTER;
  private saveVersions: Record<number, number> = {};
  private offlineState: OfflineState;
  private onModeChange?: (mode: ApiMode) => void;
  public lastError: string | null = null;

  constructor(onModeChange?: (mode: ApiMode) => void) {
    this.onModeChange = onModeChange;
    const params = new URLSearchParams(window.location.search);
    const apiParam = params.get('api');
    this.baseUrl = apiParam ? apiParam.replace(/\/+$/, '') : '';
    this.jwt = this.safeGetStorage(JWT_STORAGE_KEY);
    this.offlineState = this.loadOfflineState();
  }

  public getMode(): ApiMode {
    return this.mode;
  }

  public getCachedMasterData(): MasterDataResponse {
    return this.masterData;
  }

  public getAssetUrl(filename: string): string {
    return `${this.baseUrl}/art/${encodeURIComponent(filename)}`;
  }

  private setMode(next: ApiMode): void {
    if (this.mode !== next) {
      this.mode = next;
      this.onModeChange?.(next);
    } else {
      this.onModeChange?.(next);
    }
  }

  private safeGetStorage(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private safeSetStorage(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Storage disabled or full.
    }
  }

  private loadOfflineState(): OfflineState {
    try {
      const raw = this.safeGetStorage(OFFLINE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OfflineState>;
        if (parsed.profile && parsed.narrative) {
          return {
            ...defaultOfflineState(),
            ...parsed,
          };
        }
      }
    } catch {
      // Fall back to fresh offline state.
    }
    return defaultOfflineState();
  }

  private persistOfflineState(): void {
    this.offlineState.profile.updatedAt = new Date().toISOString();
    this.safeSetStorage(OFFLINE_STORAGE_KEY, JSON.stringify(this.offlineState));
  }

  private async fetchJson<T>(
    path: string,
    init: RequestInit = {},
    withAuth = true,
    allowRetry401 = true
  ): Promise<T> {
    const headers = new Headers(init.headers ?? {});
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (withAuth) {
      if (!this.jwt) {
        await this.ensureGuestAuth();
      }
      if (this.jwt) {
        headers.set('Authorization', `Bearer ${this.jwt}`);
      }
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
    } finally {
      window.clearTimeout(timer);
    }

    if (res.status === 401 && withAuth && allowRetry401) {
      this.jwt = null;
      await this.ensureGuestAuth();
      return this.fetchJson<T>(path, init, withAuth, false);
    }

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { error?: { code?: string; message?: string } };
        if (errBody?.error?.message) {
          msg = `${errBody.error.code ?? res.status}: ${errBody.error.message}`;
        }
      } catch {
        // Ignore parse failure.
      }
      const err = new Error(msg) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error('INVALID_JSON_RESPONSE');
    }
  }

  private isOfflineCandidate(error: unknown): boolean {
    if (!error) return true;
    const status = (error as { status?: number }).status;
    if (status === undefined) return true;
    return status === 404 || status >= 500;
  }

  public async ensureGuestAuth(): Promise<AuthResponse | null> {
    try {
      const data = await this.fetchJson<AuthResponse>(
        '/v1/auth/guest',
        { method: 'POST', body: JSON.stringify({}) },
        false,
        false
      );
      this.jwt = data.token;
      this.safeSetStorage(JWT_STORAGE_KEY, data.token);
      this.setMode('LIVE');
      this.lastError = null;
      return data;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.setMode('OFFLINE');
      return null;
    }
  }

  public async getMasterData(): Promise<MasterDataResponse> {
    try {
      const data = await this.fetchJson<MasterDataResponse>('/v1/master-data', { method: 'GET' }, false, false);
      if (data && Array.isArray(data.districts) && data.districts.length > 0) {
        this.masterData = data;
        this.setMode('LIVE');
        this.lastError = null;
        return data;
      }
      throw new Error('Malformed master-data response');
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.setMode('OFFLINE');
      this.masterData = FALLBACK_MASTER;
      return FALLBACK_MASTER;
    }
  }

  public async getProfile(): Promise<ProfileResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<ProfileResponse>('/v1/profile', { method: 'GET' }, true);
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }
    return {
      user: {
        id: 'offline-operative',
        email: 'guest@halcyon9.local',
        username: 'Operative-09',
        isGuest: true,
        createdAt: this.offlineState.profile.updatedAt,
      },
      profile: { ...this.offlineState.profile },
      inventory: this.offlineState.inventory.map((i) => ({ ...i })),
    };
  }

  public async selectLifepath(lifepath: LifepathId): Promise<LifepathResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<LifepathResponse>('/v1/profile/lifepath', {
          method: 'POST',
          body: JSON.stringify({ lifepath }),
        });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const prologue =
      this.masterData.quests.lifepathPrologues.find((p) => p.id === lifepath) ??
      FALLBACK_MASTER.quests.lifepathPrologues[0];
    if (this.offlineState.profile.lifepath !== null) {
      throw Object.assign(new Error('LIFEPATH_ALREADY_SET'), { status: 409 });
    }
    this.offlineState.profile.lifepath = lifepath;
    this.offlineState.profile.currentDistrict = prologue.startDistrictId;
    this.offlineState.profile.credits += prologue.startingCredits;
    const now = new Date().toISOString();
    const item: InventoryItem = {
      itemId: prologue.startingItemId,
      itemType: prologue.startingItemType,
      rarity: 'R',
      quantity: 1,
      firstAcquiredAt: now,
    };
    this.addOfflineInventory(item);
    const updatedFactionRep: Record<string, number> = {};
    for (const [k, v] of Object.entries(prologue.startingFactionRep)) {
      const next = clamp((this.offlineState.narrative.factionReputation[k] ?? 0) + v, -100, 100);
      this.offlineState.narrative.factionReputation[k] = next;
      updatedFactionRep[k] = next;
    }
    this.persistOfflineState();
    return {
      profile: { ...this.offlineState.profile },
      bonus: {
        creditsAdded: prologue.startingCredits,
        startDistrictId: prologue.startDistrictId,
        startingItem: item,
        updatedFactionRep,
      },
    };
  }

  public async saveCloud(slot: number, payload: Record<string, unknown>): Promise<CloudSaveRecord> {
    if (this.mode === 'LIVE') {
      try {
        const body: Record<string, unknown> = { slot, payload };
        if (slot in this.saveVersions) {
          body.version = this.saveVersions[slot];
        }
        const saved = await this.fetchJson<CloudSaveRecord>('/v1/save', {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        this.saveVersions[slot] = saved.version;
        this.setMode('LIVE');
        return saved;
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (status === 409) {
          const existing = await this.fetchJson<CloudSaveRecord>(`/v1/save?slot=${slot}`, { method: 'GET' });
          this.saveVersions[slot] = existing.version;
          const retry = await this.fetchJson<CloudSaveRecord>('/v1/save', {
            method: 'PUT',
            body: JSON.stringify({ slot, version: existing.version, payload }),
          });
          this.saveVersions[slot] = retry.version;
          return retry;
        }
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const key = String(slot);
    const prev = this.offlineState.cloudSaves[key];
    const record: CloudSaveRecord = {
      userId: 'offline-operative',
      slot,
      version: (prev?.version ?? 0) + 1,
      payload,
      updatedAt: new Date().toISOString(),
    };
    this.offlineState.cloudSaves[key] = record;
    this.persistOfflineState();
    return record;
  }

  public async getNarrativeState(): Promise<NarrativeStateResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<NarrativeStateResponse>('/v1/narrative/state', { method: 'GET' });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }
    const resolution = this.evaluateOfflineEndings();
    return {
      flags: [...this.offlineState.narrative.flags],
      factionReputation: { ...this.offlineState.narrative.factionReputation },
      npcTrust: { ...this.offlineState.narrative.npcTrust },
      npcBetrayed: { ...this.offlineState.narrative.npcBetrayed },
      ...resolution,
    };
  }

  public async submitChoice(
    dialogueId: string,
    nodeId: string,
    choiceId: string
  ): Promise<NarrativeChoiceResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<NarrativeChoiceResponse>('/v1/narrative/choice', {
          method: 'POST',
          body: JSON.stringify({ dialogueId, nodeId, choiceId }),
        });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const dlg = this.masterData.dialogues.find((d) => d.id === dialogueId);
    const node = dlg?.nodes.find((n) => n.id === nodeId);
    const choice = node?.choices.find((c) => c.id === choiceId);
    if (!dlg || !node || !choice) {
      throw new Error('DIALOGUE_CHOICE_NOT_FOUND');
    }
    if (choice.lifepathCheck && this.offlineState.profile.lifepath !== choice.lifepathCheck) {
      throw Object.assign(new Error(`Requires lifepath: ${choice.lifepathCheck}`), { status: 403 });
    }

    const flagSet = new Set(this.offlineState.narrative.flags);
    const flagsAdded: string[] = [];
    const flagsCleared: string[] = [];
    for (const f of choice.setsFlags ?? []) {
      if (!flagSet.has(f)) {
        flagSet.add(f);
        flagsAdded.push(f);
      }
    }
    for (const f of choice.clearsFlags ?? []) {
      if (flagSet.delete(f)) {
        flagsCleared.push(f);
      }
    }
    this.offlineState.narrative.flags = Array.from(flagSet);

    const updatedFactionRep: Record<string, number> = {};
    for (const [k, delta] of Object.entries(choice.factionRepDelta ?? {})) {
      const next = clamp((this.offlineState.narrative.factionReputation[k] ?? 0) + delta, -100, 100);
      this.offlineState.narrative.factionReputation[k] = next;
      updatedFactionRep[k] = next;
    }

    const updatedNpcTrust: Record<string, number> = {};
    for (const [k, delta] of Object.entries(choice.npcTrustDelta ?? {})) {
      const next = clamp((this.offlineState.narrative.npcTrust[k] ?? 0) + delta, 0, 100);
      this.offlineState.narrative.npcTrust[k] = next;
      updatedNpcTrust[k] = next;
    }

    this.persistOfflineState();
    const resolution = this.evaluateOfflineEndings();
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
      state: {
        flags: [...this.offlineState.narrative.flags],
        factionReputation: { ...this.offlineState.narrative.factionReputation },
        npcTrust: { ...this.offlineState.narrative.npcTrust },
        npcBetrayed: { ...this.offlineState.narrative.npcBetrayed },
      },
      ...resolution,
    };
  }

  public async getEndings(): Promise<EndingsResolution> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<EndingsResolution>('/v1/narrative/endings', { method: 'GET' });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }
    return this.evaluateOfflineEndings();
  }

  public async getDailyGigs(): Promise<DailyGigsResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<DailyGigsResponse>('/v1/gigs/daily', { method: 'GET' });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const utcDate = utcDateToday();
    const compact = utcDate.replace(/-/g, '');
    const done = new Set(this.offlineState.completedGigs[utcDate] ?? []);
    const templates = this.masterData.quests.dailyGigTemplates;
    const districts: Array<'sky_spire' | 'undermarket' | 'dead_tide'> = [
      'sky_spire',
      'undermarket',
      'dead_tide',
    ];
    const gigs: DailyGig[] = districts.map((districtId) => {
      const pool = templates.filter((t) => t.districtId === districtId);
      const tpl = pool[0] ?? templates[0];
      const gigId = `daily_${compact}_${districtId}_${tpl.id}`;
      const giver = this.masterData.characters.find((c) => c.districtId === districtId)?.id ?? 'mama_solis';
      const faction = this.masterData.districts.find((d) => d.id === districtId)?.factions[0] ?? 'civic_front';
      return {
        gigId,
        templateId: tpl.id,
        utcDate,
        districtId,
        factionId: faction,
        giverNpcId: giver,
        titleKey: tpl.titleKey,
        descKey: tpl.descKey,
        type: tpl.type,
        difficulty: tpl.difficulty,
        rewards: { ...tpl.rewards },
        completed: done.has(gigId),
      };
    });
    return { utcDate, gigs };
  }

  public async completeGig(gigId: string): Promise<CompleteGigResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<CompleteGigResponse>(
          `/v1/gigs/${encodeURIComponent(gigId)}/complete`,
          { method: 'POST', body: JSON.stringify({}) }
        );
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const daily = await this.getDailyGigs();
    const gig = daily.gigs.find((g) => g.gigId === gigId);
    if (!gig) throw new Error('GIG_NOT_FOUND');
    const done = new Set(this.offlineState.completedGigs[daily.utcDate] ?? []);
    if (done.has(gigId)) throw Object.assign(new Error('GIG_ALREADY_COMPLETED'), { status: 409 });
    done.add(gigId);
    this.offlineState.completedGigs[daily.utcDate] = Array.from(done);
    this.offlineState.profile.credits += gig.rewards.credits;
    this.offlineState.profile.neuralKeys += gig.rewards.neuralKeys;
    this.offlineState.profile.chromeShards += gig.rewards.chromeShards;
    this.offlineState.profile.seasonXp = Math.min(30000, this.offlineState.profile.seasonXp + gig.rewards.seasonXp);
    this.persistOfflineState();
    return {
      gigId,
      utcDate: daily.utcDate,
      completedAt: new Date().toISOString(),
      rewardsGranted: { ...gig.rewards },
      profile: { ...this.offlineState.profile },
      unlockedSeasonTier: Math.min(30, Math.floor(this.offlineState.profile.seasonXp / 1000)),
    };
  }

  public async getBanners(): Promise<BannersResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<BannersResponse>('/v1/banners', { method: 'GET' });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }
    return {
      pityRules: {
        ...this.masterData.liveops.economy.pity,
        featuredRateUpChance: 0.5,
      },
      salvageValues: { ...this.masterData.liveops.economy.salvageValues },
      craftCosts: { ...this.masterData.liveops.economy.craftCosts },
      banners: this.masterData.liveops.banners.map((b) => ({
        ...b,
        pityState: this.offlineState.pityByBanner[b.id] ?? {
          bannerId: b.id,
          pullsSinceSsr: 0,
          pullsSinceSr: 0,
          guaranteedFeatured: false,
          totalPulls: 0,
        },
      })),
    };
  }

  public async pullGacha(bannerId: string, count: 1 | 10): Promise<GachaPullResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<GachaPullResponse>('/v1/gacha/pull', {
          method: 'POST',
          body: JSON.stringify({ bannerId, count }),
        });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const banner = this.masterData.liveops.banners.find((b) => b.id === bannerId);
    if (!banner) throw new Error('BANNER_NOT_FOUND');
    const keyCost = count === 1 ? banner.pullCostKeys.single : banner.pullCostKeys.multi;
    if (this.offlineState.profile.neuralKeys < keyCost) {
      throw Object.assign(new Error(`Insufficient Neural Keys (${this.offlineState.profile.neuralKeys}/${keyCost})`), {
        status: 400,
      });
    }

    const pity = this.offlineState.pityByBanner[bannerId] ?? {
      bannerId,
      pullsSinceSsr: 0,
      pullsSinceSr: 0,
      guaranteedFeatured: false,
      totalPulls: 0,
    };
    const eco = this.masterData.liveops.economy;
    const pulls: PullOutcome[] = [];
    let shardsTotal = 0;

    for (let i = 0; i < count; i += 1) {
      pity.pullsSinceSsr += 1;
      pity.pullsSinceSr += 1;
      pity.totalPulls += 1;
      const isHardPity = pity.pullsSinceSsr >= eco.pity.hardPity;
      const isSoftPity = pity.pullsSinceSsr >= eco.pity.softPityStart;
      const ssrProb = isHardPity
        ? 1
        : isSoftPity
          ? Math.min(1, eco.pity.ssrBaseRate + (pity.pullsSinceSsr - eco.pity.softPityStart + 1) * eco.pity.softPityStep)
          : eco.pity.ssrBaseRate;
      const roll = Math.random();
      let rarity: Rarity = 'R';
      let wasSrGuarantee = false;
      if (roll < ssrProb) {
        rarity = 'SSR';
      } else if (pity.pullsSinceSr >= eco.pity.srGuaranteeInterval) {
        rarity = 'SR';
        wasSrGuarantee = true;
      } else if (roll < ssrProb + eco.pity.srBaseRate) {
        rarity = 'SR';
      }

      const poolByRarity = banner.pool.filter((p) => p.rarity === rarity);
      const chosen = poolByRarity[Math.floor(Math.random() * poolByRarity.length)] ?? banner.pool[0];
      const isFeatured = rarity === 'SSR' && banner.featuredSsrIds.includes(chosen.itemId);
      const existing = this.offlineState.inventory.find((inv) => inv.itemId === chosen.itemId);
      const isDuplicate = Boolean(existing);
      const shardsAwarded = isDuplicate ? eco.salvageValues[rarity] : 0;
      shardsTotal += shardsAwarded;
      this.addOfflineInventory({
        itemId: chosen.itemId,
        itemType: chosen.itemType,
        rarity,
        quantity: 1,
        firstAcquiredAt: new Date().toISOString(),
      });
      if (rarity === 'SSR') {
        pity.pullsSinceSsr = 0;
        pity.pullsSinceSr = 0;
        pity.guaranteedFeatured = !isFeatured;
      } else if (rarity === 'SR') {
        pity.pullsSinceSr = 0;
      }
      pulls.push({
        itemId: chosen.itemId,
        itemType: chosen.itemType,
        rarity,
        isFeatured,
        isDuplicate,
        shardsAwarded,
        wasSoftPity: isSoftPity && rarity === 'SSR' && !isHardPity,
        wasHardPity: isHardPity,
        wasSrGuarantee,
        pullNumberSinceLastSsr: pity.pullsSinceSsr,
        totalPullIndex: pity.totalPulls,
        ssrProbabilityUsed: ssrProb,
      });
    }

    this.offlineState.pityByBanner[bannerId] = pity;
    this.offlineState.profile.neuralKeys -= keyCost;
    this.offlineState.profile.chromeShards += shardsTotal;
    this.persistOfflineState();
    return {
      bannerId,
      count,
      keysSpent: keyCost,
      shardsAwardedTotal: shardsTotal,
      pulls,
      pityState: { ...pity },
      currencies: {
        credits: this.offlineState.profile.credits,
        neuralKeys: this.offlineState.profile.neuralKeys,
        chromeShards: this.offlineState.profile.chromeShards,
        seasonXp: this.offlineState.profile.seasonXp,
      },
    };
  }

  public async craftItem(itemId: string): Promise<CraftResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<CraftResponse>('/v1/craft', {
          method: 'POST',
          body: JSON.stringify({ itemId }),
        });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const cw = this.masterData.cyberware.find((c) => c.id === itemId);
    const qh = this.masterData.quickhacks.find((q) => q.id === itemId);
    const entry = cw
      ? { itemType: 'cyberware' as const, rarity: cw.rarity, cost: cw.craftShardCost }
      : qh
        ? { itemType: 'quickhack' as const, rarity: qh.rarity, cost: qh.craftShardCost }
        : null;
    if (!entry) throw new Error('ITEM_NOT_FOUND');
    if (this.offlineState.inventory.some((i) => i.itemId === itemId)) {
      throw Object.assign(new Error('ITEM_ALREADY_OWNED'), { status: 409 });
    }
    if (this.offlineState.profile.chromeShards < entry.cost) {
      throw Object.assign(new Error('INSUFFICIENT_CHROME_SHARDS'), { status: 400 });
    }
    this.offlineState.profile.chromeShards -= entry.cost;
    const inv: InventoryItem = {
      itemId,
      itemType: entry.itemType,
      rarity: entry.rarity,
      quantity: 1,
      firstAcquiredAt: new Date().toISOString(),
    };
    this.addOfflineInventory(inv);
    this.persistOfflineState();
    return {
      itemId,
      itemType: entry.itemType,
      rarity: entry.rarity,
      shardsSpent: entry.cost,
      remainingChromeShards: this.offlineState.profile.chromeShards,
      inventoryItem: inv,
    };
  }

  public async getSeason(): Promise<SeasonCurrentResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<SeasonCurrentResponse>('/v1/season/current', { method: 'GET' });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const s = this.masterData.liveops.season;
    const unlockedTier = Math.min(s.maxTier, Math.floor(this.offlineState.profile.seasonXp / s.xpPerTier));
    const claimedSet = new Set(this.offlineState.claimedTiers);
    return {
      seasonId: s.id,
      nameKey: s.nameKey,
      xpPerTier: s.xpPerTier,
      maxTier: s.maxTier,
      seasonXp: this.offlineState.profile.seasonXp,
      unlockedTier,
      claimedTiers: [...this.offlineState.claimedTiers],
      tiers: s.tiers.map((t) => ({
        tier: t.tier,
        requiredXp: t.tier * s.xpPerTier,
        isUnlocked: t.tier <= unlockedTier,
        isClaimed: claimedSet.has(t.tier),
        freeReward: t.freeReward,
        passReward: t.passReward,
      })),
    };
  }

  public async claimSeasonTier(tier: number): Promise<SeasonClaimResponse> {
    if (this.mode === 'LIVE') {
      try {
        const data = await this.fetchJson<SeasonClaimResponse>(`/v1/season/claim/${tier}`, {
          method: 'POST',
          body: JSON.stringify({}),
        });
        this.setMode('LIVE');
        return data;
      } catch (err) {
        if (!this.isOfflineCandidate(err)) throw err;
        this.lastError = err instanceof Error ? err.message : String(err);
        this.setMode('OFFLINE');
      }
    }

    const s = this.masterData.liveops.season;
    const unlocked = Math.min(s.maxTier, Math.floor(this.offlineState.profile.seasonXp / s.xpPerTier));
    const tierData = s.tiers.find((t) => t.tier === tier);
    if (!tierData || tier > unlocked) {
      throw Object.assign(new Error('SEASON_TIER_LOCKED'), { status: 400 });
    }
    if (this.offlineState.claimedTiers.includes(tier)) {
      throw Object.assign(new Error('SEASON_TIER_ALREADY_CLAIMED'), { status: 409 });
    }
    this.offlineState.claimedTiers.push(tier);
    this.offlineState.profile.credits += tierData.freeReward.credits ?? 0;
    this.offlineState.profile.neuralKeys += tierData.freeReward.neuralKeys ?? 0;
    this.offlineState.profile.chromeShards += tierData.freeReward.chromeShards ?? 0;
    this.persistOfflineState();
    return {
      seasonId: s.id,
      tier,
      claimedAt: new Date().toISOString(),
      rewardsGranted: tierData.freeReward,
      claimedTiers: [...this.offlineState.claimedTiers],
      profile: { ...this.offlineState.profile },
    };
  }

  private addOfflineInventory(item: InventoryItem): void {
    const existing = this.offlineState.inventory.find((i) => i.itemId === item.itemId);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      this.offlineState.inventory.push(item);
    }
  }

  private evaluateOfflineEndings(): EndingsResolution {
    const flagSet = new Set(this.offlineState.narrative.flags);
    const endings: EndingEvaluation[] = this.masterData.quests.endings.map((rule) => {
      const missing: string[] = [];
      let met = 0;
      for (const f of rule.requiredFlags) {
        if (flagSet.has(f)) met += 1;
        else missing.push(`flag:${f}`);
      }
      for (const f of rule.forbiddenFlags) {
        if (!flagSet.has(f)) met += 1;
        else missing.push(`forbidden_flag:${f}`);
      }
      for (const [k, v] of Object.entries(rule.minFactionRep)) {
        if ((this.offlineState.narrative.factionReputation[k] ?? 0) >= v) met += 1;
        else missing.push(`faction:${k}>=${v}`);
      }
      for (const [k, v] of Object.entries(rule.minNpcTrust)) {
        if ((this.offlineState.narrative.npcTrust[k] ?? 0) >= v) met += 1;
        else missing.push(`npc_trust:${k}>=${v}`);
      }
      const isEligible = missing.length === 0;
      return {
        endingId: rule.id,
        titleKey: rule.titleKey,
        summaryKey: rule.summaryKey,
        epilogueKey: rule.epilogueKey,
        priority: rule.priority,
        isEligible,
        usedFallback: false,
        score: isEligible ? rule.priority * 100 + met : met,
        missingRequirements: missing,
      };
    });
    endings.sort((a, b) => b.priority - a.priority);
    const eligible = endings.find((e) => e.isEligible);
    if (eligible) return { resolvedEnding: eligible, endings };
    const fallback = endings.find((e) => e.endingId === 'ending_civic_liberation') ?? endings[0];
    return {
      resolvedEnding: { ...fallback, usedFallback: true },
      endings,
    };
  }
}
