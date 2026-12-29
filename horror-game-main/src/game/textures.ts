import * as THREE from 'three';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  woodFloorAlbedo: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  woodFloorRough: THREE.CanvasTexture;
  walnutAlbedo: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  plasterAlbedo: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  wainscotAlbedo: THREE.CanvasTexture;
  rugAlbedo: THREE.CanvasTexture;
  rugBump: THREE.CanvasTexture;
  linenAlbedo: THREE.CanvasTexture;
  linenBump: THREE.CanvasTexture;
  curtainAlbedo: THREE.CanvasTexture;
  windowFrostAlpha: THREE.CanvasTexture;
  paintingAlbedo: THREE.CanvasTexture;
  motherPhotoAlbedo: THREE.CanvasTexture;
  cassetteLabelAlbedo: THREE.CanvasTexture;
  playerPlasticAlbedo: THREE.CanvasTexture;
  playerPlasticBump: THREE.CanvasTexture;
  playerPlasticRough: THREE.CanvasTexture;
  playerFaceplateAlbedo: THREE.CanvasTexture;
  playerCounterCanvas: HTMLCanvasElement;
  playerCounterTex: THREE.CanvasTexture;
  snowSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  condensationRing: THREE.CanvasTexture;
  clockCanvas: HTMLCanvasElement;
  clockTex: THREE.CanvasTexture;
  journalCanvas: HTMLCanvasElement;
  journalTex: THREE.CanvasTexture;
  frostCondensationTex: THREE.CanvasTexture;
  updateClock: (text: string, dim?: boolean) => void;
  updateJournal: (aftermath: boolean) => void;
  updateTapeCounter: (seconds: number) => void;
  dispose: () => void;
}

