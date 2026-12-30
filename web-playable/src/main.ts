import './styles.css';
import { LiveOpsApiClient } from './api/liveOpsApi';
import { CyberAudio } from './audio/cyberAudio';
import { GameEngine } from './engine/gameEngine';
import type {
  ApiMode,
  BannersResponse,
  CharacterData,
  CombatEvent,
  DailyGigsResponse,
  DialogueData,
  DistrictId,
  EndingEvaluation,
  GachaPullResponse,
  HudSnapshot,
  InventoryItem,
  Lang,
  LifepathId,
  MasterDataResponse,
  PlayerProfile,
  SeasonCurrentResponse,
} from './types';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FALLBACK_PORTRAIT_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%230c1424'/%3E%3Ccircle cx='32' cy='25' r='12' fill='%2300f0ff' fill-opacity='0.6'/%3E%3Cpath d='M12 58 C12 42 52 42 52 58' fill='%23ff2a85' fill-opacity='0.55'/%3E%3C/svg%3E";

class SoulbreachApp {
  private root: HTMLElement;
  private api: LiveOpsApiClient;
  private audio = new CyberAudio();
  private engine: GameEngine | null = null;

  private lang: Lang = 'ko';
  private apiMode: ApiMode = 'LIVE';
  private masterData: MasterDataResponse;
  private profile: PlayerProfile | null = null;
  private inventory: InventoryItem[] = [];
  private selectedLifepath: LifepathId = 'street_fixer';
  private flags: string[] = [];
  private factionRep: Record<string, number> = {};
  private npcTrust: Record<string, number> = {};
  private endings: EndingEvaluation[] = [];

  // LiveOps cached views
  private dailyGigs: DailyGigsResponse | null = null;
  private banners: BannersResponse | null = null;
  private selectedBannerId = 'banner_soul_sync_01';
  private lastPullResult: GachaPullResponse | null = null;
  private season: SeasonCurrentResponse | null = null;
  private liveOpsTab: 'gigs' | 'signal' | 'craft' | 'season' = 'gigs';

  // Holo-Comms state
  private commsNpcId = 'sera_kang';
  private commsDialogueId: string | null = null;
  private commsNodeId: string | null = null;
  private lastDeltaMsg: string | null = null;

  // DOM refs
  private shellEl!: HTMLElement;
  private canvasEl!: HTMLCanvasElement;
  private statusBadgeEl!: HTMLElement;
  private statusTextEl!: HTMLElement;
  private hpFillEl!: HTMLElement;
  private hpTextEl!: HTMLElement;
  private ramFillEl!: HTMLElement;
  private ramTextEl!: HTMLElement;
  private bwFillEl!: HTMLElement;
  private bwTextEl!: HTMLElement;
  private credTextEl!: HTMLElement;
  private keyTextEl!: HTMLElement;
  private shardTextEl!: HTMLElement;
  private overdriveFxEl!: HTMLElement;
  private corruptionFxEl!: HTMLElement;
  private reticleEl!: HTMLElement;
  private reticleHpEl!: HTMLElement;
  private reticleDistEl!: HTMLElement;
  private npcLayerEl!: HTMLElement;
  private dmgLayerEl!: HTMLElement;
  private toastStackEl!: HTMLElement;
  private cutinEl!: HTMLElement;
  private speedEl!: HTMLElement;
  private commsBtnEl!: HTMLButtonElement;
  private wpnBtnEl!: HTMLButtonElement;
  private bikeBtnEl!: HTMLButtonElement;
  private autoBtnEl!: HTMLButtonElement;
  private camBtnEl!: HTMLButtonElement;
  private titleGateEl!: HTMLElement;
  private commsDialogEl!: HTMLDialogElement;
  private liveOpsDialogEl!: HTMLDialogElement;
  private webglFallbackEl!: HTMLElement;
  private npcPillMap = new Map<string, HTMLButtonElement>();
  private cutinTimer: number | null = null;
  private localCreditsOffset = 0;
  private localShardsOffset = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.api = new LiveOpsApiClient((mode) => {
      this.apiMode = mode;
      this.updateStatusBadge();
    });
    this.masterData = this.api.getCachedMasterData();

