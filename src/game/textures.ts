import * as THREE from 'three';

export interface VillageTextures {
  grass: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  highwayRoad: THREE.CanvasTexture;
  brickRoad: THREE.CanvasTexture;
  dirtPath: THREE.CanvasTexture;
  corrugatedTinSilver: THREE.CanvasTexture;
  corrugatedTinBlue: THREE.CanvasTexture;
  corrugatedTinRust: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  redBrickWall: THREE.CanvasTexture;
  bambooWeave: THREE.CanvasTexture;
  paddyField: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createShopSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  textHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.strokeStyle = textHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 128);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px "Outfit", sans-serif';
  ctx.fillText(title, 256, 72);

  ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
  ctx.globalAlpha = 0.92;
  ctx.fillText(subtitle, 256, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createVillageTextures(maxAnisotropy: number): VillageTextures {
  const aniso = Math.min(maxAnisotropy, 8);
  const allTextures: THREE.CanvasTexture[] = [];

  // 1. Lush realistic rural grass with organic variation
  const [grassC, grassCtx] = makeCanvas(256, 256);
  grassCtx.fillStyle = '#477230';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = Math.random();
    grassCtx.fillStyle =
      r < 0.3 ? '#375c24' : r < 0.65 ? '#558439' : r < 0.9 ? '#679443' : '#736846';
    grassCtx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 4);
  }
  const grass = finalizeTexture(grassC, aniso, 90, 90);
  allTextures.push(grass);

  // 2. Village Asphalt Road
  const [roadC, roadCtx] = makeCanvas(256, 256);
  roadCtx.fillStyle = '#36393c';
  roadCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 45 + Math.floor(Math.random() * 32);
    roadCtx.fillStyle = `rgb(${v},${v},${v + 1})`;
    roadCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  roadCtx.fillStyle = '#867358';
  roadCtx.fillRect(0, 0, 20, 256);
  roadCtx.fillRect(236, 0, 20, 256);
  roadCtx.fillStyle = '#e7e5e4';
  roadCtx.fillRect(124, 18, 8, 92);
  roadCtx.fillRect(124, 146, 8, 92);
  const asphaltRoad = finalizeTexture(roadC, aniso, 1, 44);
  allTextures.push(asphaltRoad);

  // 3. Wide 2-Lane Bangladeshi Regional Highway (double yellow/white lines)
  const [hwC, hwCtx] = makeCanvas(256, 256);
  hwCtx.fillStyle = '#303336';
  hwCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 40 + Math.floor(Math.random() * 28);
    hwCtx.fillStyle = `rgb(${v},${v},${v + 2})`;
    hwCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  hwCtx.fillStyle = '#f5f5f4';
  hwCtx.fillRect(14, 0, 6, 256);
  hwCtx.fillRect(236, 0, 6, 256);
  hwCtx.fillStyle = '#facc15';
  hwCtx.fillRect(124, 16, 8, 88);
  hwCtx.fillRect(124, 144, 8, 88);
  const highwayRoad = finalizeTexture(hwC, aniso, 1, 60);
  allTextures.push(highwayRoad);

  // 4. Rural HBB Red-Brick Road
  const [brickC, brickCtx] = makeCanvas(256, 256);
  brickCtx.fillStyle = '#854635';
  brickCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 8; col++) {
      const bx = col * 32 + (row % 2 === 0 ? 0 : 16);
      const by = row * 16;
      const tone = 118 + Math.floor(Math.random() * 38);
      brickCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.44)}, ${Math.floor(tone * 0.33)})`;
      brickCtx.fillRect(bx % 256, by, 30, 14);
    }
  }
  const brickRoad = finalizeTexture(brickC, aniso, 1, 28);
  allTextures.push(brickRoad);

  // 5. Earthen Village Road (Kancha Rasta)
  const [dirtC, dirtCtx] = makeCanvas(256, 256);
  dirtCtx.fillStyle = '#977e5d';
  dirtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    dirtCtx.fillStyle = Math.random() > 0.5 ? '#826a4b' : '#ab916e';
    dirtCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const dirtPath = finalizeTexture(dirtC, aniso, 1, 22);
  allTextures.push(dirtPath);

  // 6. Corrugated Tin Roofs
  const makeTin = (base: string, light: string, dark: string) => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = light;
      ctx.fillRect(x, 0, 7, 256);
      ctx.fillStyle = dark;
      ctx.fillRect(x + 8, 0, 8, 256);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 126, 256, 3);
    const t = finalizeTexture(c, aniso, 3, 2);
    allTextures.push(t);
    return t;
  };
  const corrugatedTinSilver = makeTin('#a5aeb8', '#c6cfd8', '#7b848e');
  const corrugatedTinBlue = makeTin('#245585', '#3970a7', '#1a3f63');
  const corrugatedTinRust = makeTin('#884836', '#a35d49', '#6b3425');

  // 7. Plaster Wall
  const [plasterC, plasterCtx] = makeCanvas(256, 256);
  plasterCtx.fillStyle = '#eae2d3';
  plasterCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    plasterCtx.fillStyle = Math.random() > 0.5 ? 'rgba(170,155,130,0.18)' : 'rgba(255,255,255,0.16)';
    plasterCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const plasterWall = finalizeTexture(plasterC, aniso, 2, 1);
  allTextures.push(plasterWall);

  // 8. Exposed Red Brick Wall (for kiln, boundary walls, rural buildings)
  const [rbC, rbCtx] = makeCanvas(256, 256);
  rbCtx.fillStyle = '#8b3e2f';
  rbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 16; r++) {
    rbCtx.fillStyle = 'rgba(215, 200, 180, 0.35)';
    rbCtx.fillRect(0, r * 16, 256, 2);
    for (let c = 0; c < 8; c++) {
      const bx = (c * 32 + (r % 2) * 16) % 256;
      rbCtx.fillRect(bx, r * 16, 2, 16);
    }
  }
  const redBrickWall = finalizeTexture(rbC, aniso, 2, 2);
  allTextures.push(redBrickWall);

  // 9. Woven Bamboo Wall
  const [bamC, bamCtx] = makeCanvas(256, 256);
  bamCtx.fillStyle = '#b48f56';
  bamCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      bamCtx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#c8a368' : '#967440';
      bamCtx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  const bambooWeave = finalizeTexture(bamC, aniso, 3, 2);
  allTextures.push(bambooWeave);

  // 10. Paddy Field
  const [paddyC, paddyCtx] = makeCanvas(256, 256);
  paddyCtx.fillStyle = '#3b6d22';
  paddyCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    paddyCtx.fillStyle = '#538e2d';
    paddyCtx.fillRect(0, y, 256, 6);
    paddyCtx.fillStyle = '#75b03e';
    paddyCtx.fillRect(0, y + 2, 256, 2);
  }
  const paddyField = finalizeTexture(paddyC, aniso, 14, 14);
  allTextures.push(paddyField);

  // 11. Water Ripple
  const [waterC, waterCtx] = makeCanvas(256, 256);
  waterCtx.fillStyle = '#1b5d6c';
  waterCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 80; i++) {
    waterCtx.strokeStyle = 'rgba(155, 224, 236, 0.24)';
    waterCtx.lineWidth = 2;
    waterCtx.beginPath();
    waterCtx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      14 + Math.random() * 24,
      5 + Math.random() * 8,
      0,
      0,
      Math.PI * 2
    );
    waterCtx.stroke();
  }
  const waterRipple = finalizeTexture(waterC, aniso, 6, 6);
  allTextures.push(waterRipple);

  return {
    grass,
    asphaltRoad,
    highwayRoad,
    brickRoad,
    dirtPath,
    corrugatedTinSilver,
    corrugatedTinBlue,
    corrugatedTinRust,
    plasterWall,
    redBrickWall,
    bambooWeave,
    paddyField,
    waterRipple,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
