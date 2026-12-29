import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BedroomSceneRig {
  roomBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  colliders: AABB[];
  interactables: THREE.Object3D[];
  // Key lights
  moonLight: THREE.DirectionalLight;
  lampLight: THREE.PointLight;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampShadeMat: THREE.MeshStandardMaterial;
  hemiLight: THREE.HemisphereLight;
  moonBeamMat: THREE.MeshBasicMaterial;
  // Animated/story objects
  waterGlassGroup: THREE.Group;
  waterLiquidMesh: THREE.Mesh;
  waterMeniscusMesh: THREE.Mesh;
  condensationMesh: THREE.Mesh;
  cassetteGroup: THREE.Group;
  cassetteHomeRotY: number;
  curtainLeft: THREE.Group;
  curtainRight: THREE.Group;
  wardrobeLeftDoor: THREE.Group;
  snowPoints: THREE.Points;
  dustPoints: THREE.Points;
  frostMessageMesh: THREE.Mesh;
  pineTreesMesh: THREE.InstancedMesh;
  waterGlassHomePos: THREE.Vector3;
  tableInspectTarget: THREE.Vector3;
  cassetteHomePos: THREE.Vector3;
  mirrorSurfaceMat: THREE.MeshPhysicalMaterial;
  bedroomDoorPivot: THREE.Group;
  parentsDoorGroup: THREE.Group;
  hallwayBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  doorwayRangeX: { minX: number; maxX: number };
  hallwayLights: THREE.PointLight[];
  parentsLightLeakMat: THREE.MeshBasicMaterial;
  updateAtmosphere: (
    time: number,
    dt: number,
    opts: {
      act: 1 | 2;
      lampIntensityTarget: number;
      moonIntensityTarget: number;
      windStrength: number;
      tapePlaying: boolean;
      tapeStage: number;
      waterRipple: number;
      wardrobeAjar: number;
      frostReveal: number;
      bedroomDoorOpen?: number;
      hallwayLit?: number;
    }
  ) => void;
  dispose: () => void;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildBedroomScene(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): BedroomSceneRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const interactables: THREE.Object3D[] = [];
  const markInteractable = (obj: THREE.Object3D, id: string) => {
    obj.userData.interactId = id;
    obj.traverse((child) => {
      child.userData.interactId = id;
    });
    interactables.push(obj);
  };

  // --- Scene atmosphere ---
  scene.background = new THREE.Color(0x050b14);
  scene.fog = new THREE.FogExp2(0x071220, 0.055);

  // --- Shared PBR materials ---
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.woodFloorAlbedo,
      bumpMap: textures.woodFloorBump,
      bumpScale: 0.015,
      roughnessMap: textures.woodFloorRough,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.plasterAlbedo,
      bumpMap: textures.plasterBump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const wainscotMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.wainscotAlbedo,
      roughness: 0.68,
      metalness: 0.02,
    })
  );

  const ceilingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x252d38,
      bumpMap: textures.plasterBump,
      bumpScale: 0.006,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const walnutMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.walnutAlbedo,
      bumpMap: textures.walnutBump,
      bumpScale: 0.01,
      roughness: 0.56,
      metalness: 0.05,
    })
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a2029,
      roughness: 0.62,
      metalness: 0.08,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa68952,
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const castIronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c2128,
      roughness: 0.52,
      metalness: 0.68,
    })
  );

  const linenMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.linenAlbedo,
      bumpMap: textures.linenBump,
      bumpScale: 0.016,
      color: 0x263547,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const sheetMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.linenAlbedo,
      bumpMap: textures.linenBump,
      bumpScale: 0.01,
      color: 0x7b8896,
      roughness: 0.95,
      metalness: 0.0,
    })
  );

  const curtainMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.curtainAlbedo,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  // Room dimensions
  const W = 5.3; // X: -2.65 .. +2.65
  const D = 5.9; // Z: -2.95 .. +2.95
  const H = 2.85;
  const halfW = W / 2;
  const halfD = D / 2;

  const addShadowMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = true,
    receive = true
  ) => {
    track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast && !isSoftwareGl;
    m.receiveShadow = receive;
    return m;
  };

  // --- Floor & Ceiling ---
  const floor = addShadowMesh(new THREE.PlaneGeometry(W, D), floorMat, false, true);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const ceiling = addShadowMesh(new THREE.PlaneGeometry(W, D), ceilingMat, false, true);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);

  // --- Solid Walls (Left, Right, South) ---
  const leftWall = addShadowMesh(new THREE.PlaneGeometry(D, H), wallMat, false, true);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-halfW, H / 2, 0);
  scene.add(leftWall);

  const rightWall = addShadowMesh(new THREE.PlaneGeometry(D, H), wallMat, false, true);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(halfW, H / 2, 0);
  scene.add(rightWall);

  // --- South Wall with Real Doorway Opening (X: -0.81 .. +0.11, Y: 0 .. 2.16) ---
  const doorCenterX = -0.35;
  const doorW = 0.92;
  const doorH = 2.16;
  const doorMinX = doorCenterX - doorW / 2; // -0.81
  const doorMaxX = doorCenterX + doorW / 2; // +0.11
  const southWallThick = 0.16;

  const makeSouthBlock = (x0: number, x1: number, y0: number, y1: number) => {
    const bw = x1 - x0;
    const bh = y1 - y0;
    const m = addShadowMesh(new THREE.BoxGeometry(bw, bh, southWallThick), wallMat, true, true);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, halfD + southWallThick / 2);
    scene.add(m);
  };
  makeSouthBlock(-halfW, doorMinX, 0, H);
  makeSouthBlock(doorMaxX, halfW, 0, H);
  makeSouthBlock(doorMinX, doorMaxX, doorH, H);

  // --- North Wall with REAL Window Opening ---
  // Window opening: X from -0.80 to +1.30 (width 2.10, center 0.25), Y from 0.78 to 2.42 (height 1.64)
  const winMinX = -0.8;
  const winMaxX = 1.3;
  const winMinY = 0.78;
  const winMaxY = 2.42;
  const winW = winMaxX - winMinX;
  const winH = winMaxY - winMinY;
  const winCX = (winMinX + winMaxX) / 2;
  const winCY = (winMinY + winMaxY) / 2;
  const wallThick = 0.22;

  const makeNorthBlock = (x0: number, x1: number, y0: number, y1: number) => {
    const bw = x1 - x0;
    const bh = y1 - y0;
    const m = addShadowMesh(new THREE.BoxGeometry(bw, bh, wallThick), wallMat, true, true);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -halfD - wallThick / 2);
    scene.add(m);
  };
  makeNorthBlock(-halfW, winMinX, 0, H);
  makeNorthBlock(winMaxX, halfW, 0, H);
  makeNorthBlock(winMinX, winMaxX, 0, winMinY);
  makeNorthBlock(winMinX, winMaxX, winMaxY, H);

  // --- Wainscoting & Baseboards ---
  const wainH = 0.92;
  const addTrimStrip = (len: number, h: number, d: number, x: number, y: number, z: number, ry = 0, mat: THREE.Material = wainscotMat) => {
    const m = addShadowMesh(new THREE.BoxGeometry(len, h, d), mat, false, true);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };
  // Wainscoting panels (split cleanly around the south doorway opening)
  addTrimStrip(D - 0.02, wainH, 0.025, -halfW + 0.012, wainH / 2, 0, Math.PI / 2);
  addTrimStrip(D - 0.02, wainH, 0.025, halfW - 0.012, wainH / 2, 0, -Math.PI / 2);
  addTrimStrip(doorMinX - (-halfW) - 0.04, wainH, 0.025, (-halfW + doorMinX - 0.02) / 2, wainH / 2, halfD - 0.012, 0);
  addTrimStrip(halfW - doorMaxX - 0.04, wainH, 0.025, (doorMaxX + 0.02 + halfW) / 2, wainH / 2, halfD - 0.012, 0);
  // Chair rail
  addTrimStrip(D, 0.045, 0.045, -halfW + 0.022, wainH, 0, Math.PI / 2, darkTrimMat);
  addTrimStrip(D, 0.045, 0.045, halfW - 0.022, wainH, 0, -Math.PI / 2, darkTrimMat);
  addTrimStrip(doorMinX - (-halfW) - 0.02, 0.045, 0.045, (-halfW + doorMinX - 0.02) / 2, wainH, halfD - 0.022, 0, darkTrimMat);
  addTrimStrip(halfW - doorMaxX - 0.02, 0.045, 0.045, (doorMaxX + 0.02 + halfW) / 2, wainH, halfD - 0.022, 0, darkTrimMat);
  // Baseboards
  addTrimStrip(D, 0.12, 0.04, -halfW + 0.02, 0.06, 0, Math.PI / 2, darkTrimMat);
  addTrimStrip(D, 0.12, 0.04, halfW - 0.02, 0.06, 0, -Math.PI / 2, darkTrimMat);
  addTrimStrip(doorMinX - (-halfW) - 0.02, 0.12, 0.04, (-halfW + doorMinX - 0.02) / 2, 0.06, halfD - 0.02, 0, darkTrimMat);
  addTrimStrip(halfW - doorMaxX - 0.02, 0.12, 0.04, (doorMaxX + 0.02 + halfW) / 2, 0.06, halfD - 0.02, 0, darkTrimMat);
  addTrimStrip(W, 0.12, 0.04, 0, 0.06, -halfD + 0.02, 0, darkTrimMat);
  // Crown molding
  addTrimStrip(D, 0.09, 0.07, -halfW + 0.035, H - 0.045, 0, Math.PI / 2, darkTrimMat);
  addTrimStrip(D, 0.09, 0.07, halfW - 0.035, H - 0.045, 0, -Math.PI / 2, darkTrimMat);
  addTrimStrip(W, 0.09, 0.07, 0, H - 0.045, halfD - 0.035, 0, darkTrimMat);
  addTrimStrip(W, 0.09, 0.07, 0, H - 0.045, -halfD + 0.035, 0, darkTrimMat);

  // --- Woven Wool Rug (Y = 0.012 to avoid Z-fighting) ---
  const rugMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.rugAlbedo,
      bumpMap: textures.rugBump,
      bumpScale: 0.018,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const rug = addShadowMesh(new THREE.BoxGeometry(2.65, 0.014, 2.2), rugMat, false, true);
  rug.position.set(-0.35, 0.007, -0.35);
  scene.add(rug);

  // --- Multi-Pane Frosted Winter Window ---
  const windowGroup = new THREE.Group();
  windowGroup.position.set(winCX, winCY, -halfD - wallThick * 0.48);

  // Outer frame casing
  const frameThick = 0.09;
  const frameDepth = 0.28;
  const topF = addShadowMesh(new THREE.BoxGeometry(winW + frameThick * 2, frameThick, frameDepth), darkTrimMat);
  topF.position.set(0, winH / 2 + frameThick / 2, 0.02);
  windowGroup.add(topF);
  const sill = addShadowMesh(new THREE.BoxGeometry(winW + 0.24, 0.055, frameDepth + 0.14), walnutMat);
  sill.position.set(0, -winH / 2 - 0.025, 0.06);
  windowGroup.add(sill);
  const leftF = addShadowMesh(new THREE.BoxGeometry(frameThick, winH + frameThick, frameDepth), darkTrimMat);
  leftF.position.set(-winW / 2 - frameThick / 2, 0, 0.02);
  windowGroup.add(leftF);
  const rightF = addShadowMesh(new THREE.BoxGeometry(frameThick, winH + frameThick, frameDepth), darkTrimMat);
  rightF.position.set(winW / 2 + frameThick / 2, 0, 0.02);
  windowGroup.add(rightF);

  // Mullions (crossbars casting realistic moonlit window shadow!)
  const vMul1 = addShadowMesh(new THREE.BoxGeometry(0.05, winH, 0.06), darkTrimMat);
  windowGroup.add(vMul1);
  const hMul1 = addShadowMesh(new THREE.BoxGeometry(winW, 0.055, 0.065), darkTrimMat);
  hMul1.position.y = 0.08;
  windowGroup.add(hMul1);
  const vMulL = addShadowMesh(new THREE.BoxGeometry(0.026, winH, 0.035), darkTrimMat);
  vMulL.position.x = -winW * 0.25;
  windowGroup.add(vMulL);
  const vMulR = addShadowMesh(new THREE.BoxGeometry(0.026, winH, 0.035), darkTrimMat);
  vMulR.position.x = winW * 0.25;
  windowGroup.add(vMulR);

  // Brass window sash lock
  const sashLock = addShadowMesh(new THREE.BoxGeometry(0.09, 0.025, 0.035), brassMat, false, false);
  sashLock.position.set(0, 0.115, 0.045);
  windowGroup.add(sashLock);

  // Subtle frosted glass pane
  const paneMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xaed0f0,
      map: textures.windowFrostAlpha,
      transparent: true,
      opacity: 0.42,
      roughness: 0.22,
      metalness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const pane = new THREE.Mesh(track(new THREE.PlaneGeometry(winW, winH)), paneMat);
  pane.position.z = -0.02;
  pane.renderOrder = 3;
  windowGroup.add(pane);

  // Ending condensation message ("03:17" etched into frost on right pane)
  const frostMsgMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.frostCondensationTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const frostMessageMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.75, 0.75)), frostMsgMat);
  frostMessageMesh.position.set(0.32, -0.15, 0.005);
  frostMessageMesh.renderOrder = 4;
  windowGroup.add(frostMessageMesh);

  markInteractable(windowGroup, 'window');
  scene.add(windowGroup);

  // --- Curtain Rod & Swaying Pleated Curtains ---
  const rodY = winMaxY + 0.18;
  const rod = addShadowMesh(new THREE.CylinderGeometry(0.018, 0.018, winW + 0.85, 16), castIronMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(winCX, rodY, -halfD + 0.12);
  scene.add(rod);
  for (const sx of [-1, 1]) {
    const finial = addShadowMesh(new THREE.SphereGeometry(0.036, 12, 12), brassMat);
    finial.position.set(winCX + sx * ((winW + 0.85) / 2), rodY, -halfD + 0.12);
    scene.add(finial);
  }

  const buildPleatedCurtain = (width: number, height: number): THREE.Group => {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(width, height, 24, 14);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const drop = (height / 2 - y) / height; // 0 top -> 1 bottom
      const pleat = Math.sin((x / width) * Math.PI * 7) * (0.045 + drop * 0.025);
      pos.setZ(i, pleat);
    }
    geo.computeVertexNormals();
    geo.translate(0, -height / 2, 0); // pivot at rod top!
    track(geo);
    const mesh = new THREE.Mesh(geo, curtainMat);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    g.add(mesh);
    return g;
  };

  const curtainLeft = buildPleatedCurtain(0.76, rodY - 0.04);
  curtainLeft.position.set(winMinX - 0.06, rodY, -halfD + 0.13);
  markInteractable(curtainLeft, 'curtains');
  scene.add(curtainLeft);

  const curtainRight = buildPleatedCurtain(0.76, rodY - 0.04);
  curtainRight.position.set(winMaxX + 0.06, rodY, -halfD + 0.13);
  markInteractable(curtainRight, 'curtains');
  scene.add(curtainRight);

  // --- Cast-Iron Vintage Radiator beneath the window ---
  const radiator = new THREE.Group();
  radiator.position.set(winCX, 0, -halfD + 0.12);
  const finCount = 12;
  for (let i = 0; i < finCount; i++) {
    const fx = -0.66 + (i / (finCount - 1)) * 1.32;
    const fin = addShadowMesh(new THREE.BoxGeometry(0.055, 0.56, 0.14), castIronMat);
    fin.position.set(fx, 0.36, 0);
    radiator.add(fin);
    if (i === 0 || i === finCount - 1) {
      const leg = addShadowMesh(new THREE.BoxGeometry(0.045, 0.12, 0.12), castIronMat);
      leg.position.set(fx, 0.06, 0);
      radiator.add(leg);
    }
  }
  const radPipeTop = addShadowMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.42, 12), castIronMat);
  radPipeTop.rotation.z = Math.PI / 2;
  radPipeTop.position.set(0, 0.58, 0);
  radiator.add(radPipeTop);
  const radValve = addShadowMesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), brassMat);
  radValve.position.set(-0.74, 0.58, 0.03);
  radiator.add(radValve);
  markInteractable(radiator, 'radiator');
  scene.add(radiator);

  // --- Bed (realistic proportions, headboard against left wall X = -2.62, centered Z = -0.32) ---
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-1.66, 0, -0.32);

  const bedLen = 1.92; // along X
  const bedWid = 1.48; // along Z
  // Soft floor contact shadow beneath bed frame
  const bedFloorShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(bedLen + 0.35, bedWid + 0.38)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    )
  );
  bedFloorShadow.rotation.x = -Math.PI / 2;
  bedFloorShadow.position.y = 0.016;
  bedGroup.add(bedFloorShadow);

  // Tapered walnut legs
  for (const lx of [-bedLen / 2 + 0.07, bedLen / 2 - 0.07]) {
    for (const lz of [-bedWid / 2 + 0.07, bedWid / 2 - 0.07]) {
      const leg = addShadowMesh(new THREE.CylinderGeometry(0.032, 0.02, 0.21, 12), walnutMat);
      leg.position.set(lx, 0.105, lz);
      bedGroup.add(leg);
    }
  }
  // Recessed dark walnut frame apron
  const bedBase = addShadowMesh(new THREE.BoxGeometry(bedLen, 0.15, bedWid), walnutMat);
  bedBase.position.y = 0.27;
  bedGroup.add(bedBase);

  // Slatted walnut headboard with vertical spindles & thick side posts
  const hbZOffsets = [-bedWid / 2 - 0.02, bedWid / 2 + 0.02];
  for (const pz of hbZOffsets) {
    const post = addShadowMesh(new THREE.BoxGeometry(0.07, 1.18, 0.07), walnutMat);
    post.position.set(-bedLen / 2 + 0.01, 0.59, pz);
    bedGroup.add(post);
  }
  const hbTopRail = addShadowMesh(new THREE.BoxGeometry(0.09, 0.065, bedWid + 0.14), walnutMat);
  hbTopRail.position.set(-bedLen / 2 + 0.01, 1.16, 0);
  bedGroup.add(hbTopRail);
  const hbBottomRail = addShadowMesh(new THREE.BoxGeometry(0.07, 0.08, bedWid + 0.06), walnutMat);
  hbBottomRail.position.set(-bedLen / 2 + 0.01, 0.42, 0);
  bedGroup.add(hbBottomRail);
  for (let s = 0; s < 9; s++) {
    const sz = -bedWid * 0.42 + (s / 8) * (bedWid * 0.84);
    const slat = addShadowMesh(new THREE.BoxGeometry(0.036, 0.72, 0.085), walnutMat);
    slat.position.set(-bedLen / 2 + 0.01, 0.79, sz);
    bedGroup.add(slat);
  }

  // Footboard rails
  for (const pz of hbZOffsets) {
    const post = addShadowMesh(new THREE.BoxGeometry(0.06, 0.48, 0.06), walnutMat);
    post.position.set(bedLen / 2 - 0.01, 0.24, pz);
    bedGroup.add(post);
  }
  const fbPanel = addShadowMesh(new THREE.BoxGeometry(0.055, 0.34, bedWid + 0.06), walnutMat);
  fbPanel.position.set(bedLen / 2 - 0.01, 0.34, 0);
  bedGroup.add(fbPanel);

  // Soft muted mattress (no harsh chalky white slab)
  const mattressGeo = new THREE.BoxGeometry(bedLen - 0.08, 0.19, bedWid - 0.08, 12, 2, 12);
  const mPos = mattressGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mPos.count; i++) {
    const mx = mPos.getX(i);
    const my = mPos.getY(i);
    const mz = mPos.getZ(i);
    if (my > 0) {
      const edgeX = Math.max(0, Math.abs(mx) - (bedLen * 0.5 - 0.14)) / 0.1;
      const edgeZ = Math.max(0, Math.abs(mz) - (bedWid * 0.5 - 0.14)) / 0.1;
      const round = (edgeX * edgeX + edgeZ * edgeZ) * 0.016;
      mPos.setY(i, my - Math.min(0.038, round));
    }
  }
  mattressGeo.computeVertexNormals();
  const mattress = addShadowMesh(mattressGeo, sheetMat);
  mattress.position.set(0.0, 0.42, 0);
  bedGroup.add(mattress);

  // Realistic draped quilted duvet hugging the mattress edges
  const duvetW = bedLen * 0.72;
  const duvetD = bedWid + 0.12;
  const duvetGeo = new THREE.BoxGeometry(duvetW, 0.11, duvetD, 24, 3, 24);
  const dPos = duvetGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < dPos.count; i++) {
    const dx = dPos.getX(i);
    const dy = dPos.getY(i);
    const dz = dPos.getZ(i);
    const edgeZ = Math.max(0, Math.abs(dz) - (bedWid * 0.5 - 0.08)) / 0.14;
    const edgeX = Math.max(0, dx - (duvetW * 0.5 - 0.1)) / 0.1;
    // Soft drape sloping down sides & foot
    const drape = -Math.pow(edgeZ, 1.8) * 0.15 - Math.pow(edgeX, 1.8) * 0.09;
    const quiltFold =
      dy > 0
        ? Math.sin(dx * 5.8 + dz * 1.9) * 0.018 + Math.cos(dz * 5.2 - dx * 1.3) * 0.014
        : 0;
    // Slight organic pillow-puff arch across the bed center
    const crown = dy > 0 ? Math.cos((dz / (duvetD * 0.5)) * 1.2) * 0.025 : 0;
    dPos.setY(i, dy + drape + quiltFold + crown);
  }
  duvetGeo.computeVertexNormals();
  const duvet = addShadowMesh(duvetGeo, linenMat);
  duvet.position.set(0.22, 0.535, 0);
  bedGroup.add(duvet);

  // Folded top sheet cuff turned cleanly over the duvet edge
  const cuffGeo = new THREE.BoxGeometry(0.18, 0.095, bedWid + 0.08, 8, 2, 18);
  const cPos = cuffGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const cz = cPos.getZ(i);
    const edgeZ = Math.max(0, Math.abs(cz) - (bedWid * 0.5 - 0.07)) / 0.12;
    cPos.setY(i, cPos.getY(i) - Math.pow(edgeZ, 1.7) * 0.11 + Math.sin(cz * 5.0) * 0.008);
  }
  cuffGeo.computeVertexNormals();
  const sheetCuff = addShadowMesh(cuffGeo, sheetMat);
  sheetCuff.position.set(-0.43, 0.54, 0);
  bedGroup.add(sheetCuff);

  // Draped dark wool knit throw blanket hugging the foot of the duvet
  const throwMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1f27,
      roughness: 0.98,
      metalness: 0.0,
    })
  );
  const throwGeo = new THREE.BoxGeometry(0.42, 0.06, bedWid + 0.16, 12, 2, 22);
  const tPos = throwGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const tx = tPos.getX(i);
    const ty = tPos.getY(i);
    const tz = tPos.getZ(i);
    const edgeZ = Math.max(0, Math.abs(tz) - (bedWid * 0.5 - 0.06)) / 0.14;
    const drape = -Math.pow(edgeZ, 1.75) * 0.19;
    const wrinkle = ty > 0 ? Math.sin(tz * 6.8 + tx * 4.0) * 0.01 : 0;
    tPos.setY(i, ty + drape + wrinkle);
  }
  throwGeo.computeVertexNormals();
  const throwBlanket = addShadowMesh(throwGeo, throwMat);
  throwBlanket.position.set(0.66, 0.57, 0);
  bedGroup.add(throwBlanket);

  // Two realistic plump indented pillows angled softly against the headboard
  const pillowMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.linenAlbedo,
      bumpMap: textures.linenBump,
      bumpScale: 0.01,
      color: 0x8995a4,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  for (const [idx, pz] of ([-0.36, 0.36] as const).entries()) {
    const pGeo = new THREE.BoxGeometry(0.36, 0.13, 0.54, 14, 6, 16);
    const pPos = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      const pzLocal = pPos.getZ(i);
      const nx = px / 0.18;
      const nz = pzLocal / 0.27;
      const edgePinch = Math.max(0.18, 1 - 0.55 * (nx * nx * nx * nx + nz * nz * nz * nz));
      const headDent = py > 0 ? -0.022 * Math.exp(-(nx * nx + nz * nz) * 2.5) : 0;
      pPos.setY(i, py * edgePinch + headDent);
    }
    pGeo.computeVertexNormals();
    const pillow = addShadowMesh(pGeo, pillowMat);
    pillow.position.set(-0.68, 0.58, pz);
    pillow.rotation.z = -0.34;
    pillow.rotation.y = idx === 0 ? 0.06 : -0.08;
    bedGroup.add(pillow);
  }
  markInteractable(bedGroup, 'bed');
  scene.add(bedGroup);

  // --- Bedside Table (X = -2.26, Z = -1.64, top at Y = 0.62) ---
  const tableTopY = 0.62;
  const nightstand = new THREE.Group();
  nightstand.position.set(-2.26, 0, -1.64);
  const nsW = 0.62; // X
  const nsD = 0.66; // Z
  // 4 legs
  for (const lx of [-0.25, 0.25]) {
    for (const lz of [-0.27, 0.27]) {
      const leg = addShadowMesh(new THREE.BoxGeometry(0.042, 0.58, 0.042), walnutMat);
      leg.position.set(lx, 0.29, lz);
      nightstand.add(leg);
    }
  }
  // Cabinet body
  const nsBody = addShadowMesh(new THREE.BoxGeometry(nsW - 0.04, 0.24, nsD - 0.04), walnutMat);
  nsBody.position.y = 0.48;
  nightstand.add(nsBody);
  // Lower shelf
  const nsShelf = addShadowMesh(new THREE.BoxGeometry(nsW - 0.08, 0.028, nsD - 0.08), walnutMat);
  nsShelf.position.y = 0.16;
  nightstand.add(nsShelf);
  // Drawer front + brass pull knob
  const drawer = addShadowMesh(new THREE.BoxGeometry(0.022, 0.16, nsD - 0.16), walnutMat);
  drawer.position.set((nsW - 0.04) / 2 + 0.008, 0.48, 0);
  nightstand.add(drawer);
  const knob = addShadowMesh(new THREE.SphereGeometry(0.018, 12, 12), brassMat);
  knob.position.set((nsW - 0.04) / 2 + 0.032, 0.48, 0);
  nightstand.add(knob);
  // Overhanging tabletop
  const nsTop = addShadowMesh(new THREE.BoxGeometry(nsW, 0.04, nsD), walnutMat);
  nsTop.position.y = tableTopY - 0.02;
  nightstand.add(nsTop);
  // Invisible tabletop inspect hit pad (front half of table, bare in Act I!)
  const tableInspectPad = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 0.06, 0.34)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  tableInspectPad.position.set(0.09, tableTopY + 0.02, 0.12);
  markInteractable(tableInspectPad, 'table_surface');
  nightstand.add(tableInspectPad);
  scene.add(nightstand);

  // --- Bedside Lamp (back-left corner of nightstand) ---
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.41, tableTopY, -1.82);
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.078, 0),
    new THREE.Vector2(0.082, 0.02),
    new THREE.Vector2(0.052, 0.06),
    new THREE.Vector2(0.072, 0.14),
    new THREE.Vector2(0.044, 0.22),
    new THREE.Vector2(0.022, 0.25),
    new THREE.Vector2(0, 0.25),
  ];
  const ceramicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4048,
      roughness: 0.32,
      metalness: 0.12,
    })
  );
  const lampBase = addShadowMesh(new THREE.LatheGeometry(baseProfile, 24), ceramicMat);
  lampGroup.add(lampBase);
  const lampStem = addShadowMesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 12), brassMat);
  lampStem.position.y = 0.33;
  lampGroup.add(lampStem);

  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffe4b8,
      emissive: new THREE.Color(0xff9f45),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );
  const lampBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 12, 12)), lampBulbMat);
  lampBulb.position.y = 0.36;
  lampGroup.add(lampBulb);

  const lampShadeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbb79a,
      emissive: new THREE.Color(0xffa44a),
      emissiveIntensity: 0.72,
      roughness: 0.88,
      side: THREE.DoubleSide,
    })
  );
  const lampShade = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.095, 0.165, 0.21, 24, 1, true)),
    lampShadeMat
  );
  lampShade.position.y = 0.39;
  lampGroup.add(lampShade);
  markInteractable(lampGroup, 'lamp');
  scene.add(lampGroup);

  // --- Vintage Digital Alarm Clock (back-right corner of nightstand) ---
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-2.08, tableTopY, -1.82);
  clockGroup.rotation.y = 0.58; // angled toward player & bed
  const clockBody = addShadowMesh(new THREE.BoxGeometry(0.16, 0.088, 0.09), walnutMat);
  clockBody.position.y = 0.044;
  clockGroup.add(clockBody);
  const clockBezel = addShadowMesh(new THREE.BoxGeometry(0.145, 0.072, 0.012), castIronMat);
  clockBezel.position.set(0, 0.045, 0.043);
  clockGroup.add(clockBezel);
  const clockScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.clockTex,
    })
  );
  const clockScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.128, 0.056)), clockScreenMat);
  clockScreen.position.set(0, 0.045, 0.051);
  clockGroup.add(clockScreen);
  const snoozeBtn = addShadowMesh(new THREE.BoxGeometry(0.07, 0.01, 0.025), brassMat);
  snoozeBtn.position.set(0, 0.092, 0);
  clockGroup.add(snoozeBtn);
  markInteractable(clockGroup, 'clock');
  scene.add(clockGroup);

  // --- HERO INTERACTIVE: Clearly Visible Glass of Water on Coaster (front-left of nightstand) ---
  const waterGlassHomePos = new THREE.Vector3(-2.32, tableTopY, -1.48);
  const coaster = addShadowMesh(
    new THREE.CylinderGeometry(0.058, 0.06, 0.008, 24),
    track(new THREE.MeshStandardMaterial({ color: 0x453224, roughness: 0.92, metalness: 0.04 })),
    false,
    true
  );
  coaster.position.set(waterGlassHomePos.x, tableTopY + 0.004, waterGlassHomePos.z);
  scene.add(coaster);

  const condensationMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.condensationRing,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const condensationMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.135, 0.135)),
    condensationMat
  );
  condensationMesh.rotation.x = -Math.PI / 2;
  condensationMesh.position.set(waterGlassHomePos.x, tableTopY + 0.009, waterGlassHomePos.z);
  scene.add(condensationMesh);

  const waterGlassGroup = new THREE.Group();
  waterGlassGroup.position.copy(waterGlassHomePos);

  const glassProfile = [
    new THREE.Vector2(0, 0.008),
    new THREE.Vector2(0.039, 0.008),
    new THREE.Vector2(0.042, 0.02),
    new THREE.Vector2(0.047, 0.146),
    new THREE.Vector2(0.0435, 0.146),
    new THREE.Vector2(0.0375, 0.026),
    new THREE.Vector2(0, 0.026),
  ];
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.05,
      metalness: 0.08,
      ior: 1.52,
      thickness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.86,
      transparent: true,
      opacity: isSoftwareGl ? 0.44 : 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    })
  );
  const glassShell = new THREE.Mesh(track(new THREE.LatheGeometry(glassProfile, 28)), glassMat);
  glassShell.renderOrder = 2;
  waterGlassGroup.add(glassShell);

  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9ad0f5,
      roughness: 0.06,
      metalness: 0.06,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  const waterLiquidGeo = track(new THREE.CylinderGeometry(0.0405, 0.036, 0.088, 24));
  const waterLiquidMesh = new THREE.Mesh(waterLiquidGeo, waterMat);
  waterLiquidMesh.position.y = 0.07;
  waterLiquidMesh.renderOrder = 1;
  waterGlassGroup.add(waterLiquidMesh);

  const meniscusGeo = track(new THREE.CircleGeometry(0.041, 24));
  const waterMeniscusMesh = new THREE.Mesh(
    meniscusGeo,
    track(
      new THREE.MeshStandardMaterial({
        color: 0xd4ecff,
        emissive: new THREE.Color(0x305c85),
        emissiveIntensity: 0.35,
        roughness: 0.04,
        metalness: 0.18,
        transparent: true,
        opacity: 0.88,
      })
    )
  );
  waterMeniscusMesh.rotation.x = -Math.PI / 2;
  waterMeniscusMesh.position.y = 0.114;
  waterGlassGroup.add(waterMeniscusMesh);

  // Subtle bright lip rim ring so the crystal tumbler reads sharply in warm & cold light
  const rimRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0452, 0.0022, 8, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xe6f4ff,
        transparent: true,
        opacity: 0.78,
      })
    )
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.146;
  waterGlassGroup.add(rimRing);

  // Generous invisible raycast collider for easy interaction
  const glassHit = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.078, 0.078, 0.19, 10)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  glassHit.position.y = 0.09;
  waterGlassGroup.add(glassHit);

  markInteractable(waterGlassGroup, 'water_glass');
  scene.add(waterGlassGroup);

  // --- Helper: Build Detailed Multi-Part Analog Cassette ---
  const buildSpoolHub = (): THREE.Group => {
    const g = new THREE.Group();
    const hubMat = track(new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.48 }));
    const reel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.013, 12)), hubMat);
    g.add(reel);
    // Magnetic tape coil around spool
    const coil = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.019, 0.01, 16)),
      track(new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.4, metalness: 0.25 }))
    );
    g.add(coil);
    // Toothed markers so spinning is unmistakable
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tooth = new THREE.Mesh(track(new THREE.BoxGeometry(0.003, 0.014, 0.005)), castIronMat);
      tooth.position.set(Math.cos(a) * 0.008, 0, Math.sin(a) * 0.008);
      tooth.rotation.y = -a;
      g.add(tooth);
    }
    return g;
  };

  const buildCassetteTape = (includeHit = true): {
    group: THREE.Group;
    spoolL: THREE.Group;
    spoolR: THREE.Group;
  } => {
    const g = new THREE.Group();
    const shellMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x16181e,
        roughness: 0.42,
        metalness: 0.14,
      })
    );
    // Primary housing (scaled slightly up ~1.4x real life for crisp first-person readability)
    const body = addShadowMesh(new THREE.BoxGeometry(0.165, 0.019, 0.105), shellMat, true, true);
    body.position.y = 0.0095;
    g.add(body);

    // Tapered bottom magnetic tape head lip
    const lip = addShadowMesh(new THREE.BoxGeometry(0.118, 0.022, 0.022), shellMat, false, true);
    lip.position.set(0, 0.011, 0.044);
    g.add(lip);

    // Handwritten cream label
    const labelMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.cassetteLabelAlbedo,
        roughness: 0.72,
        metalness: 0.0,
      })
    );
    const label = new THREE.Mesh(track(new THREE.PlaneGeometry(0.142, 0.068)), labelMat);
    label.rotation.x = -Math.PI / 2;
    label.position.set(0, 0.0196, -0.006);
    g.add(label);

    // Recessed window backing
    const winBg = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.088, 0.032)),
      track(new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.35 }))
    );
    winBg.rotation.x = -Math.PI / 2;
    winBg.position.set(0, 0.0201, -0.002);
    g.add(winBg);

    const spoolL = buildSpoolHub();
    spoolL.position.set(-0.032, 0.016, -0.002);
    g.add(spoolL);
    const spoolR = buildSpoolHub();
    spoolR.position.set(0.032, 0.016, -0.002);
    g.add(spoolR);

    // Corner screws
    for (const sx of [-0.072, 0.072]) {
      for (const sz of [-0.044, 0.044]) {
        const sc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.003, 0.003, 0.021, 8)), brassMat);
        sc.position.set(sx, 0.0095, sz);
        g.add(sc);
      }
    }

    // Invisible easy-pick hit box when standalone
    if (includeHit) {
      const hit = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.24, 0.12, 0.18)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hit.position.y = 0.05;
      g.add(hit);
    }

    return { group: g, spoolL, spoolR };
  };


  // --- HERO INTERACTIVE 1: Mysterious Loose Cassette on TABLE BESIDE THE BED (hidden in Act I, appears in Act II) ---
  const cassetteHomePos = new THREE.Vector3(-2.11, tableTopY, -1.49);
  const cassetteHomeRotY = 0.36;
  const looseCassetteBuilt = buildCassetteTape(true);
  const cassetteGroup = looseCassetteBuilt.group;
  cassetteGroup.position.copy(cassetteHomePos);
  cassetteGroup.rotation.y = cassetteHomeRotY;
  cassetteGroup.visible = false;
  markInteractable(cassetteGroup, 'loose_cassette');
  scene.add(cassetteGroup);


  // --- Study Desk & Wooden Chair (Right wall) ---
  const deskGroup = new THREE.Group();
  deskGroup.position.set(2.22, 0, -0.32);
  const deskTop = addShadowMesh(new THREE.BoxGeometry(0.76, 0.042, 1.5), walnutMat);
  deskTop.position.y = 0.72;
  deskGroup.add(deskTop);
  for (const lx of [-0.32, 0.32]) {
    for (const lz of [-0.68, 0.68]) {
      const leg = addShadowMesh(new THREE.BoxGeometry(0.048, 0.72, 0.048), walnutMat);
      leg.position.set(lx, 0.36, lz);
      deskGroup.add(leg);
    }
  }
  // Open journal on desk (text updates dynamically in aftermath!)
  const journalMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.journalTex,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const journal = addShadowMesh(new THREE.BoxGeometry(0.28, 0.014, 0.38), journalMat);
  journal.position.set(-0.08, 0.748, 0.16);
  journal.rotation.y = -0.14;
  markInteractable(journal, 'journal');
  deskGroup.add(journal);

  // Brass pen
  const pen = addShadowMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 8), brassMat);
  pen.rotation.x = Math.PI / 2;
  pen.rotation.z = 0.42;
  pen.position.set(-0.18, 0.748, 0.38);
  deskGroup.add(pen);

  // Ceramic mug
  const mug = addShadowMesh(new THREE.CylinderGeometry(0.038, 0.035, 0.092, 16), ceramicMat);
  mug.position.set(0.14, 0.786, 0.48);
  deskGroup.add(mug);

  // Small framed vintage photograph of mother & young Thomas (1998)
  const photoGroup = new THREE.Group();
  photoGroup.position.set(-0.14, 0.74, -0.26);
  photoGroup.rotation.y = -Math.PI / 2 + 0.36;
  photoGroup.rotation.x = -0.18;
  const phFrame = addShadowMesh(new THREE.BoxGeometry(0.15, 0.185, 0.016), walnutMat);
  phFrame.position.y = 0.092;
  photoGroup.add(phFrame);
  const phImg = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.125, 0.16)),
    track(new THREE.MeshStandardMaterial({ map: textures.motherPhotoAlbedo, roughness: 0.65 }))
  );
  phImg.position.set(0, 0.092, 0.009);
  photoGroup.add(phImg);
  markInteractable(photoGroup, 'mother_photo');
  deskGroup.add(photoGroup);
  scene.add(deskGroup);

  // Wooden Chair
  const chair = new THREE.Group();
  chair.position.set(1.56, 0, -0.12);
  chair.rotation.y = Math.PI * 0.56;
  const seat = addShadowMesh(new THREE.BoxGeometry(0.46, 0.035, 0.46), walnutMat);
  seat.position.y = 0.46;
  chair.add(seat);
  for (const lx of [-0.19, 0.19]) {
    for (const lz of [-0.19, 0.19]) {
      const leg = addShadowMesh(new THREE.BoxGeometry(0.036, 0.46, 0.036), walnutMat);
      leg.position.set(lx, 0.23, lz);
      chair.add(leg);
    }
  }
  const backPostL = addShadowMesh(new THREE.BoxGeometry(0.036, 0.48, 0.036), walnutMat);
  backPostL.position.set(-0.19, 0.7, -0.19);
  chair.add(backPostL);
  const backPostR = addShadowMesh(new THREE.BoxGeometry(0.036, 0.48, 0.036), walnutMat);
  backPostR.position.set(0.19, 0.7, -0.19);
  chair.add(backPostR);
  const backRail = addShadowMesh(new THREE.BoxGeometry(0.42, 0.18, 0.032), walnutMat);
  backRail.position.set(0, 0.84, -0.19);
  chair.add(backRail);
  scene.add(chair);

  // --- Tall Wardrobe (Right-South wall, left door swings ajar in Act II) ---
  const wardrobe = new THREE.Group();
  wardrobe.position.set(2.22, 0, 1.85);
  const wdH = 2.08;
  const wdW = 0.64; // X depth
  const wdL = 1.24; // Z width
  // Hollow back & sides so opening door reveals interior!
  const wdBack = addShadowMesh(new THREE.BoxGeometry(0.04, wdH, wdL), darkTrimMat);
  wdBack.position.set(wdW / 2 - 0.02, wdH / 2, 0);
  wardrobe.add(wdBack);
  for (const sz of [-wdL / 2 + 0.02, wdL / 2 - 0.02]) {
    const side = addShadowMesh(new THREE.BoxGeometry(wdW, wdH, 0.04), walnutMat);
    side.position.set(0, wdH / 2, sz);
    wardrobe.add(side);
  }
  const wdTop = addShadowMesh(new THREE.BoxGeometry(wdW + 0.06, 0.06, wdL + 0.06), walnutMat);
  wdTop.position.set(-0.02, wdH + 0.03, 0);
  wardrobe.add(wdTop);
  const wdBot = addShadowMesh(new THREE.BoxGeometry(wdW, 0.08, wdL), walnutMat);
  wdBot.position.set(0, 0.04, 0);
  wardrobe.add(wdBot);

  // Dark wool coat hanging inside
  const coatMat = track(new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.96 }));
  const coatBody = addShadowMesh(new THREE.BoxGeometry(0.18, 0.95, 0.42), coatMat);
  coatBody.position.set(0.08, 1.25, -0.18);
  wardrobe.add(coatBody);

  // Left door (pivots on south-front hinge so it swings inward toward room)
  const wardrobeLeftDoor = new THREE.Group();
  wardrobeLeftDoor.position.set(-wdW / 2 + 0.02, 0, -wdL / 2 + 0.04);
  const doorGeoL = addShadowMesh(new THREE.BoxGeometry(0.036, wdH - 0.14, wdL / 2 - 0.05), walnutMat);
  doorGeoL.position.set(0, wdH / 2 + 0.01, (wdL / 2 - 0.05) / 2);
  wardrobeLeftDoor.add(doorGeoL);
  const handleL = addShadowMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), brassMat);
  handleL.position.set(-0.032, 1.05, wdL / 2 - 0.11);
  wardrobeLeftDoor.add(handleL);
  wardrobe.add(wardrobeLeftDoor);

  // Right door (closed)
  const doorR = addShadowMesh(new THREE.BoxGeometry(0.036, wdH - 0.14, wdL / 2 - 0.05), walnutMat);
  doorR.position.set(-wdW / 2 + 0.02, wdH / 2 + 0.01, (wdL / 2 - 0.05) / 2 + 0.02);
  wardrobe.add(doorR);
  const handleR = addShadowMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), brassMat);
  handleR.position.set(-wdW / 2 - 0.014, 1.05, 0.08);
  wardrobe.add(handleR);

  markInteractable(wardrobe, 'wardrobe');
  scene.add(wardrobe);

  // --- Bedroom Door (South Wall, hinged to swing smoothly inward when unbolted) ---
  const doorGroup = new THREE.Group();
  doorGroup.position.set(doorCenterX, 0, halfD - 0.02);
  const dFrameL = addShadowMesh(new THREE.BoxGeometry(0.09, 2.24, 0.24), darkTrimMat);
  dFrameL.position.set(-0.5, 1.12, 0.08);
  doorGroup.add(dFrameL);
  const dFrameR = addShadowMesh(new THREE.BoxGeometry(0.09, 2.24, 0.24), darkTrimMat);
  dFrameR.position.set(0.5, 1.12, 0.08);
  doorGroup.add(dFrameR);
  const dFrameT = addShadowMesh(new THREE.BoxGeometry(1.09, 0.09, 0.24), darkTrimMat);
  dFrameT.position.set(0, 2.22, 0.08);
  doorGroup.add(dFrameT);

  // Hinge pivot on left jamb (X = -0.46 relative to door center = -0.81 world)
  const bedroomDoorPivot = new THREE.Group();
  bedroomDoorPivot.position.set(-doorW / 2, 0, -0.015);
  const doorSlab = addShadowMesh(new THREE.BoxGeometry(doorW, doorH, 0.048), walnutMat);
  doorSlab.position.set(doorW / 2, doorH / 2, 0);
  bedroomDoorPivot.add(doorSlab);
  // Subtle recessed door panels (both sides so it reads properly from hallway too)
  for (const py of [0.58, 1.48]) {
    const panel = addShadowMesh(new THREE.BoxGeometry(0.62, 0.68, 0.056), darkTrimMat, false, true);
    panel.position.set(doorW / 2, py, 0);
    bedroomDoorPivot.add(panel);
  }
  const doorHandle = addShadowMesh(new THREE.BoxGeometry(0.11, 0.022, 0.065), brassMat);
  doorHandle.position.set(doorW - 0.14, 0.98, -0.043);
  bedroomDoorPivot.add(doorHandle);
  const doorHandleBack = addShadowMesh(new THREE.BoxGeometry(0.11, 0.022, 0.065), brassMat);
  doorHandleBack.position.set(doorW - 0.14, 0.98, 0.043);
  bedroomDoorPivot.add(doorHandleBack);
  const deadbolt = addShadowMesh(new THREE.BoxGeometry(0.09, 0.032, 0.042), brassMat);
  deadbolt.position.set(doorW - 0.13, 1.18, -0.033);
  bedroomDoorPivot.add(deadbolt);
  markInteractable(bedroomDoorPivot, 'door');
  doorGroup.add(bedroomDoorPivot);
  scene.add(doorGroup);

  // --- Hallway Beyond Bedroom Door (Z: 2.95 .. 11.55, centered on X = -0.35) ---
  const hallMinX = -1.25;
  const hallMaxX = 0.55;
  const hallW = hallMaxX - hallMinX; // 1.80m
  const hallCX = (hallMinX + hallMaxX) / 2; // -0.35
  const hallStartZ = halfD; // 2.95
  const hallEndZ = 11.55;
  const hallLen = hallEndZ - hallStartZ; // 8.60m
  const hallCZ = (hallStartZ + hallEndZ) / 2;

  const hallGroup = new THREE.Group();

  // Floor (seamless threshold through doorway wall gap)
  const hallFloor = addShadowMesh(new THREE.PlaneGeometry(hallW, hallLen + 0.1), floorMat, false, true);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(hallCX, 0, hallCZ - 0.02);
  hallGroup.add(hallFloor);

  // Ceiling
  const hallCeiling = addShadowMesh(new THREE.PlaneGeometry(hallW, hallLen + 0.1), ceilingMat, false, true);
  hallCeiling.rotation.x = Math.PI / 2;
  hallCeiling.position.set(hallCX, H, hallCZ - 0.02);
  hallGroup.add(hallCeiling);

  // Side walls & north return caps around bedroom doorway
  const hallLeftWall = addShadowMesh(new THREE.PlaneGeometry(hallLen, H), wallMat, false, true);
  hallLeftWall.rotation.y = Math.PI / 2;
  hallLeftWall.position.set(hallMinX, H / 2, hallCZ);
  hallGroup.add(hallLeftWall);

  const hallRightWall = addShadowMesh(new THREE.PlaneGeometry(hallLen, H), wallMat, false, true);
  hallRightWall.rotation.y = -Math.PI / 2;
  hallRightWall.position.set(hallMaxX, H / 2, hallCZ);
  hallGroup.add(hallRightWall);

  // Far South End Wall (behind Parents' Bedroom Door)
  const hallEndWall = addShadowMesh(new THREE.PlaneGeometry(hallW, H), wallMat, false, true);
  hallEndWall.rotation.y = Math.PI;
  hallEndWall.position.set(hallCX, H / 2, hallEndZ);
  hallGroup.add(hallEndWall);

  // North return walls closing gap outside bedroom south wall thickness
  for (const [x0, x1] of [
    [hallMinX, doorMinX],
    [doorMaxX, hallMaxX],
  ] as const) {
    const rw = x1 - x0;
    const cap = addShadowMesh(new THREE.PlaneGeometry(rw, H), wallMat, false, true);
    cap.position.set((x0 + x1) / 2, H / 2, hallStartZ + southWallThick);
    hallGroup.add(cap);
  }

  // Hallway wainscoting, chair rails, baseboards & crown molding
  addTrimStrip(hallLen, wainH, 0.025, hallMinX + 0.012, wainH / 2, hallCZ, Math.PI / 2);
  addTrimStrip(hallLen, wainH, 0.025, hallMaxX - 0.012, wainH / 2, hallCZ, -Math.PI / 2);
  addTrimStrip(hallLen, 0.045, 0.045, hallMinX + 0.022, wainH, hallCZ, Math.PI / 2, darkTrimMat);
  addTrimStrip(hallLen, 0.045, 0.045, hallMaxX - 0.022, wainH, hallCZ, -Math.PI / 2, darkTrimMat);
  addTrimStrip(hallLen, 0.12, 0.04, hallMinX + 0.02, 0.06, hallCZ, Math.PI / 2, darkTrimMat);
  addTrimStrip(hallLen, 0.12, 0.04, hallMaxX - 0.02, 0.06, hallCZ, -Math.PI / 2, darkTrimMat);
  addTrimStrip(hallLen, 0.09, 0.07, hallMinX + 0.035, H - 0.045, hallCZ, Math.PI / 2, darkTrimMat);
  addTrimStrip(hallLen, 0.09, 0.07, hallMaxX - 0.035, H - 0.045, hallCZ, -Math.PI / 2, darkTrimMat);

  // Subtle woven runner rug leading the eye toward the parents' bedroom door
  const runner = addShadowMesh(new THREE.BoxGeometry(0.92, 0.014, 7.6), rugMat, false, true);
  runner.position.set(hallCX, 0.007, hallCZ + 0.12);
  hallGroup.add(runner);

  // Ceiling timber trim beams for atmospheric hallway perspective
  for (const bz of [5.4, 8.2, 10.6]) {
    const beam = addShadowMesh(new THREE.BoxGeometry(hallW, 0.14, 0.14), darkTrimMat, false, true);
    beam.position.set(hallCX, H - 0.07, bz);
    hallGroup.add(beam);
  }

  // Two vintage brass wall sconces (dim warm glow creating rhythmic pools of shadow)
  const hallwayLights: THREE.PointLight[] = [];
  const sconceGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd7a1,
      emissive: new THREE.Color(0xff9c3f),
      emissiveIntensity: 0.9,
      roughness: 0.35,
    })
  );
  for (const [idx, sz] of ([4.9, 8.1] as const).entries()) {
    const sconce = new THREE.Group();
    const sx = idx === 0 ? hallMinX + 0.04 : hallMaxX - 0.04;
    sconce.position.set(sx, 1.88, sz);
    sconce.rotation.y = idx === 0 ? Math.PI / 2 : -Math.PI / 2;
    const backplate = addShadowMesh(new THREE.BoxGeometry(0.11, 0.24, 0.025), brassMat, false, false);
    sconce.add(backplate);
    const arm = addShadowMesh(new THREE.BoxGeometry(0.022, 0.022, 0.12), brassMat, false, false);
    arm.position.set(0, -0.02, 0.06);
    sconce.add(arm);
    const shade = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.078, 0.13, 14, 1, true)),
      sconceGlassMat
    );
    shade.position.set(0, 0.05, 0.11);
    sconce.add(shade);
    hallGroup.add(sconce);

    const light = new THREE.PointLight(0xffa454, idx === 0 ? 1.55 : 0.95, 6.2, 2);
    light.position.set(sx + (idx === 0 ? 0.24 : -0.24), 1.92, sz);
    hallwayLights.push(light);
    hallGroup.add(light);
  }

  // Narrow hallway console table + small framed photos (subtle domestic storytelling)
  const consoleTable = new THREE.Group();
  consoleTable.position.set(hallMaxX - 0.22, 0, 6.45);
  const ctTop = addShadowMesh(new THREE.BoxGeometry(0.34, 0.032, 1.05), walnutMat);
  ctTop.position.y = 0.78;
  consoleTable.add(ctTop);
  for (const lx of [-0.13, 0.13]) {
    for (const lz of [-0.46, 0.46]) {
      const leg = addShadowMesh(new THREE.BoxGeometry(0.032, 0.78, 0.032), walnutMat);
      leg.position.set(lx, 0.39, lz);
      consoleTable.add(leg);
    }
  }
  // Brass candlestick on console table
  const holder = addShadowMesh(new THREE.CylinderGeometry(0.03, 0.052, 0.12, 12), brassMat);
  holder.position.set(0, 0.85, -0.22);
  consoleTable.add(holder);
  const candle = addShadowMesh(new THREE.CylinderGeometry(0.015, 0.016, 0.13, 10), sheetMat);
  candle.position.set(0, 0.97, -0.22);
  consoleTable.add(candle);
  hallGroup.add(consoleTable);

  // Framed hallway family photo on left wall
  const hPhoto = new THREE.Group();
  hPhoto.position.set(hallMinX + 0.03, 1.56, 6.85);
  hPhoto.rotation.y = Math.PI / 2;
  const hFrame = addShadowMesh(new THREE.BoxGeometry(0.46, 0.56, 0.032), walnutMat);
  hPhoto.add(hFrame);
  const hPic = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.38, 0.48)),
    track(new THREE.MeshStandardMaterial({ map: textures.motherPhotoAlbedo, roughness: 0.72 }))
  );
  hPic.position.z = 0.018;
  hPhoto.add(hPic);
  hallGroup.add(hPhoto);

  // Closed hallway side door (bathroom/linen closet — environmental realism)
  const sideDoor = new THREE.Group();
  sideDoor.position.set(hallMaxX - 0.02, 0, 4.55);
  sideDoor.rotation.y = -Math.PI / 2;
  const sdFrameT = addShadowMesh(new THREE.BoxGeometry(0.96, 0.08, 0.07), darkTrimMat);
  sdFrameT.position.set(0, 2.18, 0);
  sideDoor.add(sdFrameT);
  for (const sx of [-0.45, 0.45]) {
    const sf = addShadowMesh(new THREE.BoxGeometry(0.08, 2.18, 0.07), darkTrimMat);
    sf.position.set(sx, 1.09, 0);
    sideDoor.add(sf);
  }
  const sdSlab = addShadowMesh(new THREE.BoxGeometry(0.82, 2.14, 0.04), walnutMat);
  sdSlab.position.set(0, 1.07, -0.01);
  sideDoor.add(sdSlab);
  const sdKnob = addShadowMesh(new THREE.SphereGeometry(0.026, 10, 10), brassMat);
  sdKnob.position.set(0.31, 0.98, 0.04);
  sideDoor.add(sdKnob);
  hallGroup.add(sideDoor);

  // --- Parents' Bedroom Door (CLOSED at far end of hallway, warm light sliver beneath!) ---
  const parentsDoorGroup = new THREE.Group();
  parentsDoorGroup.position.set(hallCX, 0, hallEndZ - 0.02);
  const pFrameL = addShadowMesh(new THREE.BoxGeometry(0.1, 2.26, 0.09), darkTrimMat);
  pFrameL.position.set(-0.52, 1.13, -0.02);
  parentsDoorGroup.add(pFrameL);
  const pFrameR = addShadowMesh(new THREE.BoxGeometry(0.1, 2.26, 0.09), darkTrimMat);
  pFrameR.position.set(0.52, 1.13, -0.02);
  parentsDoorGroup.add(pFrameR);
  const pFrameT = addShadowMesh(new THREE.BoxGeometry(1.14, 0.1, 0.09), darkTrimMat);
  pFrameT.position.set(0, 2.24, -0.02);
  parentsDoorGroup.add(pFrameT);

  const pSlab = addShadowMesh(new THREE.BoxGeometry(0.96, 2.14, 0.05), walnutMat);
  pSlab.position.set(0, 1.11, -0.015); // 4cm gap at bottom for warm threshold glow!
  parentsDoorGroup.add(pSlab);
  for (const py of [0.62, 1.5]) {
    const pp = addShadowMesh(new THREE.BoxGeometry(0.64, 0.66, 0.058), darkTrimMat, false, true);
    pp.position.set(0, py, -0.015);
    parentsDoorGroup.add(pp);
  }
  const pHandle = addShadowMesh(new THREE.BoxGeometry(0.12, 0.024, 0.068), brassMat);
  pHandle.position.set(-0.33, 0.99, -0.06);
  parentsDoorGroup.add(pHandle);

  // Warm amber light leaking from underneath the closed parents' bedroom door
  const parentsLightLeakMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffb35c,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  const doorSlit = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.92, 0.045)),
    parentsLightLeakMat
  );
  doorSlit.position.set(0, 0.024, -0.036);
  doorSlit.rotation.y = Math.PI;
  parentsDoorGroup.add(doorSlit);

  const floorSpill = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.18, 0.95)),
    track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        color: 0xffa64d,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  floorSpill.rotation.x = -Math.PI / 2;
  floorSpill.position.set(0, 0.019, -0.44);
  parentsDoorGroup.add(floorSpill);

  const parentsThresholdLight = new THREE.PointLight(0xffa44a, 1.35, 4.6, 2);
  parentsThresholdLight.position.set(0, 0.16, -0.28);
  hallwayLights.push(parentsThresholdLight);
  parentsDoorGroup.add(parentsThresholdLight);

  markInteractable(parentsDoorGroup, 'parents_door');
  hallGroup.add(parentsDoorGroup);

  scene.add(hallGroup);

  // --- Framed Winter Painting above the Bed ---
  const paintGroup = new THREE.Group();
  paintGroup.position.set(-halfW + 0.03, 1.72, -0.35);
  paintGroup.rotation.y = Math.PI / 2;
  const pFrame = addShadowMesh(new THREE.BoxGeometry(1.18, 0.84, 0.042), walnutMat);
  paintGroup.add(pFrame);
  const pCanvas = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.06, 0.72)),
    track(new THREE.MeshStandardMaterial({ map: textures.paintingAlbedo, roughness: 0.78 }))
  );
  pCanvas.position.z = 0.024;
  paintGroup.add(pCanvas);
  scene.add(paintGroup);

  // --- Wall Mirror (Left wall toward south) ---
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(-halfW + 0.035, 1.48, 1.62);
  mirrorGroup.rotation.y = Math.PI / 2;
  const mFrame = addShadowMesh(new THREE.BoxGeometry(0.66, 1.12, 0.045), walnutMat);
  mirrorGroup.add(mFrame);
  const mirrorSurfaceMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x627387,
      roughness: 0.08,
      metalness: 0.95,
      clearcoat: 1.0,
    })
  );
  const mGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 1.0)), mirrorSurfaceMat);
  mGlass.position.z = 0.026;
  mirrorGroup.add(mGlass);
  markInteractable(mirrorGroup, 'mirror');
  scene.add(mirrorGroup);

  // --- Unlit Vintage Ceiling Fixture ---
  const ceilFix = new THREE.Group();
  ceilFix.position.set(0, H - 0.03, 0);
  const canopy = addShadowMesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 18), brassMat, false, false);
  ceilFix.add(canopy);
  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.17, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    track(new THREE.MeshStandardMaterial({ color: 0xaab4c2, roughness: 0.4, metalness: 0.05 }))
  );
  dome.position.y = -0.02;
  ceilFix.add(dome);
  scene.add(ceilFix);

  // --- Outside Winter World (Rolling Snow Terrain, Forest Pines, Moon, Falling Snow) ---
  const outdoorGroup = new THREE.Group();

  // Deep rolling snow ground strictly outside the north wall (exterior face at Z = -3.17)
  const snowDepth = 60;
  const snowNearZ = -3.35; // keep a clean gap outside the exterior wall and window frame
  const snowCenterZ = snowNearZ - snowDepth / 2;
  const snowGroundGeo = new THREE.PlaneGeometry(76, snowDepth, 32, 32);
  const sgPos = snowGroundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sgPos.count; i++) {
    const x = sgPos.getX(i);
    const localY = sgPos.getY(i);
    // After rotation.x = -Math.PI / 2, local +Y maps to world -Z
    const worldZ = snowCenterZ - localY;
    const distFromHouse = Math.max(0, snowNearZ - worldZ);
    // Keep snow flat and well below the bedroom floor/sill near the house; roll gently in the distance
    const undulationBlend = THREE.MathUtils.smoothstep(distFromHouse, 8.0, 20.0);
    const farRise = Math.max(0, distFromHouse - 18.0) * 0.065;
    const rolling =
      (Math.sin(x * 0.12) * 0.45 + Math.cos(worldZ * 0.14) * 0.35 + 0.8) * undulationBlend;
    const hill = Math.min(4.2, rolling + farRise);
    sgPos.setZ(i, hill);
  }
  snowGroundGeo.computeVertexNormals();
  track(snowGroundGeo);
  const snowGround = new THREE.Mesh(
    snowGroundGeo,
    track(
      new THREE.MeshStandardMaterial({
        color: 0x6f87a6,
        roughness: 0.92,
        metalness: 0.02,
      })
    )
  );
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.set(0, -0.26, snowCenterZ);
  snowGround.receiveShadow = true;
  outdoorGroup.add(snowGround);

  // Split-rail wooden fence outside
  const fenceZ = -10.5;
  for (let fx = -8; fx <= 8; fx += 2.6) {
    const post = addShadowMesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), darkTrimMat, false, false);
    post.position.set(fx, 0.25, fenceZ);
    outdoorGroup.add(post);
  }
  for (const ry of [0.22, 0.54]) {
    const rail = addShadowMesh(new THREE.BoxGeometry(16.2, 0.07, 0.05), darkTrimMat, false, false);
    rail.position.set(0, ry, fenceZ + 0.05);
    outdoorGroup.add(rail);
  }

  // Instanced snow-laden pine trees (conifer cones stacked cleanly)
  const rngTrees = makeRng(4242);
  const treeCount = 46;
  const coneGeo = track(new THREE.ConeGeometry(1.15, 3.6, 7));
  coneGeo.translate(0, 1.8, 0);
  const pineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x162432,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const pineTreesMesh = new THREE.InstancedMesh(coneGeo, pineMat, treeCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const x = (rngTrees() - 0.5) * 34;
    const z = -7.5 - rngTrees() * 28;
    // Keep narrow clearing in center view so moon is framed atmospherically
    const clearOffset = Math.abs(x - 0.6) < 1.8 && z > -14 ? 2.4 : 0;
    const tx = x + (x < 0.6 ? -clearOffset : clearOffset);
    const scaleY = 1.15 + rngTrees() * 1.9;
    const scaleXZ = 0.72 + rngTrees() * 0.72;
    dummy.position.set(tx, -0.45, z);
    dummy.rotation.y = rngTrees() * Math.PI * 2;
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    pineTreesMesh.setMatrixAt(i, dummy.matrix);
    const shade = 0.78 + rngTrees() * 0.45;
    tint.setRGB(0.08 * shade, 0.14 * shade, 0.21 * shade);
    pineTreesMesh.setColorAt(i, tint);
  }
  pineTreesMesh.computeBoundingSphere();
  outdoorGroup.add(pineTreesMesh);

  // Soft glowing winter moon framed through the upper window pane
  const moonDisk = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.85, 28)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xd9ecff,
        fog: false,
      })
    )
  );
  moonDisk.position.set(2.4, 9.2, -36);
  outdoorGroup.add(moonDisk);

  // Distant warm lantern glow in the snowy pines (ignites softly in Stage 5 aftermath!)
  const distantLanternMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffb35c,
      transparent: true,
      opacity: 0,
      fog: false,
    })
  );
  const distantLantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 12)), distantLanternMat);
  distantLantern.position.set(1.2, 1.35, -24);
  outdoorGroup.add(distantLantern);
  const distantLanternLight = new THREE.PointLight(0xff9c3f, 0, 14, 2);
  distantLanternLight.position.set(1.2, 1.6, -23.5);
  outdoorGroup.add(distantLanternLight);

  // Subtle falling snow particles outside the window
  const snowCount = 420;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const rngSnow = makeRng(2026);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (rngSnow() - 0.5) * 14;
    snowPositions[i * 3 + 1] = rngSnow() * 9 - 0.5;
    snowPositions[i * 3 + 2] = -3.4 - rngSnow() * 12;
    snowSpeeds[i] = 0.55 + rngSnow() * 0.9;
  }
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = track(
    new THREE.PointsMaterial({
      map: textures.snowSprite,
      color: 0xdbeeff,
      size: 0.14,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  outdoorGroup.add(snowPoints);

  scene.add(outdoorGroup);

  // --- Interior Dust Motes drifting through the moonbeam ---
  const dustCount = 70;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (rngSnow() - 0.5) * 3.8;
    dustPositions[i * 3 + 1] = 0.4 + rngSnow() * 2.2;
    dustPositions[i * 3 + 2] = -2.6 + rngSnow() * 3.8;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      map: textures.snowSprite,
      color: 0xc2d8f0,
      size: 0.032,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  // --- Subtle Volumetric Moonlight Shaft (anchored high near window pane) ---
  const moonBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x6ea0d8,
      transparent: true,
      opacity: 0.028,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const beamGeo = track(new THREE.PlaneGeometry(1.4, 2.2));
  const moonBeam = new THREE.Mesh(beamGeo, moonBeamMat);
  moonBeam.position.set(0.18, 1.65, -2.18);
  moonBeam.rotation.x = -0.82;
  moonBeam.rotation.z = 0.08;
  scene.add(moonBeam);

  // --- Balanced Lighting Rig (Cold Winter Moonlight vs. Warm Bedside Lamp) ---
  const hemiLight = new THREE.HemisphereLight(0x3a5d8a, 0x1e1815, 0.72);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0x8dbce8, 2.35);
  moonLight.position.set(0.95, 4.4, -6.8);
  moonLight.target.position.set(-0.85, 0.15, -0.6);
  scene.add(moonLight.target);
  if (!isSoftwareGl) {
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 1;
    moonLight.shadow.camera.far = 16;
    moonLight.shadow.camera.left = -4.2;
    moonLight.shadow.camera.right = 4.2;
    moonLight.shadow.camera.top = 4.2;
    moonLight.shadow.camera.bottom = -4.2;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.025;
    moonLight.shadow.radius = 3;
  }
  scene.add(moonLight);

  const lampLight = new THREE.PointLight(0xffa752, 4.6, 8.5, 2);
  lampLight.position.set(-2.36, tableTopY + 0.42, -1.78);
  if (!isSoftwareGl) {
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    lampLight.shadow.bias = -0.002;
  }
  scene.add(lampLight);

  // Soft cool fill bounced from window sill into the room so shadow detail stays crisp
  const windowBounce = new THREE.PointLight(0x5280b5, 1.4, 7.5, 2);
  windowBounce.position.set(winCX, 1.55, -halfD + 0.55);
  scene.add(windowBounce);

  // Subtle AABB colliders for player movement
  const colliders: AABB[] = [
    // Bed
    { minX: -2.65, maxX: -0.58, minZ: -1.24, maxZ: 0.54 },
    // Bedside table
    { minX: -2.65, maxX: -1.86, minZ: -2.06, maxZ: -1.22 },
    // Study desk
    { minX: 1.78, maxX: 2.65, minZ: -1.14, maxZ: 0.5 },
    // Chair
    { minX: 1.24, maxX: 1.84, minZ: -0.44, maxZ: 0.2 },
    // Wardrobe
    { minX: 1.84, maxX: 2.65, minZ: 1.18, maxZ: 2.52 },
    // Radiator
    { minX: -0.56, maxX: 1.06, minZ: -2.95, maxZ: -2.55 },
    // Hallway console table
    { minX: 0.14, maxX: 0.55, minZ: 5.88, maxZ: 7.02 },
  ];

  // Runtime water base vertex snapshot for subtle ripple effect
  const meniscusBasePos = waterMeniscusMesh.geometry.attributes.position.array.slice() as Float32Array;

  const updateAtmosphere = (
    time: number,
    dt: number,
    opts: {
      act: 1 | 2;
      lampIntensityTarget: number;
      moonIntensityTarget: number;
      windStrength: number;
      tapePlaying: boolean;
      tapeStage: number;
      waterRipple: number;
      wardrobeAjar: number;
      frostReveal: number;
      bedroomDoorOpen?: number;
      hallwayLit?: number;
    }
  ) => {
    // Lamp & moonlight smooth damping
    lampLight.intensity = THREE.MathUtils.damp(lampLight.intensity, opts.lampIntensityTarget, 6.0, dt);
    const shadeFactor = Math.max(0, lampLight.intensity / 4.6);
    lampShadeMat.emissiveIntensity = shadeFactor * 0.72;
    lampBulbMat.emissiveIntensity = shadeFactor * 2.2;

    moonLight.intensity = THREE.MathUtils.damp(moonLight.intensity, opts.moonIntensityTarget, 2.2, dt);
    moonBeamMat.opacity = THREE.MathUtils.damp(
      moonBeamMat.opacity,
      opts.act === 2 ? 0.042 : 0.024,
      1.8,
      dt
    );

    // Curtains softly swaying from cold draft
    const sway = (Math.sin(time * 0.75) * 0.025 + Math.sin(time * 1.65) * 0.012) * opts.windStrength;
    curtainLeft.rotation.x = sway;
    curtainLeft.rotation.z = sway * 0.6;
    curtainRight.rotation.x = -sway * 0.85;
    curtainRight.rotation.z = -sway * 0.5;

    // Wardrobe door slowly eases ajar in Act II
    wardrobeLeftDoor.rotation.y = THREE.MathUtils.damp(
      wardrobeLeftDoor.rotation.y,
      opts.wardrobeAjar * 0.44,
      1.6,
      dt
    );

    // Hinged bedroom door swings smoothly inward into bedroom (+Y rotates +X toward -Z)
    const doorTargetAngle = (opts.bedroomDoorOpen ?? 0) * (Math.PI * 0.54);
    bedroomDoorPivot.rotation.y = THREE.MathUtils.damp(
      bedroomDoorPivot.rotation.y,
      doorTargetAngle,
      2.8,
      dt
    );

    // Subtle hallway sconces & warm amber glow under parents' bedroom door
    const hallGain = opts.hallwayLit ?? 1.0;
    const flick = 0.94 + Math.sin(time * 5.2) * 0.03 + Math.sin(time * 14.1) * 0.02;
    if (hallwayLights[0]) hallwayLights[0].intensity = 1.45 * hallGain * flick;
    if (hallwayLights[1]) hallwayLights[1].intensity = 0.95 * hallGain * (0.9 + Math.sin(time * 8.7) * 0.06);
    if (hallwayLights[2]) hallwayLights[2].intensity = (1.1 + opts.frostReveal * 0.55) * (0.92 + Math.sin(time * 2.4) * 0.08);
    parentsLightLeakMat.opacity = THREE.MathUtils.damp(
      parentsLightLeakMat.opacity,
      opts.frostReveal > 0.1 ? 0.82 + Math.sin(time * 2.2) * 0.08 : 0.35,
      1.2,
      dt
    );


    // Subtle glass water ripple (in Act II or during cassette playback)
    const mAttr = waterMeniscusMesh.geometry.attributes.position as THREE.BufferAttribute;
    if (opts.waterRipple > 0.001) {
      for (let i = 0; i < mAttr.count; i++) {
        const bx = meniscusBasePos[i * 3];
        const by = meniscusBasePos[i * 3 + 1];
        const dist = Math.hypot(bx, by);
        const wave = Math.sin(dist * 210 - time * 8.5) * 0.0018 * opts.waterRipple;
        mAttr.setZ(i, wave);
      }
      mAttr.needsUpdate = true;
    }

    // Frost "03:17" message appearing on window condensation & distant forest lantern glow in aftermath
    frostMsgMat.opacity = THREE.MathUtils.damp(frostMsgMat.opacity, opts.frostReveal * 0.85, 0.9, dt);
    const lanternTarget = opts.frostReveal > 0.2 ? 0.72 + Math.sin(time * 2.1) * 0.16 : 0;
    distantLanternMat.opacity = THREE.MathUtils.damp(distantLanternMat.opacity, lanternTarget, 0.8, dt);
    distantLanternLight.intensity = THREE.MathUtils.damp(distantLanternLight.intensity, opts.frostReveal * 5.0, 0.8, dt);

    // Falling snow outside window
    const sAttr = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    const fallScale = opts.tapeStage === 3 ? 0.35 : opts.tapeStage === 4 ? 0.08 : 1.0;
    for (let i = 0; i < snowCount; i++) {
      let x = sAttr.getX(i) + dt * (0.35 * opts.windStrength + Math.sin(time + i) * 0.08) * fallScale;
      let y = sAttr.getY(i) - dt * snowSpeeds[i] * fallScale;
      if (y < -0.6) y = 8.4;
      if (x > 7) x = -7;
      if (x < -7) x = 7;
      sAttr.setX(i, x);
      sAttr.setY(i, y);
    }
    sAttr.needsUpdate = true;

    // Drifting interior dust motes
    const dAttr = dustPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      let y = dAttr.getY(i) + Math.sin(time * 0.4 + i) * dt * 0.015;
      const x = dAttr.getX(i) + Math.cos(time * 0.25 + i * 1.3) * dt * 0.012;
      if (y > 2.6) y = 0.45;
      if (y < 0.35) y = 2.5;
      dAttr.setX(i, x);
      dAttr.setY(i, y);
    }
    dAttr.needsUpdate = true;
  };

  return {
    roomBounds: {
      minX: -halfW + 0.34,
      maxX: halfW - 0.34,
      minZ: -halfD + 0.34,
      maxZ: halfD - 0.34,
    },
    colliders,
    interactables,
    moonLight,
    lampLight,
    lampBulbMat,
    lampShadeMat,
    hemiLight,
    moonBeamMat,
    waterGlassGroup,
    waterLiquidMesh,
    waterMeniscusMesh,
    condensationMesh,
    cassetteGroup,
    cassetteHomeRotY,
    curtainLeft,
    curtainRight,
    wardrobeLeftDoor,
    snowPoints,
    dustPoints,
    frostMessageMesh,
    pineTreesMesh,
    waterGlassHomePos,
    tableInspectTarget: new THREE.Vector3(-2.12, tableTopY + 0.04, -1.49),
    cassetteHomePos,
    mirrorSurfaceMat,
    bedroomDoorPivot,
    parentsDoorGroup,
    hallwayBounds: {
      minX: hallMinX + 0.28,
      maxX: hallMaxX - 0.28,
      minZ: hallStartZ,
      maxZ: hallEndZ - 0.92,
    },
    doorwayRangeX: {
      minX: doorMinX + 0.2,
      maxX: doorMaxX - 0.2,
    },
    hallwayLights,
    parentsLightLeakMat,
    updateAtmosphere,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