    this.buildShell();
    this.bindGlobalInputs();
    this.initEngine();
    void this.bootstrapBackend();
  }

  private t(key: string, fallback?: string): string {
    const bucket = this.masterData.i18n[this.lang];
    const enBucket = this.masterData.i18n.en;
    return bucket?.[key] ?? enBucket?.[key] ?? fallback ?? key;
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="viewport-shell" id="sb-shell">
        <canvas class="game-canvas" id="sb-canvas"></canvas>
        <div class="scanline-fx"></div>
        <div class="overdrive-fx" id="sb-overdrive"></div>
        <div class="corruption-fx" id="sb-corruption"></div>

        <div class="world-markers">
          <div class="lock-reticle" id="sb-reticle">
            <span class="reticle-dist" id="sb-reticle-dist"></span>
            <div class="reticle-hp"><span id="sb-reticle-hp"></span></div>
          </div>
          <div id="sb-npc-layer"></div>
          <div id="sb-dmg-layer"></div>
        </div>

        <header class="hud-top">
          <div class="hud-row">
            <div class="district-pills">
              <button type="button" class="chip-btn" data-district="sky_spire" id="dist-sky">SKY</button>
              <button type="button" class="chip-btn district-um active" data-district="undermarket" id="dist-um">MKT</button>
              <button type="button" class="chip-btn district-dt" data-district="dead_tide" id="dist-dt">TIDE</button>
            </div>
            <div class="sys-controls">
              <span class="status-badge" id="sb-status"><span class="status-dot"></span><span id="sb-status-text">LIVE</span></span>
              <button type="button" class="chip-btn" id="btn-wide" aria-label="Toggle wide screen">WIDE</button>
              <button type="button" class="chip-btn" id="btn-mute" aria-label="Toggle audio">SFX</button>
              <button type="button" class="chip-btn" id="btn-lang" aria-label="Toggle language">KR/EN</button>
              <a class="chip-btn" href="/codex/">CODEX</a>
            </div>
          </div>
          <div class="bars-row">
            <div class="meter hp"><div class="fill" id="hp-fill" style="width:100%"></div><div class="label"><span>HP</span><span id="hp-text">100</span></div></div>
            <div class="meter ram"><div class="fill" id="ram-fill" style="width:100%"></div><div class="label"><span>RAM</span><span id="ram-text">10</span></div></div>
            <div class="meter bw"><div class="fill" id="bw-fill" style="width:0%"></div><div class="label"><span>BW</span><span id="bw-text">0%</span></div></div>
            <div class="currency-strip">
              <span id="cur-cred">2.5K₡</span>
              <span class="keys" id="cur-key">12K</span>
              <span class="shards" id="cur-shard">180S</span>
            </div>
          </div>
        </header>

        <div class="mid-banner-stack" id="sb-toasts"></div>

        <div class="cutin-banner" id="sb-cutin" aria-live="polite">
          <img id="cutin-img" src="${FALLBACK_PORTRAIT_SVG}" alt="" />
          <div class="cutin-meta">
            <span class="kicker">PARTNER ASSIST</span>
            <span class="name" id="cutin-name"></span>
            <span class="skill" id="cutin-skill"></span>
          </div>
        </div>

        <footer class="hud-bottom">
          <div class="left-cluster">
            <div class="utility-row">
              <span class="speed-readout" id="sb-speed">0 KM/H</span>
              <button type="button" class="chip-btn" id="btn-bike">BIKE</button>
              <button type="button" class="chip-btn" id="btn-auto">AUTO</button>
              <button type="button" class="chip-btn" id="btn-cam">3P</button>
              <button type="button" class="chip-btn" id="btn-wpn">PWR</button>
              <button type="button" class="chip-btn" id="btn-liveops">LIVEOPS</button>
            </div>
            <div class="joystick-zone" id="sb-joystick" aria-label="Movement joystick">
              <div class="joystick-knob" id="sb-knob"></div>
            </div>
          </div>

          <div class="right-cluster">
            <button type="button" class="comms-prompt" id="btn-comms">COMMS</button>
            <div class="qh-strip">
              <button type="button" class="act-btn qh" id="btn-qh0"><span>QH1</span><span>BURN</span></button>
              <button type="button" class="act-btn qh" id="btn-qh1"><span>QH2</span><span>STUN</span></button>
              <button type="button" class="act-btn qh bw" id="btn-qh2"><span>QH3</span><span>NYX</span></button>
            </div>
            <div class="action-row">
              <button type="button" class="act-btn sande" id="btn-sande" aria-label="Sandevistan"><span>⚡</span><span>SLOW</span></button>
              <button type="button" class="act-btn partner" id="btn-partner" aria-label="Partner Assist"><span>🤝</span><span>ALLY</span></button>
            </div>
            <div class="action-row">
              <button type="button" class="act-btn katana" id="btn-katana" aria-label="Katana Dash"><span>⚔</span><span>DASH</span></button>
              <button type="button" class="act-btn fire" id="btn-fire" aria-label="Fire weapon">FIRE</button>
            </div>
          </div>
        </footer>

        <section class="title-gate" id="sb-title-gate" aria-label="Title and Lifepath Selection">
          <div class="brand-lockup">
            <div class="brand-kicker">HALCYON-9 // 할시온-9</div>
            <h1 class="brand-title">SOULBREACH 2047</h1>
            <div class="brand-sub" id="title-sub">해수면 0m는 신과 인간을 가르는 국경선이다</div>
          </div>
          <div class="lifepath-panel">
            <div class="lifepath-label" id="lp-label">SELECT LIFEPATH // 출신 선택</div>
            <div id="lp-list" style="display:flex;flex-direction:column;gap:7px;"></div>
            <button type="button" class="jack-in-btn" id="btn-jack-in">JACK IN</button>
          </div>
        </section>

        <dialog class="cyber-dialog" id="dlg-comms" closedby="any" aria-labelledby="comms-title">
          <div class="dialog-inner">
            <div class="dialog-head">
              <h1 id="comms-title">HOLO-COMMS // 홀로콤</h1>
              <button type="button" class="close-btn" id="close-comms" aria-label="Close">×</button>
            </div>
            <div class="dialog-body" id="comms-body"></div>
          </div>
        </dialog>

        <dialog class="cyber-dialog" id="dlg-liveops" closedby="any" aria-labelledby="liveops-title">
          <div class="dialog-inner">
            <div class="dialog-head">
              <h1 id="liveops-title">LIVEOPS // 네트워크</h1>
              <button type="button" class="close-btn" id="close-liveops" aria-label="Close">×</button>
            </div>
            <div class="tabs-bar">
              <button type="button" class="tab-btn active" data-tab="gigs">GIGS</button>
              <button type="button" class="tab-btn" data-tab="signal">SIGNAL</button>
              <button type="button" class="tab-btn" data-tab="craft">CRAFT</button>
              <button type="button" class="tab-btn" data-tab="season">SEASON</button>
            </div>
            <div class="dialog-body" id="liveops-body"></div>
          </div>
        </dialog>

        <div class="webgl-fallback" id="sb-webgl-fallback">
          <h2 style="color:var(--crimson)">WebGL Unavailable</h2>
          <p id="sb-webgl-msg" style="color:var(--text-dim);font-size:13px"></p>
          <p style="font-size:12px">Holo-Comms and LiveOps systems remain accessible below.</p>
          <div style="display:flex;gap:8px;margin-top:12px">
            <button type="button" class="primary-btn" id="fb-comms">HOLO-COMMS</button>
            <button type="button" class="primary-btn amber" id="fb-liveops">LIVEOPS</button>
          </div>
        </div>
      </div>
    `;

    this.shellEl = this.q('#sb-shell');
    this.canvasEl = this.q('#sb-canvas') as HTMLCanvasElement;
    this.statusBadgeEl = this.q('#sb-status');
    this.statusTextEl = this.q('#sb-status-text');
    this.hpFillEl = this.q('#hp-fill');
    this.hpTextEl = this.q('#hp-text');
    this.ramFillEl = this.q('#ram-fill');
    this.ramTextEl = this.q('#ram-text');
    this.bwFillEl = this.q('#bw-fill');
    this.bwTextEl = this.q('#bw-text');
    this.credTextEl = this.q('#cur-cred');
    this.keyTextEl = this.q('#cur-key');
    this.shardTextEl = this.q('#cur-shard');
    this.overdriveFxEl = this.q('#sb-overdrive');
    this.corruptionFxEl = this.q('#sb-corruption');
    this.reticleEl = this.q('#sb-reticle');
    this.reticleHpEl = this.q('#sb-reticle-hp');
    this.reticleDistEl = this.q('#sb-reticle-dist');
    this.npcLayerEl = this.q('#sb-npc-layer');
    this.dmgLayerEl = this.q('#sb-dmg-layer');
    this.toastStackEl = this.q('#sb-toasts');
    this.cutinEl = this.q('#sb-cutin');
    this.speedEl = this.q('#sb-speed');
    this.commsBtnEl = this.q('#btn-comms') as HTMLButtonElement;
    this.wpnBtnEl = this.q('#btn-wpn') as HTMLButtonElement;
    this.bikeBtnEl = this.q('#btn-bike') as HTMLButtonElement;
    this.autoBtnEl = this.q('#btn-auto') as HTMLButtonElement;
    this.camBtnEl = this.q('#btn-cam') as HTMLButtonElement;
    this.titleGateEl = this.q('#sb-title-gate');
    this.commsDialogEl = this.q('#dlg-comms') as HTMLDialogElement;
    this.liveOpsDialogEl = this.q('#dlg-liveops') as HTMLDialogElement;
    this.webglFallbackEl = this.q('#sb-webgl-fallback');

    this.renderLifepathCards();
    this.updateLangLabels();
    this.bindUiEvents();
  }

  private q(sel: string): HTMLElement {
    const el = this.root.querySelector(sel);
    if (!el) throw new Error(`Missing element ${sel}`);
    return el as HTMLElement;
  }

  private initEngine(): void {
    this.engine = new GameEngine(
      this.canvasEl,
      this.masterData.characters,
      this.audio,
      {
        onHudUpdate: (snap) => this.updateHud(snap),
        onCombatEvent: (ev) => this.handleCombatEvent(ev),
        onReward: (credits, shards) => {
          this.localCreditsOffset += credits;
          this.localShardsOffset += shards;
          this.renderCurrencies();
        },
        onWebGLUnavailable: (reason) => {
          this.q('#sb-webgl-msg').textContent = reason;
          this.webglFallbackEl.classList.add('show');
        },
        getApiMode: () => this.apiMode,
        getBillboardUrl: () => this.api.getAssetUrl('billboard_holo_pack.png'),
      }
    );
  }

  private async bootstrapBackend(): Promise<void> {
    const data = await this.api.getMasterData();
    this.masterData = data;
    this.engine?.setCharacters(data.characters);
    this.renderLifepathCards();
    this.updateLangLabels();

    await this.api.ensureGuestAuth();
    try {
      const prof = await this.api.getProfile();
      this.profile = prof.profile;
      this.inventory = prof.inventory;
      if (prof.profile.lifepath) {
        (this.q('#btn-jack-in') as HTMLButtonElement).textContent =
          this.lang === 'ko' ? '접속 재개 // RESUME' : 'RESUME // JACK IN';
        this.selectedLifepath = prof.profile.lifepath;
        this.renderLifepathCards();
        const startDist = (['sky_spire', 'undermarket', 'dead_tide'] as DistrictId[]).includes(
          prof.profile.currentDistrict
        )
          ? prof.profile.currentDistrict
          : 'undermarket';
        this.switchDistrict(startDist);
      }
      this.renderCurrencies();
    } catch {
      // Remain playable even if profile fails.
    }

    try {
      const nar = await this.api.getNarrativeState();
      this.flags = nar.flags;
      this.factionRep = nar.factionReputation;
      this.npcTrust = nar.npcTrust;
      this.endings = nar.endings;
    } catch {
      // Ignore narrative bootstrap error.
    }
    this.updateStatusBadge();
  }

  private updateStatusBadge(): void {
    const offline = this.apiMode === 'OFFLINE';
    this.statusBadgeEl.classList.toggle('offline', offline);
    this.statusTextEl.textContent = offline ? 'OFFLINE' : 'LIVE';
  }

  private updateLangLabels(): void {
    const isKo = this.lang === 'ko';
    this.q('#dist-sky').textContent = isKo ? '스파이어' : 'SKY';
    this.q('#dist-um').textContent = isKo ? '언더마켓' : 'MKT';
    this.q('#dist-dt').textContent = isKo ? '데드타이드' : 'TIDE';
    this.q('#title-sub').textContent = isKo
      ? '해수면 0m는 신과 인간을 가르는 국경선이다'
      : 'Zero elevation is the border between gods and ghosts';
    this.q('#lp-label').textContent = isKo
      ? '출신 선택 // SELECT LIFEPATH'
      : 'SELECT LIFEPATH';
    this.q('#btn-liveops').textContent = isKo ? '라이브옵스' : 'LIVEOPS';
    this.q('#comms-title').textContent = isKo ? '홀로콤 // HOLO-COMMS' : 'HOLO-COMMS';
    this.q('#liveops-title').textContent = isKo ? '라이브옵스 // LIVEOPS' : 'LIVEOPS';
    this.renderLifepathCards();
  }

  private renderLifepathCards(): void {
    const list = this.q('#lp-list');
    const prologues = this.masterData.quests.lifepathPrologues;
    list.innerHTML = prologues
      .map((p) => {
        const selected = p.id === this.selectedLifepath;
        const distName = this.t(`district.${p.startDistrictId}.name`, p.startDistrictId);
        return `
          <button type="button" class="lifepath-card ${selected ? 'selected' : ''}" data-lp="${esc(p.id)}">
            <div class="lp-head">
              <span>${esc(this.t(p.nameKey, p.id))}</span>
              <span class="lp-tag">${esc(distName)} · +${p.startingCredits}₡</span>
            </div>
            <div class="lp-desc">${esc(this.t(p.summaryKey, ''))}</div>
          </button>
        `;
      })
      .join('');
    list.querySelectorAll('[data-lp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('holoPing');
        this.selectedLifepath = btn.getAttribute('data-lp') as LifepathId;
        this.renderLifepathCards();
      });
    });
  }

  private switchDistrict(id: DistrictId): void {
    this.engine?.switchDistrict(id);
    this.root.querySelectorAll('[data-district]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-district') === id);
    });
    this.npcPillMap.forEach((btn) => btn.remove());
    this.npcPillMap.clear();
  }

  private bindUiEvents(): void {
    // Unlock audio lazily on first pointer interaction
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true });

    // District switchers
    this.root.querySelectorAll('[data-district]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-district') as DistrictId;
        this.audio.play('holoPing');
        this.switchDistrict(id);
        this.toast(this.t(`district.${id}.name`, id));
      });
    });

    // System controls
    this.q('#btn-wide').addEventListener('click', () => {
      this.shellEl.classList.toggle('is-wide');
      this.q('#btn-wide').classList.toggle('active', this.shellEl.classList.contains('is-wide'));
    });

    this.q('#btn-mute').addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.q('#btn-mute').textContent = muted ? 'MUTE' : 'SFX';
      this.q('#btn-mute').classList.toggle('active', muted);
    });

    this.q('#btn-lang').addEventListener('click', () => {
      this.lang = this.lang === 'ko' ? 'en' : 'ko';
      this.updateLangLabels();
      if (this.commsDialogEl.open) this.renderComms();
      if (this.liveOpsDialogEl.open) void this.renderLiveOps();
    });

    // Lifepath JACK IN
    this.q('#btn-jack-in').addEventListener('click', async () => {
      this.audio.unlock();
      this.audio.play('sandevistan');
      if (!this.profile || this.profile.lifepath === null) {
        try {
          const res = await this.api.selectLifepath(this.selectedLifepath);
          this.profile = res.profile;
          this.factionRep = { ...this.factionRep, ...res.bonus.updatedFactionRep };
          this.switchDistrict(res.bonus.startDistrictId);
          this.toast(`+${res.bonus.creditsAdded}₡ · ${this.t(`district.${res.bonus.startDistrictId}.name`)}`);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.includes('ALREADY_SET')) {
            this.toast(msg, true);
          }
        }
      }
      const starterPartner =
        this.selectedLifepath === 'corpo_auditor'
          ? 'sera_kang'
          : this.selectedLifepath === 'blackwall_diver'
            ? 'zero_mori'
            : 'mama_solis';
      this.engine?.setPartner(starterPartner);
      this.engine?.setTitleMode(false);
      this.titleGateEl.classList.add('hidden');
      this.renderCurrencies();
    });

    // Action buttons
    this.bikeBtnEl.addEventListener('click', () => {
      const mounted = this.engine?.toggleBike() ?? false;
      this.bikeBtnEl.classList.toggle('active', mounted);
    });
    this.autoBtnEl.addEventListener('click', () => {
      const auto = this.engine?.toggleAutoCruise() ?? false;
      this.autoBtnEl.classList.toggle('active', auto);
    });
    this.camBtnEl.addEventListener('click', () => {
      const mode = this.engine?.toggleCamera() ?? '3P';
      this.camBtnEl.textContent = mode;
    });
    this.wpnBtnEl.addEventListener('click', () => {
      const w = this.engine?.cycleWeapon() ?? 'PWR';
      this.wpnBtnEl.textContent = w;
    });

    const fireBtn = this.q('#btn-fire');
    fireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.engine?.setFireHeld(true);
    });
    const stopFire = () => this.engine?.setFireHeld(false);
    fireBtn.addEventListener('pointerup', stopFire);
    fireBtn.addEventListener('pointercancel', stopFire);
    fireBtn.addEventListener('pointerleave', stopFire);

    this.q('#btn-katana').addEventListener('click', () => this.engine?.triggerKatanaDash());
    this.q('#btn-qh0').addEventListener('click', () => this.engine?.triggerQuickhack(0));
    this.q('#btn-qh1').addEventListener('click', () => this.engine?.triggerQuickhack(1));
    this.q('#btn-qh2').addEventListener('click', () => this.engine?.triggerQuickhack(2));
    this.q('#btn-sande').addEventListener('click', () => this.engine?.triggerSandevistan());
    this.q('#btn-partner').addEventListener('click', () => {
      const partner = this.engine?.triggerPartnerAssist();
      if (partner) this.showPartnerCutin(partner);
    });

    // Comms & LiveOps dialogs
    this.commsBtnEl.addEventListener('click', () => this.openComms());
    this.q('#fb-comms').addEventListener('click', () => this.openComms());
    this.q('#close-comms').addEventListener('click', () => this.commsDialogEl.close());

    this.q('#btn-liveops').addEventListener('click', () => this.openLiveOps());
    this.q('#fb-liveops').addEventListener('click', () => this.openLiveOps());
    this.q('#close-liveops').addEventListener('click', () => this.liveOpsDialogEl.close());

    this.liveOpsDialogEl.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.liveOpsTab = btn.getAttribute('data-tab') as typeof this.liveOpsTab;
        this.liveOpsDialogEl.querySelectorAll('[data-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        void this.renderLiveOps();
      });
    });

    // Light dismiss fallback for browsers lacking closedby
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      [this.commsDialogEl, this.liveOpsDialogEl].forEach((dlg) => {
        let downOutside = false;
        const isOutside = (e: PointerEvent) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dlg.addEventListener('pointerdown', (e) => {
          downOutside = isOutside(e);
        });
        dlg.addEventListener('pointerup', (e) => {
          if (downOutside && isOutside(e)) dlg.close();
        });
      });
    }

    // Virtual joystick drag
    const joyZone = this.q('#sb-joystick');
    const knob = this.q('#sb-knob');
    let joyPointerId: number | null = null;
    const updateJoy = (clientX: number, clientY: number) => {
      const r = joyZone.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const maxR = r.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.engine?.setMoveInput(dx / maxR, dy / maxR);
    };
    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joyPointerId = e.pointerId;
      joyZone.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      updateJoy(e.clientX, e.clientY);
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.engine?.setMoveInput(0, 0);
    };
    joyZone.addEventListener('pointerup', endJoy);
    joyZone.addEventListener('pointercancel', endJoy);

    // Upper-canvas pointer drag to orbit camera yaw/pitch
    let camDragId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    this.canvasEl.addEventListener('pointerdown', (e) => {
      camDragId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      this.canvasEl.setPointerCapture(e.pointerId);
    });
    this.canvasEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== camDragId) return;
      this.engine?.orbitCamera(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    });
    const endCamDrag = (e: PointerEvent) => {
      if (e.pointerId === camDragId) camDragId = null;
    };
    this.canvasEl.addEventListener('pointerup', endCamDrag);
    this.canvasEl.addEventListener('pointercancel', endCamDrag);
  }

  private bindGlobalInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (this.commsDialogEl.open || this.liveOpsDialogEl.open || !this.titleGateEl.classList.contains('hidden')) {
        return;
      }
      this.engine?.setKey(e.code, true);
      if (e.code === 'Space') {
        e.preventDefault();
        this.engine?.setFireHeld(true);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.engine?.triggerKatanaDash();
      } else if (e.code === 'KeyQ') {
        this.engine?.triggerQuickhack(0);
      } else if (e.code === 'KeyE') {
        this.engine?.triggerQuickhack(1);
      } else if (e.code === 'KeyR') {
        this.engine?.triggerQuickhack(2);
      } else if (e.code === 'KeyF') {
        this.engine?.triggerSandevistan();
      } else if (e.code === 'KeyB') {
        const mounted = this.engine?.toggleBike() ?? false;
        this.bikeBtnEl.classList.toggle('active', mounted);
      } else if (e.code === 'KeyG') {
        const partner = this.engine?.triggerPartnerAssist();
        if (partner) this.showPartnerCutin(partner);
      } else if (e.code === 'KeyV') {
        this.camBtnEl.textContent = this.engine?.toggleCamera() ?? '3P';
      } else if (e.code === 'Digit1') {
        this.engine?.setWeapon('PWR');
        this.wpnBtnEl.textContent = 'PWR';
      } else if (e.code === 'Digit2') {
        this.engine?.setWeapon('TECH');
        this.wpnBtnEl.textContent = 'TECH';
      } else if (e.code === 'Digit3') {
        this.engine?.setWeapon('SMRT');
        this.wpnBtnEl.textContent = 'SMRT';
      } else if (e.code === 'KeyC') {
        this.openComms();
      } else if (e.code === 'KeyL') {
        this.openLiveOps();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.engine?.setKey(e.code, false);
      if (e.code === 'Space') this.engine?.setFireHeld(false);
    });
  }

  private renderCurrencies(): void {
    const cred = (this.profile?.credits ?? 2500) + this.localCreditsOffset;
    const keys = this.profile?.neuralKeys ?? 12;
    const shards = (this.profile?.chromeShards ?? 180) + this.localShardsOffset;
    this.credTextEl.textContent = `${cred >= 1000 ? `${(cred / 1000).toFixed(1)}K` : cred}₡`;
    this.keyTextEl.textContent = `${keys}K`;
    this.shardTextEl.textContent = `${shards}S`;
  }

  private updateHud(snap: HudSnapshot): void {
    this.hpFillEl.style.width = `${Math.max(0, (snap.hp / snap.maxHp) * 100)}%`;
    this.hpTextEl.textContent = `${snap.hp}`;
    this.ramFillEl.style.width = `${Math.max(0, (snap.ram / snap.maxRam) * 100)}%`;
    this.ramTextEl.textContent = `${snap.ram.toFixed(1)}`;
    this.bwFillEl.style.width = `${snap.corruption}%`;
    this.bwTextEl.textContent = `${snap.corruption}%`;

    this.overdriveFxEl.classList.toggle('active', snap.sandevistanActive);
    this.corruptionFxEl.classList.toggle('active', snap.corruption >= 75);
    this.speedEl.textContent = `${snap.speedKmh} KM/H${snap.autoCruise ? ' · AUTO' : ''}`;
    this.wpnBtnEl.textContent = snap.weaponClass;
    this.camBtnEl.textContent = snap.cameraMode;
    this.bikeBtnEl.classList.toggle('active', snap.mounted);
    this.autoBtnEl.classList.toggle('active', snap.autoCruise);

    // Cooldown overlays
    this.setCooldownOverlay('#btn-katana', snap.katanaCooldown);
    this.setCooldownOverlay('#btn-qh0', snap.quickhackCooldowns[0]);
    this.setCooldownOverlay('#btn-qh1', snap.quickhackCooldowns[1]);
    this.setCooldownOverlay('#btn-qh2', snap.quickhackCooldowns[2]);
    this.setCooldownOverlay('#btn-sande', snap.sandevistanCooldown);
    this.setCooldownOverlay('#btn-partner', snap.partnerCooldown);

    // Auto-lock reticle
    if (snap.lockTarget && snap.lockTarget.visible && this.titleGateEl.classList.contains('hidden')) {
      this.reticleEl.style.display = 'flex';
      this.reticleEl.style.left = `${snap.lockTarget.x}px`;
      this.reticleEl.style.top = `${snap.lockTarget.y}px`;
      this.reticleHpEl.style.width = `${Math.round((snap.lockTarget.hpRatio ?? 1) * 100)}%`;
      this.reticleDistEl.textContent = `${snap.lockTarget.distance}m`;
    } else {
      this.reticleEl.style.display = 'none';
    }

    // Nearby NPC comms pill
    if (snap.nearbyNpcId) {
      const npc = this.masterData.characters.find((c) => c.id === snap.nearbyNpcId);
      this.commsBtnEl.textContent = npc ? `COMMS · ${this.t(npc.nameKey, npc.id).slice(0, 8)}` : 'COMMS';
      this.commsBtnEl.classList.add('pulse');
    } else {
      this.commsBtnEl.textContent = this.lang === 'ko' ? '홀로콤' : 'COMMS';
      this.commsBtnEl.classList.remove('pulse');
    }

    // Project NPC holo-kiosk nameplate pills
    const activeIds = new Set<string>();
    const hideMarkers = !this.titleGateEl.classList.contains('hidden');
    for (const marker of snap.npcMarkers) {
      if (hideMarkers || !marker.visible) continue;
      activeIds.add(marker.id);
      let btn = this.npcPillMap.get(marker.id);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'npc-pill';
        btn.style.setProperty('--pill-color', marker.color ?? '#00F0FF');
        const img = document.createElement('img');
        img.src = marker.portraitFile ? this.api.getAssetUrl(marker.portraitFile) : FALLBACK_PORTRAIT_SVG;
        img.alt = '';
        img.onerror = () => {
          img.src = FALLBACK_PORTRAIT_SVG;
        };
        const nameSpan = document.createElement('span');
        nameSpan.className = 'nm';
        const distSpan = document.createElement('span');
        distSpan.className = 'dist';
        btn.append(img, nameSpan, distSpan);
        const npcId = marker.id;
        btn.addEventListener('click', () => this.openComms(npcId));
        this.npcLayerEl.appendChild(btn);
        this.npcPillMap.set(marker.id, btn);
      }
      const npc = this.masterData.characters.find((c) => c.id === marker.id);
      btn.querySelector('.nm')!.textContent = npc ? this.t(npc.nameKey, npc.id) : marker.id;
      btn.querySelector('.dist')!.textContent = `${marker.distance}m`;
      btn.style.left = `${marker.x}px`;
      btn.style.top = `${marker.y}px`;
    }
    for (const [id, btn] of this.npcPillMap.entries()) {
      if (!activeIds.has(id)) {
        btn.remove();
        this.npcPillMap.delete(id);
      }
    }
  }

  private setCooldownOverlay(sel: string, cd: number): void {
    const btn = this.root.querySelector(sel);
    if (!btn) return;
    let ov = btn.querySelector('.cd-overlay') as HTMLElement | null;
    if (cd > 0.05) {
      if (!ov) {
        ov = document.createElement('span');
        ov.className = 'cd-overlay';
        btn.appendChild(ov);
      }
      ov.textContent = cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1);
    } else if (ov) {
      ov.remove();
    }
  }

  private handleCombatEvent(ev: CombatEvent): void {
    if (ev.x !== undefined && ev.y !== undefined && ev.type === 'damage') {
      const el = document.createElement('div');
      el.className = 'float-dmg';
      el.style.left = `${ev.x + (Math.random() - 0.5) * 18}px`;
      el.style.top = `${ev.y}px`;
      el.style.color = ev.color;
      el.textContent = ev.text;
      this.dmgLayerEl.appendChild(el);
      window.setTimeout(() => el.remove(), 860);
    } else if (ev.type === 'kill' || ev.type === 'purge' || ev.type === 'heal' || ev.type === 'hack' || ev.type === 'alert') {
      this.toast(ev.text, ev.color === '#FF2E4C');
    }
  }

  private toast(text: string, warn = false): void {
    const el = document.createElement('div');
    el.className = `toast-pill${warn ? ' warn' : ''}`;
    el.textContent = text;
    this.toastStackEl.appendChild(el);
    while (this.toastStackEl.children.length > 3) {
      this.toastStackEl.firstElementChild?.remove();
    }
    window.setTimeout(() => el.remove(), 2200);
  }

  private showPartnerCutin(partner: CharacterData): void {
    const img = this.q('#cutin-img') as HTMLImageElement;
    const cutinMap: Record<string, string> = {
      sera_kang: 'cutin_neural_purge.png',
      zero_mori: 'cutin_daemon_cascade.png',
      boss_jin: 'cutin_monowire_sweep.png',
    };
    const preferred = cutinMap[partner.id];
    const portraitUrl = this.api.getAssetUrl(partner.portraitFile);
    if (preferred) {
      img.onerror = () => {
        img.onerror = () => {
          img.src = FALLBACK_PORTRAIT_SVG;
        };
        img.src = portraitUrl;
      };
      img.src = this.api.getAssetUrl(preferred);
    } else {
      img.onerror = () => {
        img.src = FALLBACK_PORTRAIT_SVG;
      };
      img.src = portraitUrl;
    }
    this.q('#cutin-name').textContent = this.t(partner.nameKey, partner.id);
    this.q('#cutin-skill').textContent = `▶ ${this.t(partner.partnerSkill.nameKey, partner.partnerSkill.id)}`;
    this.cutinEl.classList.add('show');
    if (this.cutinTimer !== null) window.clearTimeout(this.cutinTimer);
    this.cutinTimer = window.setTimeout(() => this.cutinEl.classList.remove('show'), 1550);
  }

  // ==================== HOLO-COMMS ====================
  private openComms(npcId?: string): void {
    this.audio.unlock();
    this.audio.play('holoPing');
    const distNpc = this.masterData.characters.find((c) => c.districtId === this.engine?.getDistrict());
    this.commsNpcId = npcId ?? this.commsNpcId ?? distNpc?.id ?? 'sera_kang';
    this.selectNpcDialogue(this.commsNpcId);
    this.lastDeltaMsg = null;
    this.renderComms();
    if (!this.commsDialogEl.open) {
      this.commsDialogEl.showModal();
    }
  }

  private selectNpcDialogue(npcId: string, preferredDialogueId?: string): void {
    const trees = this.masterData.dialogues.filter((d) => d.npcId === npcId);
    const picked: DialogueData | undefined =
      trees.find((d) => d.id === preferredDialogueId) ?? trees[0];
    this.commsDialogueId = picked?.id ?? null;
    this.commsNodeId = picked?.entryNodeId ?? null;
  }

  private renderComms(): void {
    const body = this.q('#comms-body');
    const npc = this.masterData.characters.find((c) => c.id === this.commsNpcId) ?? this.masterData.characters[0];
    if (!npc) return;

    const npcTrees = this.masterData.dialogues.filter((d) => d.npcId === npc.id);
    const dlg = npcTrees.find((d) => d.id === this.commsDialogueId) ?? npcTrees[0];
    const node = dlg?.nodes.find((n) => n.id === this.commsNodeId) ?? dlg?.nodes[0];
    const trust = this.npcTrust[npc.id] ?? 0;

    const selectorHtml = this.masterData.characters
      .map((c) => {
        const active = c.id === npc.id;
        return `
          <button type="button" class="npc-avatar-btn ${active ? 'active' : ''}" data-comms-npc="${esc(c.id)}">
            <img src="${esc(this.api.getAssetUrl(c.portraitFile))}" alt="" />
            <span>${esc(this.t(c.nameKey, c.id).slice(0, 6))}</span>
          </button>
        `;
      })
      .join('');

    const treeTabs =
      npcTrees.length > 1
        ? `<div style="display:flex;gap:4px;flex-wrap:wrap;">${npcTrees
            .map(
              (tr) =>
                `<button type="button" class="chip-btn ${tr.id === dlg?.id ? 'active' : ''}" data-dlg-id="${esc(
                  tr.id
                )}">${esc(this.t(tr.titleKey, tr.id))}</button>`
            )
            .join('')}</div>`
        : '';

    const choicesHtml = node
      ? node.choices
          .map((ch) => {
            const locked = Boolean(ch.lifepathCheck && this.profile?.lifepath !== ch.lifepathCheck);
            const badges: string[] = [];
            if (ch.lifepathCheck) {
              badges.push(`<span class="badge">${esc(this.t(`lifepath.${ch.lifepathCheck}.name`, ch.lifepathCheck))}</span>`);
            }
            if (ch.statCheck) {
              badges.push(`<span class="badge">${esc(ch.statCheck.stat.toUpperCase())} ${ch.statCheck.dc}</span>`);
            }
            return `
              <button type="button" class="choice-btn" data-choice-id="${esc(ch.id)}" ${locked ? 'disabled' : ''}>
                ${badges.join('')}${esc(this.t(ch.textKey, ch.id))}
              </button>
            `;
          })
          .join('')
      : `<div class="comms-bubble">${esc(this.lang === 'ko' ? '통신이 완료되었습니다.' : 'Transmission complete.')}</div>`;

    const endingsHtml = this.endings.length
      ? this.endings
          .map(
            (e) => `
              <div class="ending-card ${e.isEligible ? 'eligible' : ''}">
                <div style="font-weight:800">${esc(this.t(e.titleKey, e.endingId))}</div>
                <div style="font-family:var(--font-mono);color:${e.isEligible ? '#6ee7b7' : 'var(--text-dim)'}">
                  ${e.isEligible ? 'UNLOCKED' : `${e.missingRequirements.length} REQ`}
                </div>
              </div>
            `
          )
          .join('')
      : '';

    body.innerHTML = `
      <div class="npc-selector">${selectorHtml}</div>
      <div class="comms-hero">
        <img src="${esc(this.api.getAssetUrl(npc.portraitFile))}" alt="${esc(this.t(npc.nameKey, npc.id))}" />
        <div style="flex:1;min-width:0">
          <div style="font-size:14px;font-weight:900">${esc(this.t(npc.nameKey, npc.id))}</div>
          <div style="font-size:10px;color:var(--text-dim)">${esc(this.t(npc.roleKey, ''))}</div>
          <div style="font-family:var(--font-mono);font-size:10px;color:var(--cyan);margin-top:3px">
            TRUST ${trust}/100 · ${esc(this.t(`faction.${npc.factionId}.name`, npc.factionId))}
          </div>
        </div>
        <button type="button" class="primary-btn" id="btn-set-partner" style="font-size:9px;padding:4px 8px">
          ${esc(this.lang === 'ko' ? '파트너 지정' : 'SET ALLY')}
        </button>
      </div>
      ${treeTabs}
      ${this.lastDeltaMsg ? `<div class="delta-strip">${esc(this.lastDeltaMsg)}</div>` : ''}
      ${node ? `<div class="comms-bubble">${esc(this.t(node.textKey, node.textKey))}</div>` : ''}
      <div style="display:flex;flex-direction:column;gap:6px">${choicesHtml}</div>
      ${
        endingsHtml
          ? `<div style="margin-top:6px"><div style="font-family:var(--font-mono);font-size:9px;color:var(--amber);margin-bottom:4px">3-ENDING TRACKER // ${this.flags.length} FLAGS</div><div class="ending-tracker">${endingsHtml}</div></div>`
          : ''
      }
    `;

    // Safe portrait fallbacks
    body.querySelectorAll('img').forEach((img) => {
      img.onerror = () => {
        img.src = FALLBACK_PORTRAIT_SVG;
      };
    });

    body.querySelectorAll('[data-comms-npc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.commsNpcId = btn.getAttribute('data-comms-npc')!;
        this.selectNpcDialogue(this.commsNpcId);
        this.lastDeltaMsg = null;
        this.audio.play('holoPing');
        this.renderComms();
      });
    });

    body.querySelectorAll('[data-dlg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectNpcDialogue(npc.id, btn.getAttribute('data-dlg-id')!);
        this.renderComms();
      });
    });

    this.q('#btn-set-partner').addEventListener('click', () => {
      this.engine?.setPartner(npc.id);
      this.audio.play('claim');
      this.toast(`ALLY: ${this.t(npc.nameKey, npc.id)}`);
    });

    body.querySelectorAll('[data-choice-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!dlg || !node) return;
        const choiceId = btn.getAttribute('data-choice-id')!;
        try {
          const res = await this.api.submitChoice(dlg.id, node.id, choiceId);
          this.flags = res.state.flags;
          this.factionRep = res.state.factionReputation;
          this.npcTrust = res.state.npcTrust;
          this.endings = res.endings;
          const parts: string[] = [];
          if (res.flagsAdded.length) parts.push(`FLAGS +${res.flagsAdded.join(',')}`);
          for (const [k, v] of Object.entries(res.updatedFactionRep)) {
            parts.push(`${k.slice(0, 6).toUpperCase()} ${v}`);
          }
          for (const [k, v] of Object.entries(res.updatedNpcTrust)) {
            parts.push(`${k.slice(0, 6).toUpperCase()} TRUST ${v}`);
          }
          this.lastDeltaMsg = parts.join(' · ') || 'OK';
          this.commsNodeId = res.nextNodeId ?? dlg.entryNodeId;
          this.audio.play('claim');
          this.renderComms();
        } catch (err) {
          this.toast(err instanceof Error ? err.message : String(err), true);
        }
      });
    });
  }

  // ==================== LIVEOPS DRAWER ====================
  private openLiveOps(): void {
    this.audio.unlock();
    this.audio.play('holoPing');
    if (!this.liveOpsDialogEl.open) {
      this.liveOpsDialogEl.showModal();
    }
    void this.renderLiveOps();
  }

  private async renderLiveOps(): Promise<void> {
    const body = this.q('#liveops-body');
    body.innerHTML = `<div style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim);text-align:center;padding:18px">SYNCING...</div>`;

    if (this.liveOpsTab === 'gigs') {
      try {
        this.dailyGigs = await this.api.getDailyGigs();
      } catch (err) {
        body.innerHTML = `<div class="delta-strip" style="color:var(--crimson)">${esc(err)}</div>`;
        return;
      }
      const rows = this.dailyGigs.gigs
        .map((g) => {
          return `
            <div class="card">
              <div class="card-row">
                <strong style="font-size:12px">${esc(this.t(g.titleKey, g.templateId))}</strong>
                <span style="font-family:var(--font-mono);font-size:9px;color:var(--cyan)">${esc(this.t(`district.${g.districtId}.name`, g.districtId))}</span>
              </div>
              <div style="font-size:11px;color:var(--text-dim)">${esc(this.t(g.descKey, ''))}</div>
              <div class="card-row">
                <span style="font-family:var(--font-mono);font-size:9.5px;color:var(--amber)">+${g.rewards.credits}₡ · +${g.rewards.neuralKeys}K · +${g.rewards.chromeShards}S · +${g.rewards.seasonXp}XP</span>
                <button type="button" class="primary-btn amber" data-gig="${esc(g.gigId)}" ${g.completed ? 'disabled' : ''}>
                  ${g.completed ? 'DONE' : 'CLAIM'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');
      body.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-dim)">UTC DATE: ${esc(this.dailyGigs.utcDate)}</div>
        ${rows}
      `;
      body.querySelectorAll('[data-gig]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const gigId = btn.getAttribute('data-gig')!;
          try {
            const res = await this.api.completeGig(gigId);
            this.profile = res.profile;
            this.audio.play('claim');
            this.renderCurrencies();
            this.toast(`+${res.rewardsGranted.credits}₡ +${res.rewardsGranted.neuralKeys}K`);
            void this.renderLiveOps();
          } catch (err) {
            this.toast(err instanceof Error ? err.message : String(err), true);
          }
        });
      });
      return;
    }

    if (this.liveOpsTab === 'signal') {
      try {
        this.banners = await this.api.getBanners();
      } catch (err) {
        body.innerHTML = `<div class="delta-strip">${esc(err)}</div>`;
        return;
      }
      const banner =
        this.banners.banners.find((b) => b.id === this.selectedBannerId) ?? this.banners.banners[0];
      const pity = banner?.pityState?.pullsSinceSsr ?? 0;
      const pityPct = Math.min(100, Math.round((pity / this.banners.pityRules.hardPity) * 100));

      const pullGrid = this.lastPullResult
        ? `<div class="pull-grid">${this.lastPullResult.pulls
            .map((p) => {
              const name = this.resolveItemName(p.itemId);
              return `
                <div class="pull-tile ${esc(p.rarity)}">
                  <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:9px">
                    <span style="color:${p.rarity === 'SSR' ? 'var(--amber)' : p.rarity === 'SR' ? 'var(--magenta)' : 'var(--text-dim)'}">${esc(p.rarity)}${p.isFeatured ? ' ★' : ''}</span>
                    <span>${p.isDuplicate ? `+${p.shardsAwarded}S` : 'NEW'}</span>
                  </div>
                  <div style="font-weight:700;margin-top:2px">${esc(name)}</div>
                </div>
              `;
            })
            .join('')}</div>`
        : '';

      body.innerHTML = `
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          ${this.banners.banners
            .map(
              (b) =>
                `<button type="button" class="chip-btn ${b.id === banner?.id ? 'active' : ''}" data-banner="${esc(b.id)}">${esc(this.t(b.nameKey, b.id))}</button>`
            )
            .join('')}
        </div>
        <div class="card">
          <strong style="font-size:12px">${esc(this.t(banner.nameKey, banner.id))}</strong>
          <div style="font-size:11px;color:var(--text-dim)">${esc(this.t(banner.descKey, ''))}</div>
          <div class="meter bw" style="height:13px"><div class="fill" style="width:${pityPct}%;background:linear-gradient(90deg,var(--cyan),var(--amber))"></div><div class="label"><span>PITY</span><span>${pity}/${this.banners.pityRules.hardPity}</span></div></div>
          <div style="display:flex;gap:6px">
            <button type="button" class="primary-btn" id="btn-pull-1" style="flex:1">1× (${banner.pullCostKeys.single}K)</button>
            <button type="button" class="primary-btn amber" id="btn-pull-10" style="flex:1">10× (${banner.pullCostKeys.multi}K)</button>
          </div>
        </div>
        ${pullGrid}
      `;
      body.querySelectorAll('[data-banner]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedBannerId = btn.getAttribute('data-banner')!;
          this.lastPullResult = null;
          void this.renderLiveOps();
        });
      });
      const doPull = async (count: 1 | 10) => {
        try {
          const res = await this.api.pullGacha(banner.id, count);
          this.lastPullResult = res;
          if (this.profile) {
            this.profile.neuralKeys = res.currencies.neuralKeys;
            this.profile.chromeShards = res.currencies.chromeShards;
          }
          const hasSsr = res.pulls.some((p) => p.rarity === 'SSR');
          this.audio.play(hasSsr ? 'ssr' : 'claim');
          this.renderCurrencies();
          this.toast(hasSsr ? '★ SSR SIGNAL ACQUIRED!' : `PULLED ${count}× (+${res.shardsAwardedTotal}S)`);
          void this.renderLiveOps();
        } catch (err) {
          this.toast(err instanceof Error ? err.message : String(err), true);
        }
      };
      this.q('#btn-pull-1').addEventListener('click', () => void doPull(1));
      this.q('#btn-pull-10').addEventListener('click', () => void doPull(10));
      return;
    }

    if (this.liveOpsTab === 'craft') {
      const owned = new Set(this.inventory.map((i) => i.itemId));
      const allCraftables = [
        ...this.masterData.cyberware.map((c) => ({ id: c.id, nameKey: c.nameKey, rarity: c.rarity, cost: c.craftShardCost, tag: c.slot })),
        ...this.masterData.quickhacks.map((q) => ({ id: q.id, nameKey: q.nameKey, rarity: q.rarity, cost: q.craftShardCost, tag: 'daemon' })),
      ].slice(0, 14);
      const shards = (this.profile?.chromeShards ?? 0) + this.localShardsOffset;
      body.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:10px;color:#ff85bf">CHROME SHARDS: ${shards}</div>
        ${allCraftables
          .map((item) => {
            const isOwned = owned.has(item.id);
            return `
              <div class="card card-row">
                <div>
                  <div style="font-size:12px;font-weight:700">${esc(this.t(item.nameKey, item.id))}</div>
                  <div style="font-family:var(--font-mono);font-size:9px;color:var(--text-dim)">${esc(item.rarity)} · ${esc(item.tag)}</div>
                </div>
                <button type="button" class="primary-btn amber" data-craft="${esc(item.id)}" ${isOwned || shards < item.cost ? 'disabled' : ''}>
                  ${isOwned ? 'OWNED' : `${item.cost}S`}
                </button>
              </div>
            `;
          })
          .join('')}
      `;
      body.querySelectorAll('[data-craft]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const itemId = btn.getAttribute('data-craft')!;
          try {
            const res = await this.api.craftItem(itemId);
            if (this.profile) this.profile.chromeShards = res.remainingChromeShards;
            this.inventory.push(res.inventoryItem);
            this.audio.play('claim');
            this.renderCurrencies();
            this.toast(`CRAFTED ${this.resolveItemName(itemId)}`);
            void this.renderLiveOps();
          } catch (err) {
            this.toast(err instanceof Error ? err.message : String(err), true);
          }
        });
      });
      return;
    }

    // SEASON + CLOUD SAVE tab
    try {
      this.season = await this.api.getSeason();
    } catch (err) {
      body.innerHTML = `<div class="delta-strip">${esc(err)}</div>`;
      return;
    }
    const tiersHtml = this.season.tiers
      .map((tier) => {
        const rewardStr = [
          tier.freeReward.credits ? `${tier.freeReward.credits}₡` : '',
          tier.freeReward.neuralKeys ? `${tier.freeReward.neuralKeys}K` : '',
          tier.freeReward.chromeShards ? `${tier.freeReward.chromeShards}S` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return `
          <div class="card card-row">
            <div>
              <div style="font-family:var(--font-mono);font-size:11px;font-weight:800">TIER ${tier.tier}</div>
              <div style="font-size:10px;color:var(--amber)">${esc(rewardStr || 'BONUS')}</div>
            </div>
            <button type="button" class="primary-btn" data-tier="${tier.tier}" ${!tier.isUnlocked || tier.isClaimed ? 'disabled' : ''}>
              ${tier.isClaimed ? 'CLAIMED' : tier.isUnlocked ? 'CLAIM' : `${tier.requiredXp}XP`}
            </button>
          </div>
        `;
      })
      .join('');

    body.innerHTML = `
      <div class="card">
        <div class="card-row">
          <strong style="font-size:12px">${esc(this.t(this.season.nameKey, this.season.seasonId))}</strong>
          <span style="font-family:var(--font-mono);font-size:10px;color:var(--cyan)">LV.${this.season.unlockedTier}/${this.season.maxTier}</span>
        </div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--text-dim)">XP: ${this.season.seasonXp}</div>
        <button type="button" class="primary-btn amber" id="btn-cloud-save">CLOUD SAVE (SLOT 0)</button>
      </div>
      ${tiersHtml}
    `;
    this.q('#btn-cloud-save').addEventListener('click', async () => {
      try {
        const saved = await this.api.saveCloud(0, {
          district: this.engine?.getDistrict() ?? 'undermarket',
          lang: this.lang,
          localCreditsOffset: this.localCreditsOffset,
          timestamp: new Date().toISOString(),
        });
        this.audio.play('claim');
        this.toast(`SAVED v${saved.version} (${this.apiMode})`);
      } catch (err) {
        this.toast(err instanceof Error ? err.message : String(err), true);
      }
    });
    body.querySelectorAll('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tier = Number(btn.getAttribute('data-tier'));
        try {
          const res = await this.api.claimSeasonTier(tier);
          this.profile = res.profile;
          this.audio.play('claim');
          this.renderCurrencies();
          this.toast(`TIER ${tier} CLAIMED`);
          void this.renderLiveOps();
        } catch (err) {
          this.toast(err instanceof Error ? err.message : String(err), true);
        }
      });
    });
  }

  private resolveItemName(itemId: string): string {
    const ch = this.masterData.characters.find((c) => c.id === itemId);
    if (ch) return this.t(ch.nameKey, itemId);
    const cw = this.masterData.cyberware.find((c) => c.id === itemId);
    if (cw) return this.t(cw.nameKey, itemId);
    const qh = this.masterData.quickhacks.find((q) => q.id === itemId);
    if (qh) return this.t(qh.nameKey, itemId);
    return itemId;
  }
}

const mount = document.getElementById('app');
if (mount) {
  new SoulbreachApp(mount);
}
