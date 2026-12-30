import * as THREE from 'three';

export interface FacadeOptions {
  baseColor: string;
  windowColors: string[];
  rows: number;
  cols: number;
  density: number;
  stripeColor?: string;
}

export function createBuildingFacadeTexture(opts: FacadeOptions): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.baseColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural panel lines
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < canvas.height; y += 32) {
    ctx.fillRect(0, y, canvas.width, 1);
  }

  const padX = 6;
  const padY = 6;
  const cellW = canvas.width / opts.cols;
  const cellH = canvas.height / opts.rows;

  // Deterministic pseudo-random per texture call
  let seed = opts.rows * 131 + opts.cols * 37 + opts.baseColor.charCodeAt(1) * 17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let r = 0; r < opts.rows; r += 1) {
    for (let c = 0; c < opts.cols; c += 1) {
      const lit = rand() < opts.density;
      if (lit) {
        const col = opts.windowColors[Math.floor(rand() * opts.windowColors.length)];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.5 + rand() * 0.5;
      } else {
        ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
        ctx.globalAlpha = 1;
      }
      ctx.fillRect(
        c * cellW + padX * 0.5,
        r * cellH + padY * 0.5,
        Math.max(2, cellW - padX),
        Math.max(2, cellH - padY)
      );
    }
  }
  ctx.globalAlpha = 1;

  if (opts.stripeColor) {
    ctx.fillStyle = opts.stripeColor;
    ctx.fillRect(0, 12, canvas.width, 4);
    ctx.fillRect(0, canvas.height - 16, canvas.width, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createGroundGridTexture(
  baseColor: string,
  lineColor: string,
  accentColor: string,
  wetPuddles = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  if (wetPuddles) {
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 97) % 512;
      const y = (i * 151) % 512;
      const rx = 38 + (i % 4) * 26;
      const ry = 24 + (i % 3) * 18;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, rx);
      grad.addColorStop(0, i % 2 === 0 ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 42, 133, 0.12)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Center lane glow stripes
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(252, 0, 8, 512);
  ctx.fillRect(12, 0, 4, 512);
  ctx.fillRect(496, 0, 4, 512);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

export function createNeonSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 488);

  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 58px system-ui, "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = Array.from(title);
  const startY = 256 - ((chars.length - 1) * 68) / 2;
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 128, startY + idx * 68);
  });

  ctx.shadowBlur = 8;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(subtitle, 128, 462);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fallback 2x2 procedural holo-billboard atlas matching billboard_holo_pack.png quadrants:
 * Top-left: cyan orbital compass | Top-right: magenta cyber eye
 * Bottom-left: amber neon ramen  | Bottom-right: crimson glitch skull
 */
export function createFallbackBillboardAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#05070D';
  ctx.fillRect(0, 0, 512, 512);

  const drawFrame = (ox: number, oy: number, color: string, label: string) => {
    const grad = ctx.createRadialGradient(ox + 128, oy + 128, 12, ox + 128, oy + 128, 120);
    grad.addColorStop(0, `${color}44`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, 256, 256);

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(ox + 16, oy + 16, 224, 224);

    ctx.fillStyle = color;
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, ox + 128, oy + 216);
  };

  // Top-left: Orbital Compass
  drawFrame(0, 0, '#00F0FF', 'ORBIS');
  ctx.strokeStyle = '#00F0FF';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 118, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(128, 48);
  ctx.lineTo(148, 118);
  ctx.lineTo(128, 188);
  ctx.lineTo(108, 118);
  ctx.closePath();
  ctx.stroke();

  // Top-right: Cyber Eye
  drawFrame(256, 0, '#FF2A85', 'SYNAPSE');
  ctx.strokeStyle = '#FF2A85';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(384, 118, 68, 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(384, 118, 22, 0, Math.PI * 2);
  ctx.stroke();

  // Bottom-left: Ramen Bowl
  drawFrame(0, 256, '#FFB800', 'NOODLE-9');
  ctx.strokeStyle = '#FFB800';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 376, 52, 0, Math.PI);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(108, 344);
  ctx.lineTo(168, 304);
  ctx.moveTo(126, 346);
  ctx.lineTo(182, 314);
  ctx.stroke();

  // Bottom-right: Glitch Hex
  drawFrame(256, 256, '#FF2E4C', 'NYX-0');
  ctx.strokeStyle = '#FF2E4C';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = 384 + Math.cos(a) * 52;
    const y = 372 + Math.sin(a) * 52;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#FF2E4C';
  ctx.fillRect(360, 362, 18, 12);
  ctx.fillRect(390, 362, 18, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBlackwallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255, 46, 76, 0.0)');
  grad.addColorStop(0.25, 'rgba(255, 46, 76, 0.45)');
  grad.addColorStop(0.5, 'rgba(255, 22, 64, 0.85)');
  grad.addColorStop(0.8, 'rgba(180, 12, 58, 0.55)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal glitch scanlines
  for (let y = 0; y < 512; y += 6) {
    const w = 120 + ((y * 73) % 380);
    const x = (y * 137) % Math.max(1, 512 - w);
    ctx.fillStyle = y % 18 === 0 ? 'rgba(255, 190, 210, 0.65)' : 'rgba(255, 46, 76, 0.42)';
    ctx.fillRect(x, y, w, y % 24 === 0 ? 5 : 2);
  }

  // Vertical firewall mesh bars
  ctx.fillStyle = 'rgba(255, 100, 120, 0.25)';
  for (let x = 0; x < 512; x += 32) {
    ctx.fillRect(x, 0, 2, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createSoftGlowTexture(hex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.25, hex);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function sliceQuadrantTexture(base: THREE.Texture, col: 0 | 1, row: 0 | 1): THREE.Texture {
  const cloned = base.clone();
  cloned.needsUpdate = true;
  cloned.colorSpace = THREE.SRGBColorSpace;
  cloned.wrapS = THREE.ClampToEdgeWrapping;
  cloned.wrapT = THREE.ClampToEdgeWrapping;
  cloned.repeat.set(0.5, 0.5);
  // Three.js flipY=true: row=1 is top half, row=0 is bottom half
  cloned.offset.set(col * 0.5, row * 0.5);
  return cloned;
}
