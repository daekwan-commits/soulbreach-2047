import * as THREE from 'three';
import type { DistrictId } from '../types';
import {
  createBlackwallTexture,
  createBuildingFacadeTexture,
  createFallbackBillboardAtlas,
  createGroundGridTexture,
  createNeonSignTexture,
  sliceQuadrantTexture,
} from './proceduralTextures';

export interface NpcAnchor {
  npcId: string;
  position: THREE.Vector3;
}

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DistrictVisualConfig {
  id: DistrictId;
  bgColor: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  bounds: number;
  spawnPos: [number, number, number];
  spawnYaw: number;
}

export interface BuiltDistrict {
  id: DistrictId;
  group: THREE.Group;
  config: DistrictVisualConfig;
  npcAnchors: NpcAnchor[];
  patrolPoints: THREE.Vector3[];
  obstacles: ObstacleBox[];
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function makeMatTracker() {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  return {
    geo<T extends THREE.BufferGeometry>(g: T): T {
      geometries.push(g);
      return g;
    },
    mat<T extends THREE.Material>(m: T): T {
      materials.push(m);
      return m;
    },
    tex<T extends THREE.Texture>(t: T): T {
      textures.push(t);
      return t;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function buildSkySpire(): BuiltDistrict {
  const track = makeMatTracker();
  const group = new THREE.Group();
  const animatedRings: THREE.Mesh[] = [];
  const avTrails: Array<{ mesh: THREE.Mesh; speed: number; baseZ: number; span: number }> = [];
  const obstacles: ObstacleBox[] = [];

  const groundTex = track.tex(createGroundGridTexture('#121B2B', '#284060', '#38BDF8', false));
  const ground = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(140, 140)),
    track.mat(
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.34,
        metalness: 0.55,
      })
    )
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Subtle elevated plaza rim
  const plazaRing = new THREE.Mesh(
    track.geo(new THREE.RingGeometry(24, 26.2, 48)),
    track.mat(
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    )
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.04;
  group.add(plazaRing);

  // Central Orbital Elevator tether shaft at north plaza
  const tetherMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd8ea,
      roughness: 0.25,
      metalness: 0.85,
      emissive: 0x0c3c59,
      emissiveIntensity: 0.65,
    })
  );
  const tether = new THREE.Mesh(track.geo(new THREE.CylinderGeometry(2.6, 3.6, 130, 12)), tetherMat);
  tether.position.set(0, 65, -24);
  group.add(tether);
  obstacles.push({ minX: -4.2, maxX: 4.2, minZ: -28.2, maxZ: -19.8 });

  // Vertical glowing energy conduits along tether
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    const conduit = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(0.32, 128, 0.32)),
      track.mat(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x00f0ff : 0xf5d08a }))
    );
    conduit.position.set(Math.cos(a) * 3.15, 64, -24 + Math.sin(a) * 3.15);
    group.add(conduit);
  }

  // Counter-rotating hologram crown rings
  [16, 28, 44].forEach((y, idx) => {
    const ring = new THREE.Mesh(
      track.geo(new THREE.TorusGeometry(6.5 + idx * 2.2, 0.22 + idx * 0.06, 8, 48)),
      track.mat(
        new THREE.MeshBasicMaterial({
          color: idx === 1 ? 0xf5d08a : 0x00f0ff,
          transparent: true,
          opacity: 0.82 - idx * 0.14,
        })
      )
    );
    ring.position.set(0, y, -24);
    ring.rotation.x = Math.PI / 2 + (idx - 1) * 0.18;
    group.add(ring);
    animatedRings.push(ring);
  });

  // Towering platinum & obsidian arcology skyscrapers
  const spireFacade = track.tex(
    createBuildingFacadeTexture({
      baseColor: '#1B283C',
      windowColors: ['#9CEBFF', '#38BDF8', '#F5D08A', '#E2F2FF'],
      rows: 18,
      cols: 8,
      density: 0.56,
      stripeColor: '#38BDF8',
    })
  );
  const darkSpireFacade = track.tex(
    createBuildingFacadeTexture({
      baseColor: '#0E1624',
      windowColors: ['#00F0FF', '#7DD3FC', '#FDE68A'],
      rows: 22,
      cols: 6,
      density: 0.42,
      stripeColor: '#F5D08A',
    })
  );

  const spireSpecs: Array<[number, number, number, number, number, boolean]> = [
    [-22, -14, 11, 56, 11, true],
    [22, -14, 11, 62, 11, true],
    [-26, 8, 12, 48, 14, false],
    [26, 8, 12, 52, 14, false],
    [-16, -38, 14, 82, 12, false],
    [16, -38, 14, 78, 12, true],
    [-36, -30, 14, 68, 14, true],
    [36, -30, 14, 74, 14, false],
    [-24, 28, 13, 44, 12, true],
    [24, 28, 13, 42, 12, false],
    [0, -48, 16, 92, 12, true],
  ];

  spireSpecs.forEach(([x, z, w, h, d, light]) => {
    const mat = track.mat(
      new THREE.MeshStandardMaterial({
        map: light ? spireFacade : darkSpireFacade,
        roughness: 0.28,
        metalness: 0.72,
      })
    );
    const tower = new THREE.Mesh(track.geo(new THREE.BoxGeometry(w, h, d)), mat);
    tower.position.set(x, h / 2, z);
    group.add(tower);

    // Crown trim glow
    const crown = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5)),
      track.mat(new THREE.MeshBasicMaterial({ color: light ? 0x38bdf8 : 0xf5d08a }))
    );
    crown.position.set(x, h - 1.2, z);
    group.add(crown);

    if (Math.abs(x) < 28 && z > -24 && z < 26) {
      obstacles.push({
        minX: x - w / 2 - 0.8,
        maxX: x + w / 2 + 0.8,
        minZ: z - d / 2 - 0.8,
        maxZ: z + d / 2 + 0.8,
      });
    }
  });

  // Elevated translucent glass skybridges
  const bridgeMat = track.mat(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
      metalness: 0.9,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.4,
    })
  );
  [14, 26].forEach((y, i) => {
    const bridge = new THREE.Mesh(track.geo(new THREE.BoxGeometry(44, 0.65, 3.2)), bridgeMat);
    bridge.position.set(0, y, i === 0 ? -10 : 8);
    group.add(bridge);
    const rail = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(44, 0.16, 3.45)),
      track.mat(new THREE.MeshBasicMaterial({ color: 0xf5d08a }))
    );
    rail.position.set(0, y + 0.38, i === 0 ? -10 : 8);
    group.add(rail);
  });

  // Floating AV traffic light trails streaking past
  for (let i = 0; i < 18; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const mesh = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(0.28, 0.22, 4.8 + (i % 3) * 2.1)),
      track.mat(new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xf5d08a : 0x00f0ff }))
    );
    const baseZ = (i * 7.5) % 90 - 45;
    mesh.position.set((i % 2 === 0 ? -1 : 1) * (10 + (i % 4) * 5), 11 + (i % 6) * 4.5, baseZ);
    group.add(mesh);
    avTrails.push({ mesh, speed: dir * (18 + (i % 5) * 6), baseZ, span: 96 });
  }

  return {
    id: 'sky_spire',
    group,
    config: {
      id: 'sky_spire',
      bgColor: 0x13253e,
      fogColor: 0x172d4a,
      fogDensity: 0.011,
      hemiSky: 0x93d5ff,
      hemiGround: 0x1d2b44,
      hemiIntensity: 1.35,
      keyColor: 0xffe4b8,
      keyIntensity: 2.2,
      keyPos: [26, 48, 22],
      rimColor: 0x00f0ff,
      rimIntensity: 1.4,
      bounds: 34,
      spawnPos: [0, 0, 14],
      spawnYaw: 0,
    },
    npcAnchors: [
      { npcId: 'sera_kang', position: new THREE.Vector3(-8, 0, -4) },
      { npcId: 'captain_reyes', position: new THREE.Vector3(8, 0, -2) },
    ],
    patrolPoints: [
      new THREE.Vector3(-12, 2.2, 6),
      new THREE.Vector3(12, 2.2, 6),
      new THREE.Vector3(10, 2.8, -12),
      new THREE.Vector3(-10, 2.8, -12),
      new THREE.Vector3(0, 3.2, -6),
    ],
    obstacles,
    update(dt, elapsed) {
      animatedRings.forEach((r, i) => {
        r.rotation.z += dt * (i % 2 === 0 ? 0.35 : -0.25);
        r.position.y = [16, 28, 44][i] + Math.sin(elapsed * 0.9 + i) * 0.45;
      });
      avTrails.forEach((t) => {
        t.mesh.position.z += t.speed * dt;
        if (t.mesh.position.z > t.span / 2) t.mesh.position.z = -t.span / 2;
        if (t.mesh.position.z < -t.span / 2) t.mesh.position.z = t.span / 2;
      });
    },
    dispose() {
      track.dispose();
    },
  };
}

