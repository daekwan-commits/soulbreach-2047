import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp, type AppInstance } from '../app';
import { loadConfig } from '../config';
import {
  buildGachaConfig,
  computeSsrProbability,
  pullMany,
  resolveBannerPool,
  SplitMix64,
} from '../gachaEngine';

interface ApiResponse<T = Record<string, unknown>> {
  status: number;
  body: T;
  headers: Headers;
}

describe('SOULBREACH 2047 LiveOps Backend Integration Suite', () => {
  let app: AppInstance;
  let baseUrl: string;

  const request = async <T = Record<string, any>>(
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {}
  ): Promise<ApiResponse<T>> => {
    const headers: Record<string, string> = {};
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    let bodyStr: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      bodyStr = JSON.stringify(options.body);
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: bodyStr,
    });
    const text = await res.text();
    const json = text.length > 0 ? (JSON.parse(text) as T) : ({} as T);
    return { status: res.status, body: json, headers: res.headers };
  };

  const createGuest = async () => {
    const res = await request('/v1/auth/guest', { method: 'POST', body: {} });
    assert.equal(res.status, 201);
    return {
      token: res.body.token as string,
      userId: res.body.user.id as string,
      profile: res.body.profile,
    };
  };

  before(async () => {
    const config = loadConfig({
      port: 0,
      host: '127.0.0.1',
      dbPath: ':memory:',
      jwtSecret: 'test-secret-soulbreach-2047',
    });
    app = createApp(config);
    await new Promise<void>((resolve) => {
      app.server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = app.server.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await app.close();
  });

  it('health endpoint and master-data catalog counts/version/i18n', async () => {
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    assert.equal(typeof health.body.dataVersion, 'string');
    assert.equal(health.body.dataVersion.length, 64);
    assert.equal(health.headers.get('access-control-allow-origin'), '*');

    const full = await request('/v1/master-data');
    assert.equal(full.status, 200);
    assert.equal(full.body.version, health.body.dataVersion);
    assert.equal(full.body.counts.districts, 3);
    assert.equal(full.body.counts.factions, 5);
    assert.equal(full.body.counts.characters, 8);
    assert.equal(full.body.counts.cyberware, 18);
    assert.equal(full.body.counts.quickhacks, 12);
    assert.equal(full.body.counts.i18nKeysKo, 730);
    assert.equal(full.body.counts.i18nKeysEn, 730);
    assert.equal(Object.keys(full.body.i18n.ko).length, 730);
    assert.equal(Object.keys(full.body.i18n.en).length, 730);

    const koOnly = await request('/v1/master-data?lang=ko');
    assert.equal(koOnly.status, 200);
    assert.equal(koOnly.body.lang, 'ko');
    assert.equal(Object.keys(koOnly.body.strings).length, 730);
    assert.equal(koOnly.body.i18n.en, undefined);

    const badLang = await request('/v1/master-data?lang=jp');
    assert.equal(badLang.status, 400);
    assert.equal(badLang.body.error.code, 'UNSUPPORTED_LANG');
  });

  it('auth lifecycle: guest, register, duplicate 409, login, wrong password 401, missing/invalid JWT 401', async () => {
    const missingAuth = await request('/v1/profile');
    assert.equal(missingAuth.status, 401);
    assert.equal(missingAuth.body.error.code, 'AUTH_REQUIRED');

    const invalidAuth = await request('/v1/profile', { token: 'not.a.jwt' });
    assert.equal(invalidAuth.status, 401);

    const guest = await createGuest();
    assert.equal(guest.profile.credits, 5000);
    assert.equal(guest.profile.neuralKeys, 20);
    assert.equal(guest.profile.chromeShards, 120);

    const reg = await request('/v1/auth/register', {
      method: 'POST',
      body: {
        email: 'Vega@Halcyon.dev',
        username: 'VegaRunner',
        password: 'strong-password-2047',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.email, 'vega@halcyon.dev');
    assert.equal(reg.body.user.isGuest, false);
    assert.equal(reg.body.user.passwordHash, undefined);
    assert.equal(reg.body.user.salt, undefined);

    const dup = await request('/v1/auth/register', {
      method: 'POST',
      body: {
        email: 'vega@halcyon.dev',
        username: 'VegaClone',
        password: 'strong-password-2047',
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'EMAIL_ALREADY_EXISTS');

    const loginOk = await request('/v1/auth/login', {
      method: 'POST',
      body: { email: 'vega@halcyon.dev', password: 'strong-password-2047' },
    });
    assert.equal(loginOk.status, 200);
    assert.equal(loginOk.body.user.id, reg.body.user.id);

    const loginBad = await request('/v1/auth/login', {
      method: 'POST',
      body: { email: 'vega@halcyon.dev', password: 'wrong-password' },
    });
    assert.equal(loginBad.status, 401);
    assert.equal(loginBad.body.error.code, 'INVALID_CREDENTIALS');

    const profileRes = await request('/v1/profile', { token: loginOk.body.token });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.user.username, 'VegaRunner');
  });

  it('profile lifepath bonus applies once and rejects invalid/duplicate selections', async () => {
    const guest = await createGuest();

    const invalid = await request('/v1/profile/lifepath', {
      method: 'POST',
      token: guest.token,
      body: { lifepath: 'nomad_hacker' },
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, 'INVALID_LIFEPATH');

    const apply = await request('/v1/profile/lifepath', {
      method: 'POST',
      token: guest.token,
      body: { lifepath: 'corpo_auditor' },
    });
    assert.equal(apply.status, 200);
    assert.equal(apply.body.profile.lifepath, 'corpo_auditor');
    assert.equal(apply.body.profile.currentDistrict, 'sky_spire');
    assert.equal(apply.body.profile.credits, 5000 + 1500);
    assert.equal(apply.body.bonus.startingItem.itemId, 'cw_opt_kiro_lite');
    assert.equal(apply.body.bonus.updatedFactionRep.orbis_kagura, 10);
    assert.equal(apply.body.bonus.updatedFactionRep.pacifica_watch, 5);

    const second = await request('/v1/profile/lifepath', {
      method: 'POST',
      token: guest.token,
      body: { lifepath: 'street_fixer' },
    });
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, 'LIFEPATH_ALREADY_SET');
  });

  it('cloud save PUT/GET round-trip with optimistic version conflict protection', async () => {
    const guest = await createGuest();

    const missing = await request('/v1/save?slot=0', { token: guest.token });
    assert.equal(missing.status, 404);

    const put1 = await request('/v1/save', {
      method: 'PUT',
      token: guest.token,
      body: { slot: 0, version: 0, payload: { district: 'sky_spire', hp: 100, act: 1 } },
    });
    assert.equal(put1.status, 200);
    assert.equal(put1.body.version, 1);

    const get1 = await request('/v1/save?slot=0', { token: guest.token });
    assert.equal(get1.status, 200);
    assert.equal(get1.body.version, 1);
    assert.deepEqual(get1.body.payload, { district: 'sky_spire', hp: 100, act: 1 });

    const stale = await request('/v1/save', {
      method: 'PUT',
      token: guest.token,
      body: { slot: 0, version: 0, payload: { district: 'dead_tide', hp: 50, act: 2 } },
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'SAVE_VERSION_CONFLICT');

    const put2 = await request('/v1/save', {
      method: 'PUT',
      token: guest.token,
      body: { slot: 0, version: 1, payload: { district: 'undermarket', hp: 85, act: 2 } },
    });
    assert.equal(put2.status, 200);
    assert.equal(put2.body.version, 2);

    const putUpsert = await request('/v1/save', {
      method: 'PUT',
      token: guest.token,
      body: { slot: 0, payload: { district: 'dead_tide', hp: 92, act: 3 } },
    });
    assert.equal(putUpsert.status, 200);
    assert.equal(putUpsert.body.version, 3);
  });

  it('narrative choices enforce lifepathCheck, clamp rep/trust, and resolve canonical ending eligibility', async () => {
    const guest = await createGuest();

    // Assign street_fixer first so blackwall_diver choice is denied (403)
    const lp = await request('/v1/profile/lifepath', {
      method: 'POST',
      token: guest.token,
      body: { lifepath: 'street_fixer' },
    });
    assert.equal(lp.status, 200);

    const denied = await request('/v1/narrative/choice', {
      method: 'POST',
      token: guest.token,
      body: { dialogueId: 'dlg_08_zero_dive', nodeId: 'n1', choiceId: 'c1b' },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.body.error.code, 'LIFEPATH_REQUIRED');

    // Initial state has no eligible ending (uses fallback civic liberation)
    const initialEndings = await request('/v1/narrative/endings', { token: guest.token });
    assert.equal(initialEndings.status, 200);
    assert.equal(initialEndings.body.endings.length, 3);
    assert.equal(initialEndings.body.resolvedEnding.usedFallback, true);
    assert.equal(initialEndings.body.resolvedEnding.isEligible, false);

    // Apply real choices from dialogues.json to qualify for ending_blackwall_singularity
    const c1 = await request('/v1/narrative/choice', {
      method: 'POST',
      token: guest.token,
      body: { dialogueId: 'dlg_08_zero_dive', nodeId: 'n1', choiceId: 'c1a' },
    });
    assert.equal(c1.status, 200);
    assert.deepEqual(c1.body.flagsAdded, ['nyx_handshake_complete']);

    const c2 = await request('/v1/narrative/choice', {
      method: 'POST',
      token: guest.token,
      body: { dialogueId: 'dlg_11_act2_pivot_blackwall_echo', nodeId: 'n1', choiceId: 'c1a' },
    });
    assert.equal(c2.status, 200);

    const c3 = await request('/v1/narrative/choice', {
      method: 'POST',
      token: guest.token,
      body: { dialogueId: 'dlg_12_act3_zero_elevation', nodeId: 'n1', choiceId: 'c1b' },
    });
    assert.equal(c3.status, 200);
    assert.equal(c3.body.resolvedEnding.endingId, 'ending_blackwall_singularity');
    assert.equal(c3.body.resolvedEnding.isEligible, true);
    assert.equal(c3.body.resolvedEnding.usedFallback, false);

    const endingsCheck = await request('/v1/narrative/endings', { token: guest.token });
    assert.equal(endingsCheck.status, 200);
    assert.equal(endingsCheck.body.resolvedEnding.endingId, 'ending_blackwall_singularity');

    // Clamp faction rep at +100 and NPC trust at +100 through repeated dialogue choices
    for (let i = 0; i < 4; i += 1) {
      await request('/v1/narrative/choice', {
        method: 'POST',
        token: guest.token,
        body: { dialogueId: 'dlg_12_act3_zero_elevation', nodeId: 'n1', choiceId: 'c1b' },
      });
    }
    const stateAfter = await request('/v1/narrative/state', { token: guest.token });
    assert.equal(stateAfter.status, 200);
    assert.equal(stateAfter.body.factionReputation.blackwall_syndicate, 100);
    assert.equal(stateAfter.body.npcTrust.zero_mori, 100);

    // Unknown dialogue choice -> 404
    const badChoice = await request('/v1/narrative/choice', {
      method: 'POST',
      token: guest.token,
      body: { dialogueId: 'dlg_08_zero_dive', nodeId: 'n1', choiceId: 'nope' },
    });
    assert.equal(badChoice.status, 404);
  });

  it('daily gigs return 3 deterministic district gigs, reward completion, reject duplicate 409 and invalid 404', async () => {
    const guest = await createGuest();

    // Deterministic preview for fixed date
    const fixed1 = await request('/v1/gigs/daily?date=2026-12-29', { token: guest.token });
    const fixed2 = await request('/v1/gigs/daily?date=2026-12-29', { token: guest.token });
    assert.equal(fixed1.status, 200);
    assert.equal(fixed1.body.gigs.length, 3);
    assert.deepEqual(
      fixed1.body.gigs.map((g: any) => g.districtId),
      ['sky_spire', 'undermarket', 'dead_tide']
    );
    assert.deepEqual(fixed1.body.gigs, fixed2.body.gigs);

    const badDate = await request('/v1/gigs/daily?date=2026-13-45', { token: guest.token });
    assert.equal(badDate.status, 400);

    const todayRes = await request('/v1/gigs/daily', { token: guest.token });
    assert.equal(todayRes.status, 200);
    assert.equal(todayRes.body.gigs.length, 3);

    const firstGig = todayRes.body.gigs[0];
    const invalidGig = await request('/v1/gigs/gig_nonexistent_999/complete', {
      method: 'POST',
      token: guest.token,
    });
    assert.equal(invalidGig.status, 404);

    const complete = await request(`/v1/gigs/${encodeURIComponent(firstGig.gigId)}/complete`, {
      method: 'POST',
      token: guest.token,
    });
    assert.equal(complete.status, 200);
    assert.equal(complete.body.profile.credits, 5000 + firstGig.rewards.credits);
    assert.equal(complete.body.profile.neuralKeys, 20 + firstGig.rewards.neuralKeys);
    assert.equal(complete.body.profile.chromeShards, 120 + firstGig.rewards.chromeShards);
    assert.equal(complete.body.profile.seasonXp, firstGig.rewards.seasonXp);

    const duplicate = await request(`/v1/gigs/${encodeURIComponent(firstGig.gigId)}/complete`, {
      method: 'POST',
      token: guest.token,
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'GIG_ALREADY_COMPLETED');

    const refreshed = await request('/v1/gigs/daily', { token: guest.token });
    const refreshedFirst = refreshed.body.gigs.find((g: any) => g.gigId === firstGig.gigId);
    assert.equal(refreshedFirst.completed, true);
  });

  it('gacha pity math, 10x SR guarantee, duplicate salvage, insufficient keys 400, and 80-pull hard pity SSR guarantee', async () => {
    const gachaCfg = buildGachaConfig(app.masterData.liveops.economy);
    assert.equal(computeSsrProbability(1, gachaCfg), 0.008);
    assert.equal(computeSsrProbability(64, gachaCfg), 0.008);
    assert.ok(Math.abs(computeSsrProbability(65, gachaCfg) - 0.068) < 1e-12);
    assert.ok(Math.abs(computeSsrProbability(79, gachaCfg) - 0.908) < 1e-12);
    assert.equal(computeSsrProbability(80, gachaCfg), 1.0);

    // Public banners endpoint works without auth
    const pubBanners = await request('/v1/banners');
    assert.equal(pubBanners.status, 200);
    assert.equal(pubBanners.body.banners.length, 2);
    assert.equal(pubBanners.body.banners[0].pityState, undefined);

    const guest = await createGuest();
    const authBanners = await request('/v1/banners', { token: guest.token });
    assert.equal(authBanners.status, 200);
    assert.equal(authBanners.body.banners[0].pityState.totalPulls, 0);

    const badCount = await request('/v1/gacha/pull', {
      method: 'POST',
      token: guest.token,
      body: { bannerId: 'banner_soul_sync_01', count: 5 },
    });
    assert.equal(badCount.status, 400);

    // Execute two 10x pulls (consumes all 20 starter keys)
    const pull10a = await request('/v1/gacha/pull', {
      method: 'POST',
      token: guest.token,
      body: { bannerId: 'banner_soul_sync_01', count: 10 },
    });
    assert.equal(pull10a.status, 200);
    assert.equal(pull10a.body.pulls.length, 10);
    assert.ok(
      pull10a.body.pulls.some((p: any) => p.rarity === 'SR' || p.rarity === 'SSR'),
      '10-pull must guarantee at least one SR or SSR'
    );
    assert.equal(pull10a.body.currencies.neuralKeys, 10);

    const pull10b = await request('/v1/gacha/pull', {
      method: 'POST',
      token: guest.token,
      body: { bannerId: 'banner_soul_sync_01', count: 10 },
    });
    assert.equal(pull10b.status, 200);
    assert.equal(pull10b.body.currencies.neuralKeys, 0);

    // Insufficient keys -> 400
    const noKeys = await request('/v1/gacha/pull', {
      method: 'POST',
      token: guest.token,
      body: { bannerId: 'banner_soul_sync_01', count: 1 },
    });
    assert.equal(noKeys.status, 400);
    assert.equal(noKeys.body.error.code, 'INSUFFICIENT_NEURAL_KEYS');

    // Duplicate salvage check: verify exact shard values against returned pulls
    const expectedSalvage = { R: 15, SR: 60, SSR: 240 } as const;
    const allPulls = [...pull10a.body.pulls, ...pull10b.body.pulls];
    let recomputedShards = 0;
    for (const p of allPulls) {
      if (p.isDuplicate) {
        assert.equal(p.shardsAwarded, expectedSalvage[p.rarity as 'R' | 'SR' | 'SSR']);
        recomputedShards += p.shardsAwarded;
      } else {
        assert.equal(p.shardsAwarded, 0);
      }
    }
    assert.equal(pull10b.body.currencies.chromeShards, 120 + recomputedShards);

    // Full 80-pull live HTTP run from 0 pity guarantees at least one SSR
    const pityGuest = await createGuest();
    app.db.raw
      .prepare('UPDATE player_profiles SET neural_keys = ? WHERE user_id = ?')
      .run(81, pityGuest.userId);

    const httpPulls: any[] = [];
    for (let i = 0; i < 8; i += 1) {
      const batch = await request('/v1/gacha/pull', {
        method: 'POST',
        token: pityGuest.token,
        body: { bannerId: 'banner_soul_sync_01', count: 10 },
      });
      assert.equal(batch.status, 200);
      httpPulls.push(...batch.body.pulls);
    }

    assert.equal(httpPulls.length, 80);
    assert.ok(httpPulls.some((p) => p.rarity === 'SSR'), '80 pulls must yield at least one SSR');
    assert.ok(
      httpPulls.some((p) => p.isDuplicate),
      '80 pulls on a 26-item pool must yield duplicate salvage'
    );

    // Explicit pull-80 hard pity + featured SSR guarantee test over live HTTP
    app.db.upsertGachaPity(pityGuest.userId, {
      bannerId: 'banner_soul_sync_01',
      pullsSinceSsr: 79,
      pullsSinceSr: 9,
      guaranteedFeatured: true,
      totalPulls: 79,
      rngSeed: '42',
    });

    const hardPityPull = await request('/v1/gacha/pull', {
      method: 'POST',
      token: pityGuest.token,
      body: { bannerId: 'banner_soul_sync_01', count: 1 },
    });
    assert.equal(hardPityPull.status, 200);
    const outcome80 = hardPityPull.body.pulls[0];
    assert.equal(outcome80.rarity, 'SSR');
    assert.equal(outcome80.wasHardPity, true);
    assert.equal(outcome80.isFeatured, true);
    assert.equal(outcome80.pullNumberSinceLastSsr, 80);
    assert.equal(outcome80.ssrProbabilityUsed, 1.0);

    // Verify pity reset after hard pity SSR
    const afterPity = await request('/v1/banners', { token: pityGuest.token });
    const bState = afterPity.body.banners.find((b: any) => b.id === 'banner_soul_sync_01').pityState;
    assert.equal(bState.pullsSinceSsr, 0);
    assert.equal(bState.pullsSinceSr, 0);
    assert.equal(bState.guaranteedFeatured, false);
    assert.equal(bState.totalPulls, 80);

    // Direct engine check: hard pity triggers even when RNG roll is 0.9999... (highest possible)
    const banner = app.masterData.bannerById.get('banner_soul_sync_01')!;
    const pool = resolveBannerPool(banner);
    const forcedPity = pullMany(
      1,
      { pullsSinceSsr: 79, pullsSinceSr: 9, guaranteedFeatured: false, totalPulls: 79 },
      new Set<string>(),
      pool,
      new SplitMix64(123456789n),
      gachaCfg
    );
    assert.equal(forcedPity[0].rarity, 'SSR');
    assert.equal(forcedPity[0].wasHardPity, true);
    assert.equal(forcedPity[0].ssrProbabilityUsed, 1.0);
  });

  it('deterministic crafting: craft succeeds, duplicate 409, insufficient shards 400, unknown item 404', async () => {
    const guest = await createGuest(); // starts with 120 Chrome Shards

    const unknown = await request('/v1/craft', {
      method: 'POST',
      token: guest.token,
      body: { itemId: 'cw_nonexistent_999' },
    });
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error.code, 'ITEM_NOT_FOUND');

    // Craft R item (60 shards)
    const crafted = await request('/v1/craft', {
      method: 'POST',
      token: guest.token,
      body: { itemId: 'cw_os_street_deck_mk2' },
    });
    assert.equal(crafted.status, 200);
    assert.equal(crafted.body.shardsSpent, 60);
    assert.equal(crafted.body.remainingChromeShards, 60);
    assert.equal(crafted.body.inventoryItem.itemId, 'cw_os_street_deck_mk2');

    // Duplicate craft -> 409
    const dup = await request('/v1/craft', {
      method: 'POST',
      token: guest.token,
      body: { itemId: 'cw_os_street_deck_mk2' },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'ITEM_ALREADY_OWNED');

    // Insufficient shards for SSR item (60 < 960) -> 400
    const insufficient = await request('/v1/craft', {
      method: 'POST',
      token: guest.token,
      body: { itemId: 'cw_os_kagura_sovereign' },
    });
    assert.equal(insufficient.status, 400);
    assert.equal(insufficient.body.error.code, 'INSUFFICIENT_CHROME_SHARDS');
  });

  it('season pass: earn XP via gigs, claim tier 1, double-claim 409, locked tier 30 -> 400', async () => {
    const guest = await createGuest();

    const season0 = await request('/v1/season/current', { token: guest.token });
    assert.equal(season0.status, 200);
    assert.equal(season0.body.seasonId, 'season_01_ghost_frequency');
    assert.equal(season0.body.maxTier, 30);
    assert.equal(season0.body.tiers.length, 30);
    assert.equal(season0.body.unlockedTier, 0);

    // Locked tier 1 before earning XP
    const locked1 = await request('/v1/season/claim/1', { method: 'POST', token: guest.token });
    assert.equal(locked1.status, 400);
    assert.equal(locked1.body.error.code, 'SEASON_TIER_LOCKED');

    // Complete all 3 daily gigs (min sum across districts = 400 + 350 + 440 = 1190 XP >= 1000)
    const gigsRes = await request('/v1/gigs/daily', { token: guest.token });
    for (const gig of gigsRes.body.gigs) {
      const done = await request(`/v1/gigs/${encodeURIComponent(gig.gigId)}/complete`, {
        method: 'POST',
        token: guest.token,
      });
      assert.equal(done.status, 200);
    }

    const season1 = await request('/v1/season/current', { token: guest.token });
    assert.equal(season1.status, 200);
    assert.ok(season1.body.seasonXp >= 1000);
    assert.ok(season1.body.unlockedTier >= 1);

    const claim1 = await request('/v1/season/claim/1', { method: 'POST', token: guest.token });
    assert.equal(claim1.status, 200);
    assert.equal(claim1.body.tier, 1);
    assert.deepEqual(claim1.body.claimedTiers, [1]);
    assert.deepEqual(claim1.body.rewardsGranted, { credits: 1500, chromeShards: 30 });

    const doubleClaim = await request('/v1/season/claim/1', { method: 'POST', token: guest.token });
    assert.equal(doubleClaim.status, 409);
    assert.equal(doubleClaim.body.error.code, 'SEASON_TIER_ALREADY_CLAIMED');

    const locked30 = await request('/v1/season/claim/30', { method: 'POST', token: guest.token });
    assert.equal(locked30.status, 400);
    assert.equal(locked30.body.error.code, 'SEASON_TIER_LOCKED');

    const invalidTier = await request('/v1/season/claim/31', { method: 'POST', token: guest.token });
    assert.equal(invalidTier.status, 400);
    assert.equal(invalidTier.body.error.code, 'INVALID_SEASON_TIER');
  });

  it('serves unified static hosting (/, /codex/, /art/*) and blocks path traversal', async () => {
    const webRes = await fetch(`${baseUrl}/`);
    assert.equal(webRes.status, 200);
    assert.match(webRes.headers.get('content-type') ?? '', /text\/html/);
    const webHtml = await webRes.text();
    assert.match(webHtml, /SOULBREACH 2047/i);

    const codexRedirect = await fetch(`${baseUrl}/codex`, { redirect: 'manual' });
    assert.equal(codexRedirect.status, 302);
    assert.equal(codexRedirect.headers.get('location'), '/codex/');

    const codexRes = await fetch(`${baseUrl}/codex/`);
    assert.equal(codexRes.status, 200);
    assert.match(codexRes.headers.get('content-type') ?? '', /text\/html/);
    const codexHtml = await codexRes.text();
    assert.match(codexHtml, /PLAY 3D LIVE/);

    const artRes = await fetch(`${baseUrl}/art/npc_01_sera_kang.png`);
    assert.equal(artRes.status, 200);
    assert.equal(artRes.headers.get('content-type'), 'image/png');
    const artBuf = new Uint8Array(await artRes.arrayBuffer());
    assert.ok(artBuf.length > 10000);

    const traversal = await fetch(`${baseUrl}/art/../package.json`);
    assert.ok(traversal.status === 404 || traversal.status === 403, `expected 403/404, got ${traversal.status}`);

    const encodedTraversal = await fetch(`${baseUrl}/codex/%2e%2e/package.json`);
    assert.ok(encodedTraversal.status === 404 || encodedTraversal.status === 403);
  });
});