export function buildProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const textures: THREE.Texture[] = [];
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Oak Plank Hardwood Floor (albedo + bump + roughness)
  const floorSize = 512;
  const fColor = document.createElement('canvas');
  const fBump = document.createElement('canvas');
  const fRough = document.createElement('canvas');
  fColor.width = fBump.width = fRough.width = floorSize;
  fColor.height = fBump.height = fRough.height = floorSize;
  const fc = fColor.getContext('2d')!;
  const fb = fBump.getContext('2d')!;
  const fr = fRough.getContext('2d')!;
  const rngFloor = createRng(104729);
  const planks = 8;
  const plankH = floorSize / planks;

  for (let i = 0; i < planks; i++) {
    const y0 = i * plankH;
    const tone = 0.85 + rngFloor() * 0.28;
    const baseR = Math.round(58 * tone);
    const baseG = Math.round(44 * tone);
    const baseB = Math.round(34 * tone);
    fc.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    fc.fillRect(0, y0, floorSize, plankH);

    fb.fillStyle = `rgb(145,145,145)`;
    fb.fillRect(0, y0, floorSize, plankH);

    const rVal = Math.round(135 + rngFloor() * 55);
    fr.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    fr.fillRect(0, y0, floorSize, plankH);

    // Subtle wood grain lines
    for (let g = 0; g < 26; g++) {
      const gy = y0 + rngFloor() * plankH;
      const alpha = 0.08 + rngFloor() * 0.14;
      const dark = rngFloor() > 0.35;
      fc.strokeStyle = dark ? `rgba(22,14,9,${alpha})` : `rgba(110,85,62,${alpha * 0.7})`;
      fc.lineWidth = 0.8 + rngFloor() * 1.6;
      fc.beginPath();
      fc.moveTo(0, gy);
      const wave = (rngFloor() - 0.5) * 4;
      fc.bezierCurveTo(
        floorSize * 0.33,
        gy + wave,
        floorSize * 0.66,
        gy - wave,
        floorSize,
        gy + (rngFloor() - 0.5) * 2
      );
      fc.stroke();

      fb.strokeStyle = dark ? `rgba(90,90,90,0.22)` : `rgba(190,190,190,0.18)`;
      fb.lineWidth = 1;
      fb.stroke();
    }

    // Occasional plank seam
    const seamX = Math.floor((rngFloor() * 0.7 + 0.15) * floorSize);
    fc.fillStyle = 'rgba(12,9,7,0.85)';
    fc.fillRect(seamX, y0, 2, plankH);
    fb.fillStyle = 'rgb(20,20,20)';
    fb.fillRect(seamX, y0, 2, plankH);
    fr.fillStyle = 'rgb(240,240,240)';
    fr.fillRect(seamX, y0, 2, plankH);

    // Horizontal seam
    fc.fillStyle = 'rgba(10,7,5,0.9)';
    fc.fillRect(0, y0, floorSize, 2);
    fb.fillStyle = 'rgb(15,15,15)';
    fb.fillRect(0, y0, floorSize, 2);
    fr.fillStyle = 'rgb(245,245,245)';
    fr.fillRect(0, y0, floorSize, 2);
  }

  const woodFloorAlbedo = finalizeTexture(fColor, aniso, true, 3, 3);
  const woodFloorBump = finalizeTexture(fBump, aniso, false, 3, 3);
  const woodFloorRough = finalizeTexture(fRough, aniso, false, 3, 3);
  textures.push(woodFloorAlbedo, woodFloorBump, woodFloorRough);

  // 2. Brushed Dark Walnut Wood (furniture)
  const wCanvas = document.createElement('canvas');
  const wBump = document.createElement('canvas');
  wCanvas.width = wBump.width = 512;
  wCanvas.height = wBump.height = 512;
  const wc = wCanvas.getContext('2d')!;
  const wb = wBump.getContext('2d')!;
  const rngWalnut = createRng(8821);
  wc.fillStyle = '#3b2b20';
  wc.fillRect(0, 0, 512, 512);
  wb.fillStyle = '#888888';
  wb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const y = rngWalnut() * 512;
    const w = 1 + rngWalnut() * 2.5;
    const shade = rngWalnut() > 0.4 ? 'rgba(20,12,7,0.28)' : 'rgba(92,66,46,0.2)';
    wc.fillStyle = shade;
    wc.fillRect(0, y, 512, w);
    wb.fillStyle = rngWalnut() > 0.5 ? 'rgba(60,60,60,0.22)' : 'rgba(180,180,180,0.16)';
    wb.fillRect(0, y, 512, w);
  }
  const walnutAlbedo = finalizeTexture(wCanvas, aniso, true, 1, 1);
  const walnutBump = finalizeTexture(wBump, aniso, false, 1, 1);
  textures.push(walnutAlbedo, walnutBump);

  // 3. Cold Matte Plaster Walls
  const pCanvas = document.createElement('canvas');
  const pBump = document.createElement('canvas');
  pCanvas.width = pBump.width = 512;
  pCanvas.height = pBump.height = 512;
  const pc = pCanvas.getContext('2d')!;
  const pb = pBump.getContext('2d')!;
  const rngPlaster = createRng(3301);
  pc.fillStyle = '#2d3744';
  pc.fillRect(0, 0, 512, 512);
  pb.fillStyle = '#808080';
  pb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const x = rngPlaster() * 512;
    const y = rngPlaster() * 512;
    const r = 1 + rngPlaster() * 8;
    const a = 0.02 + rngPlaster() * 0.035;
    pc.fillStyle = rngPlaster() > 0.5 ? `rgba(170,190,214,${a})` : `rgba(14,20,28,${a})`;
    pc.beginPath();
    pc.arc(x, y, r, 0, Math.PI * 2);
    pc.fill();

    pb.fillStyle = rngPlaster() > 0.5 ? `rgba(180,180,180,${a * 1.4})` : `rgba(80,80,80,${a * 1.4})`;
    pb.beginPath();
    pb.arc(x, y, r * 0.7, 0, Math.PI * 2);
    pb.fill();
  }
  const plasterAlbedo = finalizeTexture(pCanvas, aniso, true, 2, 1.2);
  const plasterBump = finalizeTexture(pBump, aniso, false, 2, 1.2);
  textures.push(plasterAlbedo, plasterBump);

  // 4. Painted Wainscoting Panel Texture
  const wainCanvas = document.createElement('canvas');
  wainCanvas.width = wainCanvas.height = 256;
  const wnc = wainCanvas.getContext('2d')!;
  wnc.fillStyle = '#1e2631';
  wnc.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) {
    wnc.strokeStyle = 'rgba(10,14,20,0.65)';
    wnc.lineWidth = 3;
    wnc.strokeRect(x + 6, 10, 52, 236);
    wnc.strokeStyle = 'rgba(140,165,195,0.08)';
    wnc.lineWidth = 1.5;
    wnc.strokeRect(x + 9, 13, 46, 230);
  }
  const wainscotAlbedo = finalizeTexture(wainCanvas, aniso, true, 4, 1);
  textures.push(wainscotAlbedo);

  // 5. Woven Nordic Wool Rug
  const rCanvas = document.createElement('canvas');
  const rBump = document.createElement('canvas');
  rCanvas.width = rBump.width = 512;
  rCanvas.height = rBump.height = 512;
  const rc = rCanvas.getContext('2d')!;
  const rb = rBump.getContext('2d')!;
  const rngRug = createRng(9907);
  rc.fillStyle = '#2a303a';
  rc.fillRect(0, 0, 512, 512);
  rb.fillStyle = '#808080';
  rb.fillRect(0, 0, 512, 512);

  // Border bands
  rc.strokeStyle = '#535e6e';
  rc.lineWidth = 16;
  rc.strokeRect(24, 24, 464, 464);
  rc.strokeStyle = '#736c62';
  rc.lineWidth = 4;
  rc.strokeRect(44, 44, 424, 424);

  // Subtle geometric diamond pattern
  rc.strokeStyle = 'rgba(160,172,186,0.22)';
  rc.lineWidth = 2;
  for (let y = 76; y <= 436; y += 60) {
    for (let x = 76; x <= 436; x += 60) {
      rc.beginPath();
      rc.moveTo(x, y - 22);
      rc.lineTo(x + 22, y);
      rc.lineTo(x, y + 22);
      rc.lineTo(x - 22, y);
      rc.closePath();
      rc.stroke();
    }
  }
  for (let i = 0; i < 6500; i++) {
    const x = rngRug() * 512;
    const y = rngRug() * 512;
    rc.fillStyle = rngRug() > 0.5 ? 'rgba(200,210,220,0.05)' : 'rgba(10,12,16,0.08)';
    rc.fillRect(x, y, 2, 1);
    rb.fillStyle = rngRug() > 0.5 ? 'rgba(210,210,210,0.22)' : 'rgba(50,50,50,0.22)';
    rb.fillRect(x, y, 2, 2);
  }
  const rugAlbedo = finalizeTexture(rCanvas, aniso, true, 1, 1);
  const rugBump = finalizeTexture(rBump, aniso, false, 1, 1);
  rugAlbedo.wrapS = rugAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(rugAlbedo, rugBump);

  // 6. Linen Bedding Fabric Weave
  const lCanvas = document.createElement('canvas');
  const lBump = document.createElement('canvas');
  lCanvas.width = lBump.width = 256;
  lCanvas.height = lBump.height = 256;
  const lc = lCanvas.getContext('2d')!;
  const lb = lBump.getContext('2d')!;
  lc.fillStyle = '#334254';
  lc.fillRect(0, 0, 256, 256);
  lb.fillStyle = '#808080';
  lb.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    lc.fillStyle = 'rgba(200,218,240,0.04)';
    lc.fillRect(i, 0, 1, 256);
    lc.fillStyle = 'rgba(10,16,26,0.06)';
    lc.fillRect(0, i, 256, 1);

    lb.fillStyle = 'rgba(180,180,180,0.22)';
    lb.fillRect(i, 0, 1, 256);
    lb.fillStyle = 'rgba(70,70,70,0.22)';
    lb.fillRect(0, i, 256, 1);
  }
  const linenAlbedo = finalizeTexture(lCanvas, aniso, true, 3, 3);
  const linenBump = finalizeTexture(lBump, aniso, false, 3, 3);
  textures.push(linenAlbedo, linenBump);

  // 7. Heavy Curtain Fabric
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = 256;
  const cc = cCanvas.getContext('2d')!;
  const grad = cc.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#2a3340');
  grad.addColorStop(1, '#1d242e');
  cc.fillStyle = grad;
  cc.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    cc.fillStyle = x % 6 === 0 ? 'rgba(200,220,245,0.035)' : 'rgba(5,8,14,0.05)';
    cc.fillRect(x, 0, 1, 256);
  }
  const curtainAlbedo = finalizeTexture(cCanvas, aniso, true, 2, 1);
  textures.push(curtainAlbedo);

  // 8. Frosted Window Edge Alpha Texture (clear center, icy rim)
  const frCanvas = document.createElement('canvas');
  frCanvas.width = frCanvas.height = 512;
  const frc = frCanvas.getContext('2d')!;
  const rngFrost = createRng(7723);
  const rGrad = frc.createRadialGradient(256, 256, 85, 256, 256, 330);
  rGrad.addColorStop(0, 'rgba(180,215,248,0.05)');
  rGrad.addColorStop(0.55, 'rgba(195,225,252,0.16)');
  rGrad.addColorStop(1, 'rgba(220,238,255,0.58)');
  frc.fillStyle = rGrad;
  frc.fillRect(0, 0, 512, 512);
  // Subtle frost crystals near corners
  for (let i = 0; i < 180; i++) {
    const corner = Math.floor(rngFrost() * 4);
    const cx = corner % 2 === 0 ? rngFrost() * 140 : 512 - rngFrost() * 140;
    const cy = corner < 2 ? rngFrost() * 140 : 512 - rngFrost() * 140;
    const len = 8 + rngFrost() * 34;
    const ang = rngFrost() * Math.PI * 2;
    frc.strokeStyle = `rgba(225,242,255,${0.08 + rngFrost() * 0.2})`;
    frc.lineWidth = 0.8 + rngFrost() * 1.4;
    frc.beginPath();
    frc.moveTo(cx, cy);
    frc.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
    frc.stroke();
  }
  const windowFrostAlpha = finalizeTexture(frCanvas, aniso, true, 1, 1);
  windowFrostAlpha.wrapS = windowFrostAlpha.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(windowFrostAlpha);

  // 9. Subtle Frost Message on Window ("03:17" condensation reveal in ending)
  const msgCanvas = document.createElement('canvas');
  msgCanvas.width = 512;
  msgCanvas.height = 512;
  const mc = msgCanvas.getContext('2d')!;
  mc.clearRect(0, 0, 512, 512);
  mc.strokeStyle = 'rgba(210, 232, 255, 0.42)';
  mc.fillStyle = 'rgba(210, 232, 255, 0.36)';
  mc.font = 'italic 54px Georgia, serif';
  mc.textAlign = 'center';
  mc.fillText('03:17', 256, 260);
  const frostCondensationTex = finalizeTexture(msgCanvas, aniso, true, 1, 1);
  frostCondensationTex.wrapS = frostCondensationTex.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(frostCondensationTex);

  // 10. Moody Framed Winter Oil Painting
  const artCanvas = document.createElement('canvas');
  artCanvas.width = 512;
  artCanvas.height = 360;
  const ac = artCanvas.getContext('2d')!;
  const skyGrad = ac.createLinearGradient(0, 0, 0, 240);
  skyGrad.addColorStop(0, '#0a1626');
  skyGrad.addColorStop(0.55, '#1d324d');
  skyGrad.addColorStop(1, '#3d5673');
  ac.fillStyle = skyGrad;
  ac.fillRect(0, 0, 512, 360);
  // Moon
  ac.fillStyle = 'rgba(225,236,248,0.8)';
  ac.beginPath();
  ac.arc(380, 92, 26, 0, Math.PI * 2);
  ac.fill();
  // Distant mountains
  ac.fillStyle = '#182638';
  ac.beginPath();
  ac.moveTo(0, 235);
  ac.lineTo(110, 140);
  ac.lineTo(220, 200);
  ac.lineTo(320, 128);
  ac.lineTo(445, 195);
  ac.lineTo(512, 165);
  ac.lineTo(512, 360);
  ac.lineTo(0, 360);
  ac.closePath();
  ac.fill();
  // Snowy ridge highlight
  ac.fillStyle = 'rgba(195,212,232,0.18)';
  ac.beginPath();
  ac.moveTo(110, 140);
  ac.lineTo(160, 178);
  ac.lineTo(95, 185);
  ac.closePath();
  ac.fill();
  // Snow ground
  ac.fillStyle = '#2c3d52';
  ac.fillRect(0, 240, 512, 120);
  // Dark treeline & lone tiny warm cabin window
  ac.fillStyle = '#09101a';
  for (let i = 0; i < 16; i++) {
    const tx = i * 36;
    const th = 45 + ((i * 23) % 42);
    ac.beginPath();
    ac.moveTo(tx, 255);
    ac.lineTo(tx + 12, 255 - th);
    ac.lineTo(tx + 24, 255);
    ac.closePath();
    ac.fill();
  }
  // Tiny cabin
  ac.fillStyle = '#141920';
  ac.fillRect(218, 236, 36, 22);
  ac.fillStyle = '#ffb862';
  ac.fillRect(232, 243, 7, 7);
  const paintingAlbedo = finalizeTexture(artCanvas, aniso, true, 1, 1);
  paintingAlbedo.wrapS = paintingAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(paintingAlbedo);

  // 11. Cassette Handwritten Label
  const casCanvas = document.createElement('canvas');
  casCanvas.width = 512;
  casCanvas.height = 256;
  const csc = casCanvas.getContext('2d')!;
  csc.fillStyle = '#cfc7b2';
  csc.fillRect(0, 0, 512, 256);
  // Top dark accent band
  csc.fillStyle = '#7e2420';
  csc.fillRect(0, 0, 512, 42);
  csc.fillStyle = '#e5dcc8';
  csc.font = 'bold 20px monospace';
  csc.fillText('SIDE A  ·  90 MIN', 22, 28);
  csc.fillText('03:17', 426, 28);
  // Lined paper rules
  csc.strokeStyle = 'rgba(60, 72, 92, 0.32)';
  csc.lineWidth = 2;
  csc.beginPath();
  csc.moveTo(22, 92);
  csc.lineTo(490, 92);
  csc.moveTo(22, 206);
  csc.lineTo(490, 206);
  csc.stroke();
  // Handwritten eerie title
  csc.fillStyle = '#181920';
  csc.font = 'italic bold 36px Georgia, serif';
  csc.textAlign = 'center';
  csc.fillText('THE LAST RECORDING', 256, 82);
  csc.font = 'italic 22px Georgia, serif';
  csc.fillStyle = '#401818';
  csc.fillText('do not stop before it ends', 256, 238);
  const cassetteLabelAlbedo = finalizeTexture(casCanvas, aniso, true, 1, 1);
  cassetteLabelAlbedo.wrapS = cassetteLabelAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(cassetteLabelAlbedo);

  // 12. Soft Snow Particle Sprite
  const sCanvas = document.createElement('canvas');
  sCanvas.width = sCanvas.height = 64;
  const sc = sCanvas.getContext('2d')!;
  const sg = sc.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, 'rgba(240,248,255,0.95)');
  sg.addColorStop(0.5, 'rgba(210,228,250,0.45)');
  sg.addColorStop(1, 'rgba(180,210,240,0)');
  sc.fillStyle = sg;
  sc.fillRect(0, 0, 64, 64);
  const snowSprite = finalizeTexture(sCanvas, 1, true, 1, 1);
  snowSprite.wrapS = snowSprite.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(snowSprite);

  // 13. Soft Contact Shadow Radial Decal
  const shCanvas = document.createElement('canvas');
  shCanvas.width = shCanvas.height = 128;
  const shc = shCanvas.getContext('2d')!;
  const shg = shc.createRadialGradient(64, 64, 8, 64, 64, 60);
  shg.addColorStop(0, 'rgba(0,0,0,0.68)');
  shg.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  shg.addColorStop(1, 'rgba(0,0,0,0)');
  shc.fillStyle = shg;
  shc.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shCanvas, 1, true, 1, 1);
  contactShadow.wrapS = contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(contactShadow);

  // 14. Water Glass Condensation Ring
  const crCanvas = document.createElement('canvas');
  crCanvas.width = crCanvas.height = 128;
  const crc = crCanvas.getContext('2d')!;
  crc.strokeStyle = 'rgba(180,208,236,0.34)';
  crc.lineWidth = 4;
  crc.beginPath();
  crc.arc(64, 64, 42, 0, Math.PI * 2);
  crc.stroke();
  crc.strokeStyle = 'rgba(20,30,40,0.25)';
  crc.lineWidth = 6;
  crc.beginPath();
  crc.arc(64, 64, 46, 0, Math.PI * 2);
  crc.stroke();
  const condensationRing = finalizeTexture(crCanvas, aniso, true, 1, 1);
  condensationRing.wrapS = condensationRing.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(condensationRing);

  // 15. Dynamic Alarm Clock LED Display
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256;
  clockCanvas.height = 128;
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  clockTex.anisotropy = aniso;
  textures.push(clockTex);

  const updateClock = (text: string, dim = false) => {
    const ctx = clockCanvas.getContext('2d')!;
    ctx.fillStyle = '#090606';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = dim ? 'rgba(220,78,52,0.52)' : '#ff5e3a';
    ctx.font = 'bold 74px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff3814';
    ctx.shadowBlur = dim ? 6 : 16;
    ctx.fillText(text, 128, 66);
    ctx.shadowBlur = 0;
    clockTex.needsUpdate = true;
  };
  updateClock('11:47');

  // 16. Dynamic Handwritten Journal Texture
  const journalCanvas = document.createElement('canvas');
  journalCanvas.width = 512;
  journalCanvas.height = 384;
  const journalTex = new THREE.CanvasTexture(journalCanvas);
  journalTex.colorSpace = THREE.SRGBColorSpace;
  journalTex.anisotropy = aniso;
  textures.push(journalTex);

  const updateJournal = (aftermath: boolean) => {
    const ctx = journalCanvas.getContext('2d')!;
    ctx.fillStyle = '#d8cfb8';
    ctx.fillRect(0, 0, 512, 384);
    // Center spine crease
    const spine = ctx.createLinearGradient(236, 0, 276, 0);
    spine.addColorStop(0, 'rgba(30,22,14,0)');
    spine.addColorStop(0.5, 'rgba(28,18,10,0.45)');
    spine.addColorStop(1, 'rgba(30,22,14,0)');
    ctx.fillStyle = spine;
    ctx.fillRect(236, 0, 40, 384);

    // Notebook lines
    ctx.strokeStyle = 'rgba(70,88,118,0.28)';
    ctx.lineWidth = 1;
    for (let y = 52; y < 355; y += 26) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(234, y);
      ctx.moveTo(278, y);
      ctx.lineTo(488, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#242228';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Dec 28 — Late', 32, 46);
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText('Storm rolled in early.', 32, 98);
    ctx.fillText('Checked the locks twice.', 32, 124);
    ctx.fillText('House feels quieter than', 32, 150);
    ctx.fillText('usual tonight.', 32, 176);

    if (aftermath) {
      ctx.fillStyle = '#5a1919';
      ctx.font = 'italic bold 18px Georgia, serif';
      ctx.fillText('03:17 AM — Mother', 284, 72);
      ctx.font = 'italic 15px Georgia, serif';
      ctx.fillText('Her winter song is playing', 284, 120);
      ctx.fillText('outside again. She went', 284, 146);
      ctx.fillText('looking for it in 1998.', 284, 172);
      ctx.fillText('Do not leave the light', 284, 212);
      ctx.fillText('until you know where it', 284, 238);
      ctx.fillText('is coming from.', 284, 264);
    } else {
      ctx.fillStyle = '#2b2830';
      ctx.font = 'italic 16px Georgia, serif';
      ctx.fillText('Need to sleep before', 290, 98);
      ctx.fillText('midnight. Water helps.', 290, 124);
    }

    journalTex.needsUpdate = true;
  };
  updateJournal(false);

  // 17. Faded Sepia Photograph of Mother & Child by Snowy Cabin
  const phCanvas = document.createElement('canvas');
  phCanvas.width = 256;
  phCanvas.height = 320;
  const phc = phCanvas.getContext('2d')!;
  const phSky = phc.createLinearGradient(0, 0, 0, 190);
  phSky.addColorStop(0, '#4f483e');
  phSky.addColorStop(1, '#a99e8b');
  phc.fillStyle = phSky;
  phc.fillRect(0, 0, 256, 320);
  // Snow ground
  phc.fillStyle = '#c5bcae';
  phc.fillRect(0, 190, 256, 130);
  // Pine silhouettes
  phc.fillStyle = '#312c26';
  for (let i = 0; i < 8; i++) {
    const px = i * 34 - 8;
    const ph = 70 + ((i * 19) % 45);
    phc.beginPath();
    phc.moveTo(px, 200);
    phc.lineTo(px + 18, 200 - ph);
    phc.lineTo(px + 36, 200);
    phc.closePath();
    phc.fill();
  }
  // Mother silhouette holding child's hand
  phc.fillStyle = '#1f1b17';
  // Mother coat & head
  phc.beginPath();
  phc.arc(110, 152, 13, 0, Math.PI * 2);
  phc.fill();
  phc.beginPath();
  phc.moveTo(96, 168);
  phc.lineTo(124, 168);
  phc.lineTo(132, 246);
  phc.lineTo(88, 246);
  phc.closePath();
  phc.fill();
  // Child silhouette
  phc.beginPath();
  phc.arc(148, 186, 9, 0, Math.PI * 2);
  phc.fill();
  phc.beginPath();
  phc.moveTo(139, 197);
  phc.lineTo(157, 197);
  phc.lineTo(161, 246);
  phc.lineTo(136, 246);
  phc.closePath();
  phc.fill();
  // Small white polaroid border & date stamp
  phc.strokeStyle = '#d7d0c2';
  phc.lineWidth = 14;
  phc.strokeRect(7, 7, 242, 306);
  phc.fillStyle = '#3b3228';
  phc.font = 'italic 14px Georgia, serif';
  phc.textAlign = 'center';
  phc.fillText('Winter, 1998', 128, 294);
  const motherPhotoAlbedo = finalizeTexture(phCanvas, aniso, true, 1, 1);
  motherPhotoAlbedo.wrapS = motherPhotoAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(motherPhotoAlbedo);

  // 18. 1980s Worn Textured ABS Plastic (albedo + bump + roughness) for Vintage Cassette Player
  const ppSize = 512;
  const ppColor = document.createElement('canvas');
  const ppBump = document.createElement('canvas');
  const ppRough = document.createElement('canvas');
  ppColor.width = ppBump.width = ppRough.width = ppSize;
  ppColor.height = ppBump.height = ppRough.height = ppSize;
  const ppc = ppColor.getContext('2d')!;
  const ppb = ppBump.getContext('2d')!;
  const ppr = ppRough.getContext('2d')!;
  const rngP = createRng(198407);

  // Warm weathered charcoal-taupe 1980s ABS polymer base
  ppc.fillStyle = '#2e3136';
  ppc.fillRect(0, 0, ppSize, ppSize);
  ppb.fillStyle = '#808080';
  ppb.fillRect(0, 0, ppSize, ppSize);
  ppr.fillStyle = '#b4b4b4'; // matte pebble (~0.70 roughness)
  ppr.fillRect(0, 0, ppSize, ppSize);

  // Fine injection-molded pebble grain
  for (let i = 0; i < 16000; i++) {
    const gx = rngP() * ppSize;
    const gy = rngP() * ppSize;
    const gs = 1 + rngP() * 2;
    const bright = rngP() > 0.5;
    ppc.fillStyle = bright ? 'rgba(92,98,108,0.14)' : 'rgba(18,20,24,0.18)';
    ppc.fillRect(gx, gy, gs, gs);
    ppb.fillStyle = bright ? 'rgba(175,175,175,0.28)' : 'rgba(85,85,85,0.28)';
    ppb.fillRect(gx, gy, gs, gs);
  }

  // Subtle worn edge sheen & handling smudges
  for (let i = 0; i < 24; i++) {
    const sx = rngP() * ppSize;
    const sy = rngP() * ppSize;
    const rad = 28 + rngP() * 64;
    const wearG = ppr.createRadialGradient(sx, sy, 4, sx, sy, rad);
    wearG.addColorStop(0, 'rgba(92,92,92,0.45)');
    wearG.addColorStop(1, 'rgba(180,180,180,0)');
    ppr.fillStyle = wearG;
    ppr.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);

    const toneG = ppc.createRadialGradient(sx, sy, 4, sx, sy, rad);
    toneG.addColorStop(0, 'rgba(88,82,74,0.12)');
    toneG.addColorStop(1, 'rgba(46,49,54,0)');
    ppc.fillStyle = toneG;
    ppc.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }

  // Fine hairline micro-scratches from years of bedside use
  for (let i = 0; i < 95; i++) {
    const x0 = rngP() * ppSize;
    const y0 = rngP() * ppSize;
    const len = 8 + rngP() * 44;
    const ang = rngP() * Math.PI * 2;
    ppc.strokeStyle = rngP() > 0.35 ? 'rgba(150,152,154,0.14)' : 'rgba(14,15,18,0.28)';
    ppc.lineWidth = 0.6 + rngP() * 0.9;
    ppc.beginPath();
    ppc.moveTo(x0, y0);
    ppc.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    ppc.stroke();

    ppb.strokeStyle = 'rgba(40,40,40,0.45)';
    ppb.lineWidth = 1;
    ppb.stroke();
  }

  // Subtle chamfer wear around outer perimeter
  ppc.strokeStyle = 'rgba(145,142,136,0.22)';
  ppc.lineWidth = 8;
  ppc.strokeRect(4, 4, ppSize - 8, ppSize - 8);
  ppr.strokeStyle = 'rgba(105,105,105,0.6)';
  ppr.lineWidth = 12;
  ppr.strokeRect(6, 6, ppSize - 12, ppSize - 12);

  const playerPlasticAlbedo = finalizeTexture(ppColor, aniso, true, 1, 1);
  const playerPlasticBump = finalizeTexture(ppBump, aniso, false, 1, 1);
  const playerPlasticRough = finalizeTexture(ppRough, aniso, false, 1, 1);
  playerPlasticAlbedo.wrapS = playerPlasticAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  playerPlasticBump.wrapS = playerPlasticBump.wrapT = THREE.ClampToEdgeWrapping;
  playerPlasticRough.wrapS = playerPlasticRough.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(playerPlasticAlbedo, playerPlasticBump, playerPlasticRough);

  // 19. Brushed Silver Anodized 1980s Faceplate Strip with Silk-Screened Legends
  const fpCanvas = document.createElement('canvas');
  fpCanvas.width = 512;
  fpCanvas.height = 128;
  const fpc = fpCanvas.getContext('2d')!;
  const fpGrad = fpc.createLinearGradient(0, 0, 0, 128);
  fpGrad.addColorStop(0, '#969ca3');
  fpGrad.addColorStop(0.5, '#7e848c');
  fpGrad.addColorStop(1, '#686e75');
  fpc.fillStyle = fpGrad;
  fpc.fillRect(0, 0, 512, 128);

  // Horizontal brushed aluminum grain lines
  for (let y = 0; y < 128; y += 2) {
    const a = 0.04 + rngP() * 0.07;
    fpc.fillStyle = rngP() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,24,28,${a})`;
    fpc.fillRect(0, y, 512, 1);
  }
  // Thin vintage crimson accent rule
  fpc.fillStyle = '#8b2d26';
  fpc.fillRect(14, 18, 484, 4);

  // Classic 1980s silk-screened model & function legends
  fpc.fillStyle = '#181b1f';
  fpc.font = 'bold 17px "Courier New", monospace';
  fpc.textAlign = 'left';
  fpc.fillText('TCM-84  CASSETTE-CORDER', 18, 46);
  fpc.font = 'bold 11px sans-serif';
  fpc.fillStyle = '#25292e';
  fpc.fillText('AUTO STOP   ·   ONE TOUCH RECORD   ·   DC 6V', 18, 66);

  // Button key legends along bottom edge aligned with transport keys
  fpc.font = 'bold 12px sans-serif';
  fpc.textAlign = 'center';
  fpc.fillStyle = '#8b2d26';
  fpc.fillText('▶ PLAY', 76, 108);
  fpc.fillStyle = '#17191c';
  fpc.fillText('■ STOP', 156, 108);
  fpc.fillText('▲ EJECT', 236, 108);
  fpc.fillText('◄◄ REW', 316, 108);
  fpc.fillText('FF ►►', 392, 108);
  fpc.fillStyle = '#2a2e33';
  fpc.fillText('COUNTER', 462, 46);

  const playerFaceplateAlbedo = finalizeTexture(fpCanvas, aniso, true, 1, 1);
  playerFaceplateAlbedo.wrapS = playerFaceplateAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  textures.push(playerFaceplateAlbedo);

  // 20. Dynamic 3-digit Analog Tape Counter Roller Window
  const playerCounterCanvas = document.createElement('canvas');
  playerCounterCanvas.width = 160;
  playerCounterCanvas.height = 64;
  const playerCounterTex = new THREE.CanvasTexture(playerCounterCanvas);
  playerCounterTex.colorSpace = THREE.SRGBColorSpace;
  playerCounterTex.anisotropy = aniso;
  textures.push(playerCounterTex);

  const updateTapeCounter = (seconds: number) => {
    const ctx = playerCounterCanvas.getContext('2d')!;
    ctx.fillStyle = '#0e1013';
    ctx.fillRect(0, 0, 160, 64);
    const val = Math.max(0, Math.floor(seconds * 1.35)) % 1000;
    const digits = String(val).padStart(3, '0');
    // Subtle recessed wheel divider lines
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 46, 52);
    ctx.strokeRect(57, 6, 46, 52);
    ctx.strokeRect(108, 6, 46, 52);

    ctx.fillStyle = '#d9d4c6';
    ctx.font = 'bold 34px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(digits[0], 29, 34);
    ctx.fillText(digits[1], 80, 34);
    ctx.fillText(digits[2], 131, 34);

    // Curved glass shadow top & bottom
    const sh = ctx.createLinearGradient(0, 0, 0, 64);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)');
    sh.addColorStop(0.25, 'rgba(0,0,0,0)');
    sh.addColorStop(0.75, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, 160, 64);
    playerCounterTex.needsUpdate = true;
  };
  updateTapeCounter(0);

  return {
    woodFloorAlbedo,
    woodFloorBump,
    woodFloorRough,
    walnutAlbedo,
    walnutBump,
    plasterAlbedo,
    plasterBump,
    wainscotAlbedo,
    rugAlbedo,
    rugBump,
    linenAlbedo,
    linenBump,
    curtainAlbedo,
    windowFrostAlpha,
    paintingAlbedo,
    motherPhotoAlbedo,
    cassetteLabelAlbedo,
    playerPlasticAlbedo,
    playerPlasticBump,
    playerPlasticRough,
    playerFaceplateAlbedo,
    playerCounterCanvas,
    playerCounterTex,
    snowSprite,
    contactShadow,
    condensationRing,
    clockCanvas,
    clockTex,
    journalCanvas,
    journalTex,
    frostCondensationTex,
    updateClock,
    updateJournal,
    updateTapeCounter,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