function buildUndermarket(billboardUrl: string): BuiltDistrict {
  const track = makeMatTracker();
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];
  const billboardMaterials: THREE.MeshBasicMaterial[] = [];

  // Rain-slick wet reflective dark asphalt
  const roadTex = track.tex(createGroundGridTexture('#070A12', '#1B2840', '#FF2A85', true));
  const ground = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(130, 130)),
    track.mat(
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.22,
        metalness: 0.68,
      })
    )
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Brutalist neon canyon facades
  const canyonFacade = track.tex(
    createBuildingFacadeTexture({
      baseColor: '#0A0D18',
      windowColors: ['#00F0FF', '#FF2A85', '#FFB800', '#38BDF8'],
      rows: 20,
      cols: 6,
      density: 0.48,
      stripeColor: '#FF2A85',
    })
  );

  const blocks: Array<[number, number, number, number, number]> = [
    [-19, -24, 12, 46, 14],
    [19, -24, 12, 48, 14],
    [-19, -6, 12, 38, 14],
    [19, -6, 12, 42, 14],
    [-19, 12, 12, 34, 14],
    [19, 12, 12, 36, 14],
    [-20, 29, 13, 30, 12],
    [20, 29, 13, 32, 12],
    [0, -40, 32, 54, 12],
  ];

  blocks.forEach(([x, z, w, h, d]) => {
    const b = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(w, h, d)),
      track.mat(
        new THREE.MeshStandardMaterial({
          map: canyonFacade,
          roughness: 0.52,
          metalness: 0.48,
        })
      )
    );
    b.position.set(x, h / 2, z);
    group.add(b);
    if (Math.abs(x) < 22 && z > -28 && z < 28) {
      obstacles.push({
        minX: x - w / 2 - 0.6,
        maxX: x + w / 2 + 0.6,
        minZ: z - d / 2 - 0.6,
        maxZ: z + d / 2 + 0.6,
      });
    }
  });

  // 2x2 UV-sliced holographic billboards (procedural fallback immediately, upgraded when real PNG loads!)
  const fallbackAtlas = track.tex(createFallbackBillboardAtlas());
  const quadrantCoords: Array<[0 | 1, 0 | 1]> = [
    [0, 1], // cyan orbital compass
    [1, 1], // magenta cyber eye
    [0, 0], // amber ramen bowl
    [1, 0], // crimson glitch skull
  ];

  const billboardSpecs: Array<{ pos: [number, number, number]; rotY: number; size: [number, number]; q: number }> = [
    { pos: [-12.6, 10.5, -14], rotY: Math.PI / 2, size: [9, 6.2], q: 0 },
    { pos: [12.6, 12.0, -10], rotY: -Math.PI / 2, size: [9, 6.2], q: 1 },
    { pos: [-12.6, 7.6, 4], rotY: Math.PI / 2, size: [8.2, 5.6], q: 2 },
    { pos: [12.6, 9.2, 8], rotY: -Math.PI / 2, size: [8.2, 5.6], q: 3 },
    { pos: [0, 18.0, -33.6], rotY: 0, size: [15, 9.5], q: 1 },
    { pos: [-8, 12.5, -33.6], rotY: 0, size: [7.5, 5.4], q: 0 },
    { pos: [8, 12.5, -33.6], rotY: 0, size: [7.5, 5.4], q: 2 },
  ];

  const bbEntries: Array<{ mat: THREE.MeshBasicMaterial; q: number }> = [];
  billboardSpecs.forEach((spec) => {
    const [col, row] = quadrantCoords[spec.q];
    const tex = track.tex(sliceQuadrantTexture(fallbackAtlas, col, row));
    const mat = track.mat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: false,
      })
    );
    const panel = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(spec.size[0], spec.size[1])), mat);
    panel.position.set(...spec.pos);
    panel.rotation.y = spec.rotY;
    group.add(panel);

    // Frame border
    const frameColors = [0x00f0ff, 0xff2a85, 0xffb800, 0xff2e4c];
    const frame = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(spec.size[0] + 0.35, spec.size[1] + 0.35, 0.25)),
      track.mat(new THREE.MeshBasicMaterial({ color: frameColors[spec.q], wireframe: true }))
    );
    frame.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    frame.rotation.y = spec.rotY;
    group.add(frame);

    billboardMaterials.push(mat);
    bbEntries.push({ mat, q: spec.q });
  });

  // Load real /art/billboard_holo_pack.png asynchronously
  let disposed = false;
  const loader = new THREE.TextureLoader();
  loader.load(
    billboardUrl,
    (loadedTex) => {
      if (disposed) {
        loadedTex.dispose();
        return;
      }
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      track.tex(loadedTex);
      bbEntries.forEach(({ mat, q }) => {
        const [col, row] = quadrantCoords[q];
        const sliced = track.tex(sliceQuadrantTexture(loadedTex, col, row));
        mat.map = sliced;
        mat.needsUpdate = true;
      });
    },
    undefined,
    () => {
      // Keep procedural fallback silently when served standalone.
    }
  );

  // Vertical glowing Korean/English neon signs
  const signDefs = [
    { text: '소울싱크', sub: 'SOULSYNC', bg: '#081320', col: '#00F0FF', pos: [-11.8, 12, -2] as [number, number, number] },
    { text: '누들-9', sub: 'NOODLE-9', bg: '#1D1206', col: '#FFB800', pos: [11.8, 11, -18] as [number, number, number] },
    { text: '타이거즈', sub: 'CHROME', bg: '#1E0816', col: '#FF2A85', pos: [-11.8, 14, -22] as [number, number, number] },
    { text: '시빅망', sub: 'CIVIC-NET', bg: '#061B14', col: '#10B981', pos: [11.8, 9.5, 2] as [number, number, number] },
  ];
  signDefs.forEach((s) => {
    const tex = track.tex(createNeonSignTexture(s.text, s.sub, s.bg, s.col));
    const mesh = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(0.32, 6.4, 2.2)),
      track.mat(new THREE.MeshBasicMaterial({ map: tex }))
    );
    mesh.position.set(...s.pos);
    group.add(mesh);
  });

  // Street-food stalls flanking lower canyon
  const stallSpecs = [
    { x: -10.4, z: -2, col: 0xffb800 },
    { x: 10.4, z: -8, col: 0xff2a85 },
    { x: -10.4, z: 12, col: 0x00f0ff },
    { x: 10.4, z: 10, col: 0xffb800 },
  ];
  stallSpecs.forEach((st) => {
    const base = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(2.6, 1.4, 4.4)),
      track.mat(new THREE.MeshStandardMaterial({ color: 0x161c2a, roughness: 0.6, metalness: 0.5 }))
    );
    base.position.set(st.x, 0.7, st.z);
    group.add(base);
    const awning = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(3.2, 0.25, 4.8)),
      track.mat(new THREE.MeshBasicMaterial({ color: st.col }))
    );
    awning.position.set(st.x, 2.7, st.z);
    group.add(awning);
  });

  // Overhead Skyway Neon-02 arch rings
  const archRings: THREE.Mesh[] = [];
  [-18, 0, 16].forEach((z, idx) => {
    const arch = new THREE.Mesh(
      track.geo(new THREE.TorusGeometry(13.2, 0.26, 8, 40, Math.PI)),
      track.mat(new THREE.MeshBasicMaterial({ color: idx === 1 ? 0x00f0ff : 0xff2a85 }))
    );
    arch.position.set(0, 6.2, z);
    group.add(arch);
    archRings.push(arch);
  });

  // Drifting 3D acid rain streaks
  const rainCount = 420;
  const rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i += 1) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 28;
    const z = (Math.random() - 0.5) * 62;
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - 0.08;
    rainPositions[idx + 4] = y - 1.35;
    rainPositions[idx + 5] = z;
  }
  const rainGeo = track.geo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    track.mat(
      new THREE.LineBasicMaterial({
        color: 0x7beeff,
        transparent: true,
        opacity: 0.42,
      })
    )
  );
  group.add(rainLines);

  return {
    id: 'undermarket',
    group,
    config: {
      id: 'undermarket',
      bgColor: 0x090814,
      fogColor: 0x0d0a1a,
      fogDensity: 0.022,
      hemiSky: 0x38bdf8,
      hemiGround: 0xff2a85,
      hemiIntensity: 0.9,
      keyColor: 0xffb8d4,
      keyIntensity: 1.5,
      keyPos: [14, 32, 12],
      rimColor: 0x00f0ff,
      rimIntensity: 1.6,
      bounds: 28,
      spawnPos: [0, 0, 14],
      spawnYaw: 0,
    },
    npcAnchors: [
      { npcId: 'doc_voss', position: new THREE.Vector3(-7.6, 0, -4) },
      { npcId: 'lyra_chen', position: new THREE.Vector3(7.6, 0, -10) },
      { npcId: 'boss_jin', position: new THREE.Vector3(-7.6, 0, -18) },
      { npcId: 'mama_solis', position: new THREE.Vector3(7.6, 0, 5) },
    ],
    patrolPoints: [
      new THREE.Vector3(-5, 2.0, -12),
      new THREE.Vector3(5, 2.0, -4),
      new THREE.Vector3(-4, 2.6, 2),
      new THREE.Vector3(5, 2.4, -20),
      new THREE.Vector3(0, 2.2, -14),
    ],
    obstacles,
    update(dt, elapsed) {
      const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < rainCount; i += 1) {
        const idx = i * 6;
        let y = arr[idx + 1] - 26 * dt;
        if (y < 0) y += 28;
        arr[idx + 1] = y;
        arr[idx + 4] = y - 1.35;
      }
      attr.needsUpdate = true;

      archRings.forEach((a, idx) => {
        const mat = a.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.72 + Math.sin(elapsed * 2.2 + idx) * 0.28;
      });
    },
    dispose() {
      disposed = true;
      track.dispose();
    },
  };
}

