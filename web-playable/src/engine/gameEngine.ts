import * as THREE from 'three';
import { Timer } from 'three/examples/jsm/misc/Timer.js';
import type {
  ApiMode,
  CameraMode,
  CharacterData,
  CombatEvent,
  DistrictId,
  HudSnapshot,
  ScreenMarker,
  WeaponClass,
} from '../types';
import { buildDistrict, type BuiltDistrict } from './districts';
import type { CyberAudio } from '../audio/cyberAudio';

interface EnemyEntity {
  id: string;
  archetype: 'drone' | 'enforcer';
  mesh: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  baseColor: number;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlash: number;
  stunTimer: number;
  burnTimer: number;
  burnTick: number;
  fireCooldown: number;
  telegraphLine: THREE.Line;
  telegraphTimer: number;
  patrolPhase: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  kind: 'pwr' | 'smrt' | 'enemy';
  life: number;
  damage: number;
  bouncesLeft: number;
  targetId?: string;
}

interface BeamEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface NpcKiosk {
  npc: CharacterData;
  group: THREE.Group;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  color: string;
}

const FACTION_COLORS: Record<string, string> = {
  orbis_kagura: '#38BDF8',
  pacifica_watch: '#60A5FA',
  chrome_tigers: '#F43F5E',
  civic_front: '#10B981',
  blackwall_syndicate: '#A855F7',
};

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCombatEvent: (event: CombatEvent) => void;
  onReward: (credits: number, shards: number, xp: number) => void;
  onWebGLUnavailable: (reason: string) => void;
  getApiMode: () => ApiMode;
  getBillboardUrl: () => string;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private callbacks: GameEngineCallbacks;
  private audio: CyberAudio;
  private characters: CharacterData[];

  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 9 / 16, 0.1, 240);
  private timer = new Timer();
  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private elapsed = 0;
  private frameCount = 0;
  private lastHudPush = 0;
  private lastError: string | null = null;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private district: BuiltDistrict | null = null;
  private districtId: DistrictId = 'undermarket';

  // Player rig
  private playerRoot = new THREE.Group();
  private operativeGroup = new THREE.Group();
  private leftLeg = new THREE.Mesh();
  private rightLeg = new THREE.Mesh();
  private katanaArc: THREE.Mesh;
  private hoverbikeGroup = new THREE.Group();
  private wakeRings: THREE.Mesh[] = [];
  private playerPos = new THREE.Vector3(0, 0, 14);
  private playerYaw = 0;
  private cameraYaw = 0;
  private cameraPitch = 0.22;
  private currentBank = 0;
  private currentSpeed = 0;

  // Dynamic entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private beams: BeamEffect[] = [];
  private particles: Particle[] = [];
  private npcKiosks: NpcKiosk[] = [];
  private entityGroup = new THREE.Group();

  // Shared geometries for fast spawning
  private boltGeo = new THREE.SphereGeometry(0.18, 6, 6);
  private missileGeo = new THREE.ConeGeometry(0.18, 0.65, 6);
  private sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  // Gameplay state
  private titleMode = true;
  private mounted = false;
  private autoCruise = false;
  private cameraMode: CameraMode = '3P';
  private weaponClass: WeaponClass = 'PWR';
  private hp = 100;
  private maxHp = 100;
  private ram = 10;
  private maxRam = 10;
  private corruption = 0;
  private kills = 0;
  private partnerId = 'sera_kang';

  // Cooldowns & buffs
  private fireCooldown = 0;
  private katanaCooldown = 0;
  private katanaSwingTimer = 0;
  private qhCooldowns: [number, number, number] = [0, 0, 0];
  private sandevistanTimer = 0;
  private sandevistanCooldown = 0;
  private partnerCooldown = 0;
  private stimBuffTimer = 0;
  private markAllTimer = 0;
  private decoyTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private corruptionWarnTick = 0;

  // Input state
  private moveInput = { x: 0, y: 0 };
  private keysPressed = new Set<string>();
  private fireHeld = false;
  private lockedScreenPos: ScreenMarker | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    characters: CharacterData[],
    audio: CyberAudio,
    callbacks: GameEngineCallbacks
  ) {
    this.canvas = canvas;
    this.characters = characters;
    this.audio = audio;
    this.callbacks = callbacks;

    this.hemiLight = new THREE.HemisphereLight(0x38bdf8, 0xff2a85, 1.0);
    this.keyLight = new THREE.DirectionalLight(0xffe4b8, 1.8);
    this.keyLight.position.set(16, 36, 18);
    this.rimLight = new THREE.DirectionalLight(0x00f0ff, 1.4);
    this.rimLight.position.set(-18, 18, -22);

    this.scene.add(this.hemiLight, this.keyLight, this.rimLight, this.playerRoot, this.entityGroup);
    this.katanaArc = this.buildPlayerRig();

    this.initRenderer();
    if (this.renderer) {
      this.switchDistrict('undermarket');
      this.handleResize();
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      if (this.canvas.parentElement) {
        this.resizeObserver.observe(this.canvas.parentElement);
      }
      this.loop();
    }
  }

  private initRenderer(): void {
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer = renderer;

      this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
      this.canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'WebGL unavailable';
      this.callbacks.onWebGLUnavailable(this.lastError);
    }
  }

  private onContextLost = (ev: Event): void => {
    ev.preventDefault();
    this.contextLost = true;
    this.lastError = 'WebGL context lost';
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.lastError = null;
    this.handleResize();
  };

  private buildPlayerRig(): THREE.Mesh {
    // Stylized cyber-coat operative
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x101828,
      roughness: 0.35,
      metalness: 0.72,
    });
    const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const magentaMat = new THREE.MeshBasicMaterial({ color: 0xff2a85 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.38), coatMat);
    torso.position.y = 1.25;
    this.operativeGroup.add(torso);

    // Glowing collar & back spine strip
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 16), cyanMat);
    collar.position.set(0, 1.72, 0);
    collar.rotation.x = Math.PI / 2;
    this.operativeGroup.add(collar);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), magentaMat);
    spine.position.set(0, 1.26, 0.2);
    this.operativeGroup.add(spine);

    // Pauldrons
    [-0.44, 0.44].forEach((x) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.36), coatMat);
      p.position.set(x, 1.56, 0);
      this.operativeGroup.add(p);
    });

    // Head + glowing visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), coatMat);
    head.position.y = 1.96;
    this.operativeGroup.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.08), cyanMat);
    visor.position.set(0, 1.97, -0.18);
    this.operativeGroup.add(visor);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.8, 0.24);
    this.leftLeg = new THREE.Mesh(legGeo, coatMat);
    this.leftLeg.position.set(-0.18, 0.4, 0);
    this.rightLeg = new THREE.Mesh(legGeo, coatMat);
    this.rightLeg.position.set(0.18, 0.4, 0);
    this.operativeGroup.add(this.leftLeg, this.rightLeg);

    // Right arm cyber-blaster
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.14, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x00f0ff, emissiveIntensity: 0.4 })
    );
    gun.position.set(0.45, 1.32, -0.35);
    this.operativeGroup.add(gun);

    // Energy Katana crescent arc mesh (hidden until swing!)
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.16, 6, 28, Math.PI * 0.95),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.95;
    arc.position.set(0, 1.25, -0.5);
    arc.visible = false;
    this.operativeGroup.add(arc);

    // KURO-X9 Hoverbike
    const bikeBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.44, 2.55),
      new THREE.MeshStandardMaterial({ color: 0x0c1322, roughness: 0.2, metalness: 0.88 })
    );
    bikeBody.position.set(0, 0.52, -0.15);
    this.hoverbikeGroup.add(bikeBody);

    const bikeNose = new THREE.Mesh(
      new THREE.ConeGeometry(0.48, 0.95, 4),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.85 })
    );
    bikeNose.rotation.x = -Math.PI / 2;
    bikeNose.rotation.z = Math.PI / 4;
    bikeNose.position.set(0, 0.5, -1.8);
    this.hoverbikeGroup.add(bikeNose);

    [-0.46, 0.46].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.5), cyanMat);
      rail.position.set(x, 0.62, -0.15);
      this.hoverbikeGroup.add(rail);
    });

    const rearThruster = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.18), magentaMat);
    rearThruster.position.set(0, 0.52, 1.15);
    this.hoverbikeGroup.add(rearThruster);

    // Twin cyan repulsor wake rings
    [-0.85, 0.85].forEach((z) => {
      const wr = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.68, 24),
        new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        })
      );
      wr.rotation.x = -Math.PI / 2;
      wr.position.set(0, 0.08, z);
      this.hoverbikeGroup.add(wr);
      this.wakeRings.push(wr);
    });

    this.hoverbikeGroup.visible = false;
    this.playerRoot.add(this.operativeGroup, this.hoverbikeGroup);
    return arc;
  }

  public setCharacters(characters: CharacterData[]): void {
    this.characters = characters;
    if (this.district) {
      this.spawnNpcKiosks(this.district);
    }
  }

  public setTitleMode(active: boolean): void {
    this.titleMode = active;
  }

  public setPartner(npcId: string): void {
    if (this.characters.some((c) => c.id === npcId)) {
      this.partnerId = npcId;
    }
  }

  public getDistrict(): DistrictId {
    return this.districtId;
  }

  public switchDistrict(id: DistrictId): void {
    if (this.district) {
      this.scene.remove(this.district.group);
      this.district.dispose();
    }
    this.clearEntities();

    const built = buildDistrict(id, this.callbacks.getBillboardUrl());
    this.district = built;
    this.districtId = id;
    this.scene.add(built.group);

    this.scene.background = new THREE.Color(built.config.bgColor);
    this.scene.fog = new THREE.FogExp2(built.config.fogColor, built.config.fogDensity);
    this.hemiLight.color.setHex(built.config.hemiSky);
    this.hemiLight.groundColor.setHex(built.config.hemiGround);
    this.hemiLight.intensity = built.config.hemiIntensity;
    this.keyLight.color.setHex(built.config.keyColor);
    this.keyLight.intensity = built.config.keyIntensity;
    this.keyLight.position.set(...built.config.keyPos);
    this.rimLight.color.setHex(built.config.rimColor);
    this.rimLight.intensity = built.config.rimIntensity;

    this.playerPos.set(...built.config.spawnPos);
    this.playerYaw = built.config.spawnYaw;
    this.cameraYaw = built.config.spawnYaw;
    this.playerRoot.position.copy(this.playerPos);
    this.playerRoot.rotation.y = this.playerYaw;

    this.spawnNpcKiosks(built);
    this.spawnEnemies(built);
    this.audio.setDistrict(id);
    this.pushHudSnapshot();
  }

  private clearEntities(): void {
    while (this.entityGroup.children.length > 0) {
      const child = this.entityGroup.children[0];
      this.entityGroup.remove(child);
    }
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.particles = [];
    this.npcKiosks = [];
  }

  private spawnNpcKiosks(built: BuiltDistrict): void {
    for (const k of this.npcKiosks) {
      this.entityGroup.remove(k.group);
    }
    this.npcKiosks = [];

    built.npcAnchors.forEach((anchor) => {
      const npc = this.characters.find((c) => c.id === anchor.npcId);
      if (!npc) return;
      const colorHex = FACTION_COLORS[npc.factionId] ?? '#00F0FF';
      const color = new THREE.Color(colorHex);
      const group = new THREE.Group();
      group.position.copy(anchor.position);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.35, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.85 })
      );
      pedestal.position.y = 0.14;
      group.add(pedestal);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.22, 0.06, 6, 28),
        new THREE.MeshBasicMaterial({ color })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.34;
      group.add(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.65, 3.2, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      pillar.position.y = 1.7;
      group.add(pillar);

      const holoFigure = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.28, 1.1, 4, 8),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, wireframe: true })
      );
      holoFigure.position.y = 1.25;
      group.add(holoFigure);

      this.entityGroup.add(group);
      this.npcKiosks.push({ npc, group, ring, pos: anchor.position.clone(), color: colorHex });
    });
  }

  private spawnEnemies(built: BuiltDistrict): void {
    const baseColors: Record<DistrictId, [number, number]> = {
      sky_spire: [0x38bdf8, 0xf5d08a],
      undermarket: [0xff2a85, 0xffb800],
      dead_tide: [0xff2e4c, 0xa855f7],
    };
    const [colA, colB] = baseColors[built.id];

    built.patrolPoints.forEach((pt, idx) => {
      const isEnforcer = idx % 2 === 1;
      const baseColor = isEnforcer ? colB : colA;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x161b26,
        emissive: baseColor,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.75,
      });

      const group = new THREE.Group();
      if (isEnforcer) {
        const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.65, 0.78), bodyMat);
        torso.position.y = 0.0;
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.35, 0.55),
          new THREE.MeshBasicMaterial({ color: baseColor })
        );
        head.position.y = 1.05;
        group.add(torso, head);
      } else {
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), bodyMat);
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.16, 0.45),
          new THREE.MeshBasicMaterial({ color: baseColor })
        );
        group.add(core, wing);
      }

      const startPos = pt.clone();
      group.position.copy(startPos);
      this.entityGroup.add(group);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const telegraphLine = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: 0xff2e4c, transparent: true, opacity: 0.85 })
      );
      telegraphLine.visible = false;
      this.entityGroup.add(telegraphLine);

      const maxHp = isEnforcer ? 180 : 120;
      this.enemies.push({
        id: `${built.id}_enemy_${idx}`,
        archetype: isEnforcer ? 'enforcer' : 'drone',
        mesh: group,
        bodyMat,
        baseColor,
        homePos: startPos.clone(),
        pos: startPos,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
        stunTimer: 0,
        burnTimer: 0,
        burnTick: 0,
        fireCooldown: 1.5 + idx * 0.7,
        telegraphLine,
        telegraphTimer: 0,
        patrolPhase: idx * 1.4,
      });
    });
  }

  public setMoveInput(x: number, y: number): void {
    this.moveInput.x = Math.max(-1, Math.min(1, x));
    this.moveInput.y = Math.max(-1, Math.min(1, y));
  }

  public setKey(code: string, down: boolean): void {
    if (down) this.keysPressed.add(code);
    else this.keysPressed.delete(code);
  }

  public orbitCamera(dx: number, dy: number): void {
    this.cameraYaw -= dx * 0.0065;
    this.cameraPitch = Math.max(0.05, Math.min(0.62, this.cameraPitch + dy * 0.004));
  }

  public setFireHeld(held: boolean): void {
    this.fireHeld = held;
    if (held) this.tryFireWeapon();
  }

  public cycleWeapon(): WeaponClass {
    const order: WeaponClass[] = ['PWR', 'TECH', 'SMRT'];
    this.weaponClass = order[(order.indexOf(this.weaponClass) + 1) % order.length];
    this.audio.play('holoPing');
    this.pushHudSnapshot();
    return this.weaponClass;
  }

  public setWeapon(w: WeaponClass): void {
    this.weaponClass = w;
    this.audio.play('holoPing');
    this.pushHudSnapshot();
  }

  public toggleCamera(): CameraMode {
    this.cameraMode = this.cameraMode === '3P' ? '1P' : '3P';
    this.operativeGroup.visible = this.cameraMode === '3P';
    this.audio.play('holoPing');
    this.pushHudSnapshot();
    return this.cameraMode;
  }

  public toggleBike(): boolean {
    this.mounted = !this.mounted;
    this.hoverbikeGroup.visible = this.mounted;
    this.operativeGroup.position.y = this.mounted ? 0.56 : 0;
    if (!this.mounted) this.autoCruise = false;
    this.audio.play('hoverbike');
    this.callbacks.onCombatEvent({
      type: 'alert',
      text: this.mounted ? 'KURO-X9 MOUNTED' : 'DISMOUNTED',
      color: '#00F0FF',
    });
    this.pushHudSnapshot();
    return this.mounted;
  }

  public toggleAutoCruise(): boolean {
    if (!this.mounted) this.toggleBike();
    this.autoCruise = !this.autoCruise;
    this.audio.play('holoPing');
    this.pushHudSnapshot();
    return this.autoCruise;
  }

  public triggerKatanaDash(): void {
    if (this.katanaCooldown > 0 || this.titleMode) return;
    this.katanaCooldown = 1.6;
    this.katanaSwingTimer = 0.28;
    this.katanaArc.visible = true;
    this.audio.play('katana');

    const target = this.getTargetEnemy();
    const dashDir = new THREE.Vector3();
    if (target && target.pos.distanceTo(this.playerPos) < 15) {
      dashDir.subVectors(target.pos, this.playerPos).setY(0).normalize();
      this.playerYaw = Math.atan2(-dashDir.x, -dashDir.z);
    } else {
      dashDir.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    }

    const nextPos = this.playerPos.clone().addScaledVector(dashDir, 4.8);
    this.clampToBounds(nextPos);
    this.playerPos.copy(nextPos);
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x00f0ff, 12);

    this.enemies.forEach((e) => {
      if (!e.alive) return;
      if (e.pos.distanceTo(this.playerPos) < 6.4) {
        this.damageEnemy(e, 95 * (this.markAllTimer > 0 ? 1.8 : 1), '#00F0FF', 'CRIT');
      }
    });
    this.addShake(0.18, 0.28);
  }

  public triggerQuickhack(slot: 0 | 1 | 2): void {
    if (this.titleMode || this.qhCooldowns[slot] > 0) return;
    const costs = [2, 2, 4];
    const cooldowns = [5, 7, 10];
    const cost = costs[slot];
    if (this.ram < cost) {
      this.callbacks.onCombatEvent({ type: 'alert', text: 'LOW RAM', color: '#FFB800' });
      return;
    }

    const target = this.getTargetEnemy();
    if (!target) {
      this.callbacks.onCombatEvent({ type: 'alert', text: 'NO TARGET', color: '#94A3B8' });
      return;
    }

    this.ram -= cost;
    this.qhCooldowns[slot] = cooldowns[slot];
    this.audio.play('quickhack');

    const origin = this.playerPos.clone().add(new THREE.Vector3(0, 1.5, 0));
    if (slot === 0) {
      // Overheat
      this.spawnBeam(origin, target.pos, 0xffb800, 0.14, 0.35);
      target.burnTimer = 4.0;
      target.burnTick = 0;
      this.damageEnemy(target, 55, '#FFB800', 'OVERHEAT');
    } else if (slot === 1) {
      // Optic Reboot
      this.spawnBeam(origin, target.pos, 0x00f0ff, 0.14, 0.35);
      target.stunTimer = 3.8;
      target.telegraphTimer = 0;
      target.telegraphLine.visible = false;
      this.damageEnemy(target, 30, '#00F0FF', 'STUN');
    } else {
      // System Collapse / Blackwall Lance
      this.spawnBeam(origin, target.pos, 0xff2e4c, 0.26, 0.45);
      this.corruption = Math.min(100, this.corruption + 25);
      this.damageEnemy(target, 210, '#FF2E4C', 'COLLAPSE');
      this.addShake(0.26, 0.4);
      if (this.corruption >= 75) {
        this.callbacks.onCombatEvent({
          type: 'alert',
          text: `BLACKWALL ${Math.round(this.corruption)}%`,
          color: '#FF2E4C',
        });
      }
    }
    this.pushHudSnapshot();
  }

  public triggerSandevistan(): void {
    if (this.titleMode || this.sandevistanCooldown > 0) return;
    this.sandevistanTimer = 4.0;
    this.sandevistanCooldown = 14.0;
    this.audio.play('sandevistan');
    this.callbacks.onCombatEvent({ type: 'hack', text: 'SANDEVISTAN 0.3×', color: '#00F0FF' });
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x00f0ff, 16);
    this.pushHudSnapshot();
  }

  public triggerPartnerAssist(): CharacterData | null {
    if (this.titleMode || this.partnerCooldown > 0) return null;
    const partner = this.characters.find((c) => c.id === this.partnerId) ?? this.characters[0];
    if (!partner) return null;

    this.partnerCooldown = Math.max(8, partner.partnerSkill.cooldownSec * 0.65);
    this.audio.play('partner');
    const origin = this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0));

    switch (partner.id) {
      case 'sera_kang':
        this.corruption = Math.max(0, this.corruption - 35);
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.spawnBurst(origin, 0x38bdf8, 22);
        this.callbacks.onCombatEvent({ type: 'purge', text: 'NEURAL PURGE -35%', color: '#38BDF8' });
        break;
      case 'doc_voss':
        this.hp = Math.min(this.maxHp, this.hp + 35);
        this.stimBuffTimer = 8.0;
        this.spawnBurst(origin, 0x10b981, 18);
        this.callbacks.onCombatEvent({ type: 'heal', text: 'OVERCLOCK +35 HP', color: '#10B981' });
        break;
      case 'zero_mori': {
        this.ram = Math.min(this.maxRam, this.ram + 2);
        const live = this.enemies.filter((e) => e.alive).slice(0, 3);
        live.forEach((e) => {
          this.spawnBeam(origin, e.pos, 0xa855f7, 0.22, 0.45);
          this.damageEnemy(e, 115, '#A855F7', 'CASCADE');
        });
        break;
      }
      case 'captain_reyes': {
        const live = this.enemies.filter((e) => e.alive);
        live.forEach((e) => {
          e.stunTimer = 3.5;
          this.spawnBeam(e.pos.clone().add(new THREE.Vector3(0, 26, 0)), e.pos, 0x60a5fa, 0.28, 0.5);
          this.damageEnemy(e, 85, '#60A5FA', 'ORBITAL');
        });
        break;
      }
      case 'boss_jin':
        this.spawnBurst(origin, 0xf43f5e, 26);
        this.enemies.filter((e) => e.alive).forEach((e) => {
          if (e.pos.distanceTo(this.playerPos) < 16) {
            this.damageEnemy(e, 145, '#F43F5E', 'MONOWIRE');
          }
        });
        break;
      case 'lyra_chen':
        this.decoyTimer = 5.0;
        this.ram = Math.min(this.maxRam, this.ram + 4);
        this.spawnBurst(origin, 0x10b981, 18);
        this.callbacks.onCombatEvent({ type: 'hack', text: 'HOLO DECOY +4 RAM', color: '#10B981' });
        break;
      case 'mama_solis':
        this.markAllTimer = 8.0;
        this.callbacks.onReward(150, 0, 0);
        this.callbacks.onCombatEvent({ type: 'hack', text: 'TACTICAL PING +150₡', color: '#FFB800' });
        break;
      default:
        this.markAllTimer = 6.0;
        this.enemies.filter((e) => e.alive).forEach((e) => {
          this.spawnBeam(origin, e.pos, 0x60a5fa, 0.12, 0.3);
          this.damageEnemy(e, 60, '#60A5FA', 'SCAN');
        });
        break;
    }

    this.addShake(0.22, 0.32);
    this.pushHudSnapshot();
    return partner;
  }

  public tryFireWeapon(): void {
    if (this.titleMode || this.fireCooldown > 0) return;
    const rateMult = this.stimBuffTimer > 0 ? 0.68 : 1.0;
    const target = this.getTargetEnemy();
    const muzzle = this.playerPos.clone().add(new THREE.Vector3(0, 1.38, 0));
    const dir = target
      ? target.pos.clone().sub(muzzle).normalize()
      : new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));

    if (this.weaponClass === 'PWR') {
      this.fireCooldown = 0.2 * rateMult;
      this.audio.play('gun');
      const mesh = new THREE.Mesh(
        this.boltGeo,
        new THREE.MeshBasicMaterial({ color: 0xffb800 })
      );
      mesh.position.copy(muzzle);
      this.entityGroup.add(mesh);
      this.projectiles.push({
        mesh,
        pos: muzzle,
        vel: dir.multiplyScalar(38),
        kind: 'pwr',
        life: 1.4,
        damage: 34,
        bouncesLeft: 1,
      });
    } else if (this.weaponClass === 'TECH') {
      this.fireCooldown = 0.56 * rateMult;
      this.audio.play('rail');
      const endPt = target ? target.pos.clone() : muzzle.clone().addScaledVector(dir, 36);
      this.spawnBeam(muzzle, endPt, 0x00f0ff, 0.16, 0.24);
      if (target) {
        this.damageEnemy(target, 90, '#00F0FF', 'RAIL');
      }
      this.addShake(0.1, 0.18);
    } else {
      this.fireCooldown = 0.48 * rateMult;
      this.audio.play('smart');
      [-0.6, 0, 0.6].forEach((offset) => {
        const mesh = new THREE.Mesh(
          this.missileGeo,
          new THREE.MeshBasicMaterial({ color: 0xff2a85 })
        );
        const start = muzzle.clone().add(new THREE.Vector3(offset, 0.35, 0));
        mesh.position.copy(start);
        this.entityGroup.add(mesh);
        this.projectiles.push({
          mesh,
          pos: start,
          vel: dir.clone().multiplyScalar(18).add(new THREE.Vector3(offset * 7, 5, 0)),
          kind: 'smrt',
          life: 2.2,
          damage: 28,
          bouncesLeft: 0,
          targetId: target?.id,
        });
      });
    }
  }

  private getTargetEnemy(): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dist = e.pos.distanceTo(this.playerPos);
      if (dist > 34) continue;
      if (dist < bestScore) {
        bestScore = dist;
        best = e;
      }
    }
    return best;
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, color: string, tag?: string): void {
    if (!enemy.alive) return;
    const finalDmg = Math.round(amount * (this.markAllTimer > 0 ? 1.5 : 1.0));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.16;
    enemy.bodyMat.emissive.setHex(0xffffff);
    enemy.bodyMat.emissiveIntensity = 1.6;
    this.audio.play('hit');

    const proj = this.projectToScreen(enemy.pos.clone().add(new THREE.Vector3(0, 1.4, 0)));
    this.callbacks.onCombatEvent({
      type: 'damage',
      text: tag ? `${tag} ${finalDmg}` : `${finalDmg}`,
      color,
      x: proj.x,
      y: proj.y,
    });
    this.spawnBurst(enemy.pos, new THREE.Color(color).getHex(), 6);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.respawnTimer = 5.5;
      enemy.mesh.visible = false;
      enemy.telegraphLine.visible = false;
      this.kills += 1;
      this.audio.play('explosion');
      this.spawnBurst(enemy.pos, enemy.baseColor, 18);
      const credits = enemy.archetype === 'enforcer' ? 180 : 120;
      const shards = enemy.archetype === 'enforcer' ? 12 : 6;
      const xp = enemy.archetype === 'enforcer' ? 120 : 80;
      this.callbacks.onReward(credits, shards, xp);
      this.callbacks.onCombatEvent({
        type: 'kill',
        text: `+${credits}₡ +${shards}SHD`,
        color: '#FFB800',
        x: proj.x,
        y: proj.y - 24,
        credits,
        shards,
        xp,
      });
    }
  }

  private spawnBeam(a: THREE.Vector3, b: THREE.Vector3, color: number, radius: number, life: number): void {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.1, dir.length());
    const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.entityGroup.add(mesh);
    this.beams.push({ mesh, life, maxLife: life });
  }

  private spawnBurst(origin: THREE.Vector3, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(origin);
      this.entityGroup.add(mesh);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        Math.random() * 8 + 1.5,
        (Math.random() - 0.5) * 10
      );
      this.particles.push({ mesh, vel, life: 0.45 + Math.random() * 0.25, maxLife: 0.7 });
    }
  }

  private addShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private clampToBounds(pos: THREE.Vector3): void {
    const bounds = this.district?.config.bounds ?? 26;
    pos.x = Math.max(-bounds, Math.min(bounds, pos.x));
    pos.z = Math.max(-bounds, Math.min(bounds, pos.z));
    if (this.district) {
      for (const box of this.district.obstacles) {
        if (pos.x > box.minX && pos.x < box.maxX && pos.z > box.minZ && pos.z < box.maxZ) {
          const dLeft = Math.abs(pos.x - box.minX);
          const dRight = Math.abs(box.maxX - pos.x);
          const dMinZ = Math.abs(pos.z - box.minZ);
          const dMaxZ = Math.abs(box.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dMinZ, dMaxZ);
          if (m === dLeft) pos.x = box.minX;
          else if (m === dRight) pos.x = box.maxX;
          else if (m === dMinZ) pos.z = box.minZ;
          else pos.z = box.maxZ;
        }
      }
    }
  }

  private handleResize(): void {
    if (!this.renderer || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.loop);
    if (this.contextLost || !this.renderer) return;

    this.timer.update();
    const rawDt = Math.min(this.timer.getDelta(), 0.1);
    const dt = rawDt > 0 ? rawDt : 0.016;
    this.elapsed += dt;
    this.frameCount += 1;

    this.stepSimulation(dt);
    this.district?.update(dt, this.elapsed);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);
    this.updateTelemetry();

    if (this.elapsed - this.lastHudPush > 0.065) {
      this.pushHudSnapshot();
    }
  };

  private stepSimulation(dt: number): void {
    const enemyTimeScale = this.sandevistanTimer > 0 ? 0.3 : 1.0;

    // Cooldowns & regen
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.katanaCooldown = Math.max(0, this.katanaCooldown - dt);
    this.sandevistanCooldown = Math.max(0, this.sandevistanCooldown - dt);
    this.sandevistanTimer = Math.max(0, this.sandevistanTimer - dt);
    this.partnerCooldown = Math.max(0, this.partnerCooldown - dt);
    this.stimBuffTimer = Math.max(0, this.stimBuffTimer - dt);
    this.markAllTimer = Math.max(0, this.markAllTimer - dt);
    this.decoyTimer = Math.max(0, this.decoyTimer - dt);
    this.qhCooldowns = [
      Math.max(0, this.qhCooldowns[0] - dt),
      Math.max(0, this.qhCooldowns[1] - dt),
      Math.max(0, this.qhCooldowns[2] - dt),
    ];
    this.ram = Math.min(this.maxRam, this.ram + dt * 0.85);
    this.corruption = Math.max(0, this.corruption - dt * 1.4);

    if (this.corruption >= 75 && !this.titleMode) {
      this.corruptionWarnTick += dt;
      if (this.corruptionWarnTick > 1.2) {
        this.corruptionWarnTick = 0;
        this.hp = Math.max(10, this.hp - 3);
      }
    }

    if (this.fireHeld && !this.titleMode) {
      this.tryFireWeapon();
    }

    // Katana slash anim
    if (this.katanaSwingTimer > 0) {
      this.katanaSwingTimer -= dt;
      const p = 1 - Math.max(0, this.katanaSwingTimer) / 0.28;
      this.katanaArc.rotation.z = -Math.PI * 0.95 + p * Math.PI * 1.4;
      this.katanaArc.scale.setScalar(0.85 + p * 0.55);
      (this.katanaArc.material as THREE.MeshBasicMaterial).opacity = 1 - p * 0.8;
      if (this.katanaSwingTimer <= 0) {
        this.katanaArc.visible = false;
      }
    }

    // Player movement
    let ix = this.moveInput.x;
    let iy = this.moveInput.y;
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) ix -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) ix += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) iy -= 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) iy += 1;
    if (this.autoCruise && Math.abs(iy) < 0.1) iy = -1;

    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const baseSpeed = this.mounted ? 18.2 : 7.6;
    if (!this.titleMode && mag > 0.05) {
      // Relative to cameraYaw: forward is (-sin(yaw), 0, -cos(yaw)), right is (cos(yaw), 0, -sin(yaw))
      const fwdX = -Math.sin(this.cameraYaw);
      const fwdZ = -Math.cos(this.cameraYaw);
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const moveX = rightX * ix + fwdX * -iy;
      const moveZ = rightZ * ix + fwdZ * -iy;
      this.playerPos.x += moveX * baseSpeed * dt;
      this.playerPos.z += moveZ * baseSpeed * dt;
      this.clampToBounds(this.playerPos);

      const targetYaw = Math.atan2(-moveX, -moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 11);

      this.currentBank = THREE.MathUtils.lerp(
        this.currentBank,
        this.mounted ? -ix * 0.34 : -ix * 0.08,
        Math.min(1, dt * 8)
      );
      this.currentSpeed = THREE.MathUtils.lerp(
        this.currentSpeed,
        this.mounted ? 168 * mag : 24 * mag,
        dt * 8
      );

      // Leg stride when on foot
      if (!this.mounted) {
        const swing = Math.sin(this.elapsed * 14) * 0.55;
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
      } else {
        this.leftLeg.rotation.x = 0.25;
        this.rightLeg.rotation.x = 0.25;
      }
    } else {
      this.currentBank = THREE.MathUtils.lerp(this.currentBank, 0, dt * 8);
      this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, 0, dt * 8);
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, dt * 8);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, dt * 8);
    }

    this.playerRoot.position.copy(this.playerPos);
    this.playerRoot.rotation.set(0, this.playerYaw, this.currentBank);
    if (this.mounted) {
      this.hoverbikeGroup.position.y = Math.sin(this.elapsed * 6) * 0.06;
      this.wakeRings.forEach((wr, i) => {
        const s = 0.85 + Math.sin(this.elapsed * 12 + i * Math.PI) * 0.25;
        wr.scale.setScalar(s);
      });
    }

    // Rotate NPC kiosk beacon rings
    this.npcKiosks.forEach((k, i) => {
      k.ring.rotation.z += dt * 1.4;
      k.ring.position.y = 0.34 + Math.sin(this.elapsed * 2.5 + i) * 0.08;
    });

    // Update enemies (scaled by Sandevistan!)
    const edt = dt * enemyTimeScale;
    this.enemies.forEach((e) => {
      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.alive = true;
          e.hp = e.maxHp;
          e.pos.copy(e.homePos);
          e.mesh.position.copy(e.pos);
          e.mesh.visible = true;
          e.stunTimer = 0;
          e.burnTimer = 0;
        }
        return;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0) {
          e.bodyMat.emissive.setHex(e.baseColor);
          e.bodyMat.emissiveIntensity = 0.55;
        }
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.8) {
          e.burnTick = 0;
          this.damageEnemy(e, 18, '#FFB800', 'BURN');
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= edt;
        e.mesh.rotation.y += edt * 8;
        return;
      }

      // Patrol hover motion
      e.patrolPhase += edt * (e.archetype === 'drone' ? 0.9 : 0.45);
      e.pos.x = e.homePos.x + Math.sin(e.patrolPhase) * 3.8;
      e.pos.y = e.homePos.y + Math.sin(e.patrolPhase * 2.1) * 0.35;
      e.mesh.position.copy(e.pos);
      e.mesh.lookAt(this.playerPos.x, e.pos.y, this.playerPos.z);

      if (!this.titleMode && this.decoyTimer <= 0) {
        const dist = e.pos.distanceTo(this.playerPos);
        if (dist < 28) {
          e.fireCooldown -= edt;
          if (e.fireCooldown <= 0.7 && e.fireCooldown > 0) {
            e.telegraphLine.visible = true;
            const attr = e.telegraphLine.geometry.getAttribute('position') as THREE.BufferAttribute;
            attr.setXYZ(0, e.pos.x, e.pos.y, e.pos.z);
            attr.setXYZ(1, this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
            attr.needsUpdate = true;
          } else if (e.fireCooldown <= 0) {
            e.telegraphLine.visible = false;
            e.fireCooldown = e.archetype === 'enforcer' ? 3.2 : 2.6;
            const dir = this.playerPos
              .clone()
              .add(new THREE.Vector3(0, 1.2, 0))
              .sub(e.pos)
              .normalize();
            const mesh = new THREE.Mesh(
              this.boltGeo,
              new THREE.MeshBasicMaterial({ color: 0xff2e4c })
            );
            mesh.position.copy(e.pos);
            this.entityGroup.add(mesh);
            this.projectiles.push({
              mesh,
              pos: e.pos.clone(),
              vel: dir.multiplyScalar(20),
              kind: 'enemy',
              life: 2.2,
              damage: e.archetype === 'enforcer' ? 10 : 6,
              bouncesLeft: 0,
            });
          }
        } else {
          e.telegraphLine.visible = false;
        }
      } else {
        e.telegraphLine.visible = false;
      }
    });

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      const pdt = p.kind === 'enemy' ? edt : dt;
      p.life -= pdt;

      if (p.kind === 'smrt' && p.targetId) {
        const tgt = this.enemies.find((e) => e.id === p.targetId && e.alive);
        if (tgt) {
          const desired = tgt.pos.clone().sub(p.pos).normalize().multiplyScalar(26);
          p.vel.lerp(desired, Math.min(1, pdt * 7));
          p.mesh.lookAt(tgt.pos);
        }
      }

      p.pos.addScaledVector(p.vel, pdt);
      if (p.pos.y <= 0.1 && p.bouncesLeft > 0) {
        p.pos.y = 0.1;
        p.vel.y = Math.abs(p.vel.y) * 0.7;
        p.bouncesLeft -= 1;
      }
      p.mesh.position.copy(p.pos);

      let remove = p.life <= 0;
      if (p.kind === 'enemy') {
        if (p.pos.distanceTo(this.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0))) < 1.15) {
          this.hp = Math.max(10, this.hp - p.damage);
          this.addShake(0.14, 0.18);
          this.callbacks.onCombatEvent({ type: 'playerHit', text: `-${p.damage} HP`, color: '#FF2E4C' });
          remove = true;
        }
      } else {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (p.pos.distanceTo(e.pos) < 1.45) {
            this.damageEnemy(e, p.damage, p.kind === 'smrt' ? '#FF2A85' : '#FFB800');
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        this.entityGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Update beams
    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      const b = this.beams[i];
      b.life -= dt;
      const mat = b.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, b.life / b.maxLife);
      if (b.life <= 0) {
        this.entityGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        mat.dispose();
        this.beams.splice(i, 1);
      }
    }

    // Update burst particles
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= 18 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.rotation.x += dt * 7;
      pt.mesh.rotation.y += dt * 5;
      const mat = pt.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.entityGroup.remove(pt.mesh);
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }

    // Passive heal when safe
    if (this.hp < this.maxHp && this.corruption < 75) {
      this.hp = Math.min(this.maxHp, this.hp + dt * 1.1);
    }
  }

  private updateCamera(dt: number): void {
    if (this.titleMode) {
      // Heroic orbiting skyline framing for the Title / Lifepath Gate
      const angle = this.elapsed * 0.22;
      const camX = Math.sin(angle) * 14;
      const camZ = 14 + Math.cos(angle) * 10;
      this.camera.position.set(camX, 5.8 + Math.sin(this.elapsed * 0.4) * 0.6, camZ);
      this.camera.lookAt(0, 8.5, -22);
      return;
    }

    if (this.cameraMode === '1P') {
      const eye = this.playerPos.clone().add(new THREE.Vector3(0, this.mounted ? 2.1 : 1.78, 0));
      const look = eye.clone().add(
        new THREE.Vector3(
          -Math.sin(this.cameraYaw),
          this.cameraPitch * 0.35,
          -Math.cos(this.cameraYaw)
        )
      );
      this.camera.position.lerp(eye, Math.min(1, dt * 16));
      this.camera.lookAt(look);
    } else {
      // Dramatic 3rd-person over-the-shoulder upward skyline framing
      const dist = this.mounted ? 9.2 : 7.0;
      const height = this.mounted ? 3.5 : 2.9;
      const ideal = new THREE.Vector3(
        this.playerPos.x + Math.sin(this.cameraYaw) * dist + Math.cos(this.cameraYaw) * 0.85,
        this.playerPos.y + height + this.cameraPitch * 2.4,
        this.playerPos.z + Math.cos(this.cameraYaw) * dist - Math.sin(this.cameraYaw) * 0.85
      );
      const lookAt = new THREE.Vector3(
        this.playerPos.x - Math.sin(this.cameraYaw) * 9,
        this.playerPos.y + 3.4,
        this.playerPos.z - Math.cos(this.cameraYaw) * 9
      );
      this.camera.position.lerp(ideal, Math.min(1, dt * 9));
      this.camera.lookAt(lookAt);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    }
  }

  private projectToScreen(worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = worldPos.clone().project(this.camera);
    const visible = v.z >= -1 && v.z <= 1;
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
      visible,
    };
  }

  private pushHudSnapshot(): void {
    this.lastHudPush = this.elapsed;
    const target = this.getTargetEnemy();
    let lockMarker: ScreenMarker | null = null;
    if (target) {
      const p = this.projectToScreen(target.pos);
      lockMarker = {
        id: target.id,
        x: p.x,
        y: p.y,
        visible: p.visible,
        distance: Math.round(target.pos.distanceTo(this.playerPos)),
        hpRatio: Math.max(0, target.hp / target.maxHp),
        isTarget: true,
      };
      this.lockedScreenPos = lockMarker;
    } else {
      this.lockedScreenPos = null;
    }

    let nearbyNpcId: string | null = null;
    let nearestDist = 7.5;
    const npcMarkers: ScreenMarker[] = this.npcKiosks.map((k) => {
      const dist = k.pos.distanceTo(this.playerPos);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearbyNpcId = k.npc.id;
      }
      const p = this.projectToScreen(k.pos.clone().add(new THREE.Vector3(0, 2.7, 0)));
      return {
        id: k.npc.id,
        x: p.x,
        y: p.y,
        visible: p.visible && dist < 42,
        distance: Math.round(dist),
        label: k.npc.id,
        color: k.color,
        portraitFile: k.npc.portraitFile,
        factionId: k.npc.factionId,
      };
    });

    const activeBuff =
      this.stimBuffTimer > 0
        ? 'OVERCLOCK'
        : this.markAllTimer > 0
          ? 'PING 1.5×'
          : this.decoyTimer > 0
            ? 'DECOY'
            : null;

    this.callbacks.onHudUpdate({
      district: this.districtId,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      ram: Number(this.ram.toFixed(1)),
      maxRam: this.maxRam,
      corruption: Math.round(this.corruption),
      enemiesAlive: this.enemies.filter((e) => e.alive).length,
      kills: this.kills,
      mounted: this.mounted,
      autoCruise: this.autoCruise,
      cameraMode: this.cameraMode,
      weaponClass: this.weaponClass,
      sandevistanActive: this.sandevistanTimer > 0,
      sandevistanTimeLeft: Number(this.sandevistanTimer.toFixed(1)),
      sandevistanCooldown: Number(this.sandevistanCooldown.toFixed(1)),
      katanaCooldown: Number(this.katanaCooldown.toFixed(1)),
      quickhackCooldowns: [
        Number(this.qhCooldowns[0].toFixed(1)),
        Number(this.qhCooldowns[1].toFixed(1)),
        Number(this.qhCooldowns[2].toFixed(1)),
      ],
      partnerCooldown: Number(this.partnerCooldown.toFixed(1)),
      partnerId: this.partnerId,
      lockTarget: lockMarker ?? this.lockedScreenPos,
      npcMarkers,
      nearbyNpcId,
      speedKmh: Math.round(this.currentSpeed),
      activeBuff,
    });
  }

  private updateTelemetry(): void {
    window.__SOULBREACH_DEBUG__ = {
      frameCount: this.frameCount,
      drawCalls: this.renderer?.info.render.calls ?? 0,
      district: this.districtId,
      playerPos: {
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
      },
      hp: Math.round(this.hp),
      ram: Number(this.ram.toFixed(1)),
      corruption: Math.round(this.corruption),
      enemiesAlive: this.enemies.filter((e) => e.alive).length,
      mounted: this.mounted,
      autoCruise: this.autoCruise,
      cameraMode: this.cameraMode,
      weaponClass: this.weaponClass,
      sandevistanActive: this.sandevistanTimer > 0,
      apiMode: this.callbacks.getApiMode(),
      lastError: this.lastError,
    };
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.district?.dispose();
    this.boltGeo.dispose();
    this.missileGeo.dispose();
    this.sparkGeo.dispose();
    this.timer.dispose();
    this.renderer?.dispose();
  }
}