function buildDeadTide(): BuiltDistrict {
  const track = makeMatTracker();
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];

  // Dark mirror ocean plane
  const ocean = new THREE.Mesh(
    track.geo(new THREE.PlaneGeometry(180, 180, 20, 20)),
    track.mat(
      new THREE.MeshStandardMaterial({
        color: 0x050c18,
        roughness: 0.14,
        metalness: 0.9,
        emissive: 0x0c0b1e,
        emissiveIntensity: 0.45,
      })
    )
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.35;
  group.add(ocean);

  // Sunken causeway deck & piers
  const deckTex = track.tex(createGroundGridTexture('#131922', '#26313E', '#FF2E4C', true));
  const deck = new THREE.Mesh(
    track.geo(new THREE.BoxGeometry(28, 0.45, 58)),
    track.mat(
      new THREE.MeshStandardMaterial({
        map: deckTex,
        roughness: 0.45,
        metalness: 0.42,
      })
    )
  );
  deck.position.set(0, -0.22, -2);
  group.add(deck);

  // Tilted concrete data-center monolith ruins rising out of water
  const ruinFacade = track.tex(
    createBuildingFacadeTexture({
      baseColor: '#12151C',
      windowColors: ['#FF2E4C', '#A855F7', '#14B8A6'],
      rows: 16,
      cols: 5,
      density: 0.24,
      stripeColor: '#FF2E4C',
    })
  );
  const monolithSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-20, -14, 9, 34, 9, 0.14, -0.18],
    [21, -18, 10, 40, 10, -0.12, 0.16],
    [-24, 12, 8, 26, 8, 0.08, 0.2],
    [22, 10, 9, 28, 9, -0.1, -0.14],
    [-16, -38, 12, 48, 10, 0.07, 0.11],
    [16, -38, 12, 52, 10, -0.09, -0.1],
  ];
  monolithSpecs.forEach(([x, z, w, h, d, rx, rz]) => {
    const m = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(w, h, d)),
      track.mat(new THREE.MeshStandardMaterial({ map: ruinFacade, roughness: 0.72, metalness: 0.35 }))
    );
    m.position.set(x, h * 0.42, z);
    m.rotation.set(rx, x * 0.03, rz);
    group.add(m);
  });

  // Suspended catenary fiber-optic cable arcs
  const cablePairs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    [new THREE.Vector3(-18, 22, -14), new THREE.Vector3(19, 24, -18), 0xff2e4c],
    [new THREE.Vector3(-18, 16, -12), new THREE.Vector3(18, 18, 10), 0x14b8a6],
    [new THREE.Vector3(-20, 18, 10), new THREE.Vector3(18, 20, -16), 0xa855f7],
  ];
  cablePairs.forEach(([a, b, col]) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 9;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE.Mesh(
      track.geo(new THREE.TubeGeometry(curve, 24, 0.12, 6, false)),
      track.mat(new THREE.MeshBasicMaterial({ color: col }))
    );
    group.add(tube);
  });

  // Towering crimson Blackwall glitch rift wall
  const bwTex = track.tex(createBlackwallTexture());
  const bwMat = track.mat(
    new THREE.MeshBasicMaterial({
      map: bwTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const blackwall = new THREE.Mesh(track.geo(new THREE.PlaneGeometry(54, 34)), bwMat);
  blackwall.position.set(0, 15, -30);
  group.add(blackwall);

  // Floating glitch fracture bars in front of Blackwall
  const glitchBars: Array<{ mesh: THREE.Mesh; baseX: number; phase: number }> = [];
  for (let i = 0; i < 14; i += 1) {
    const w = 2.5 + (i % 4) * 2.2;
    const bar = new THREE.Mesh(
      track.geo(new THREE.BoxGeometry(w, 0.35 + (i % 3) * 0.25, 0.35)),
      track.mat(
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xff9bb0 : 0xff2e4c,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
    const baseX = (i - 6.5) * 2.8;
    bar.position.set(baseX, 3 + (i % 7) * 3.2, -28 + (i % 3) * 0.8);
    group.add(bar);
    glitchBars.push({ mesh: bar, baseX, phase: i * 1.3 });
  }

  // EMP distant lightning point light
  const empLight = new THREE.PointLight(0xff2e4c, 2.0, 90, 1.4);
  empLight.position.set(0, 22, -24);
  group.add(empLight);

  return {
    id: 'dead_tide',
    group,
    config: {
      id: 'dead_tide',
      bgColor: 0x06040d,
      fogColor: 0x100514,
      fogDensity: 0.02,
      hemiSky: 0x3b1f4d,
      hemiGround: 0x051b24,
      hemiIntensity: 0.95,
      keyColor: 0x14b8a6,
      keyIntensity: 1.45,
      keyPos: [-16, 28, 18],
      rimColor: 0xff2e4c,
      rimIntensity: 2.2,
      bounds: 24,
      spawnPos: [0, 0, 14],
      spawnYaw: 0,
    },
    npcAnchors: [
      { npcId: 'zero_mori', position: new THREE.Vector3(-7, 0, -14) },
      { npcId: 'detective_han', position: new THREE.Vector3(7, 0, -2) },
    ],
    patrolPoints: [
      new THREE.Vector3(-6, 2.1, -6),
      new THREE.Vector3(6, 2.1, -12),
      new THREE.Vector3(0, 2.5, -18),
      new THREE.Vector3(-5, 2.2, 2),
      new THREE.Vector3(5, 2.4, 4),
    ],
    obstacles,
    update(dt, elapsed) {
      bwTex.offset.y = (elapsed * 0.22) % 1;
      bwTex.offset.x = Math.sin(elapsed * 5.2) * 0.025;
      glitchBars.forEach((b) => {
        b.mesh.position.x = b.baseX + Math.sin(elapsed * 6.5 + b.phase) * 1.4;
        b.mesh.visible = Math.sin(elapsed * 9.3 + b.phase * 2.1) > -0.65;
      });
      // Periodic EMP lightning pulse
      const pulse = Math.sin(elapsed * 0.9);
      empLight.intensity = pulse > 0.92 ? 12 + Math.random() * 8 : 2.2 + Math.sin(elapsed * 4) * 0.6;
      const oMat = ocean.material as THREE.MeshStandardMaterial;
      oMat.emissiveIntensity = 0.35 + (pulse > 0.92 ? 0.5 : 0);
      void dt;
    },
    dispose() {
      track.dispose();
    },
  };
}

export function buildDistrict(id: DistrictId, billboardUrl: string): BuiltDistrict {
  switch (id) {
    case 'sky_spire':
      return buildSkySpire();
    case 'undermarket':
      return buildUndermarket(billboardUrl);
    case 'dead_tide':
      return buildDeadTide();
  }
}
