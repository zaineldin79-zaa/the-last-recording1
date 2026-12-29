/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface HeldCassettePlayerRig {
  root: THREE.Group;
  update: (
    time: number,
    dt: number,
    opts: {
      visible: boolean;
      cassetteInserted: boolean;
      playerDoorOpen: boolean;
      tapePlaying: boolean;
      tapeStage: number;
      stopPressAnim: number;
      ejectPressAnim: number;
      insertAnim: number; // 1 -> 0 slide-in transition when inserting the tape
      keyNudgeAnim: number; // 1 -> 0 right thumb pressing transport keys
    }
  ) => void;
  dispose: () => void;
}

/**
 * Builds a realistic 1980s portable cassette player cradled naturally by both hands.
 * Strictly a first-person view-model: never placed on a table or dropped in the world.
 * Local coordinates: +Y is faceplate/window side facing the player's eyes, +Z is front transport keys.
 */
export function buildHeldCassettePlayer(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): HeldCassettePlayerRig {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const root = new THREE.Group();
  root.visible = false;

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    renderOrder = 10
  ): THREE.Mesh => {
    const m = new THREE.Mesh(track(geo), mat);
    m.renderOrder = renderOrder;
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  };

  // --- Shared authentic 1980s materials ---
  const wornPlasticMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.playerPlasticAlbedo,
      bumpMap: textures.playerPlasticBump,
      bumpScale: 0.004,
      roughnessMap: textures.playerPlasticRough,
      roughness: 1.0,
      metalness: 0.08,
    })
  );
  const wornTrimPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x202328,
      bumpMap: textures.playerPlasticBump,
      bumpScale: 0.0025,
      roughness: 0.64,
      metalness: 0.14,
    })
  );
  const brushedAlumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa2a9b2,
      roughness: 0.3,
      metalness: 0.85,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4149,
      roughness: 0.4,
      metalness: 0.74,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb99555,
      roughness: 0.34,
      metalness: 0.88,
    })
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151619,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const deckLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b1212,
      emissive: new THREE.Color(0xff2c1a),
      emissiveIntensity: 0,
      roughness: 0.22,
    })
  );

  // Subtle fill light attached near faceplate so the player & fingers read warmly even when lamp drops low
  const deckFillLight = new THREE.PointLight(0xd2e2f5, 0.38, 0.9, 2);
  deckFillLight.position.set(0.0, 0.22, 0.12);
  root.add(deckFillLight);

  const deckLedLight = new THREE.PointLight(0xff3822, 0, 0.45, 2);
  deckLedLight.position.set(0.098, 0.088, 0.062);
  root.add(deckLedLight);

  // --- Player Chassis Group ---
  const player = new THREE.Group();
  root.add(player);

  // 4 worn rubber feet on the underside
  for (const fx of [-0.098, 0.098]) {
    for (const fz of [-0.066, 0.066]) {
      const foot = makeMesh(new THREE.CylinderGeometry(0.0085, 0.0095, 0.004, 12), rubberMat);
      foot.position.set(fx, 0.002, fz);
      player.add(foot);
    }
  }

  // Primary molded ABS lower shell
  const lowerShell = makeMesh(new THREE.BoxGeometry(0.228, 0.028, 0.162), wornPlasticMat);
  lowerShell.position.y = 0.018;
  player.add(lowerShell);

  // Upper molding walls creating true hollow cassette bay
  const deckBack = makeMesh(new THREE.BoxGeometry(0.228, 0.021, 0.01), wornPlasticMat);
  deckBack.position.set(0, 0.0415, -0.076);
  player.add(deckBack);

  const deckLeft = makeMesh(new THREE.BoxGeometry(0.01, 0.021, 0.104), wornPlasticMat);
  deckLeft.position.set(-0.109, 0.0415, -0.019);
  player.add(deckLeft);

  const deckRight = makeMesh(new THREE.BoxGeometry(0.062, 0.021, 0.104), wornPlasticMat);
  deckRight.position.set(0.083, 0.0415, -0.019);
  player.add(deckRight);

  const deckDivider = makeMesh(new THREE.BoxGeometry(0.228, 0.019, 0.009), wornPlasticMat);
  deckDivider.position.set(0, 0.0405, 0.032);
  player.add(deckDivider);

  const controlTrough = makeMesh(new THREE.BoxGeometry(0.228, 0.012, 0.044), wornTrimPlasticMat);
  controlTrough.position.set(0, 0.034, 0.059);
  player.add(controlTrough);

  const frontLip = makeMesh(new THREE.BoxGeometry(0.228, 0.004, 0.006), brushedAlumMat);
  frontLip.position.set(0, 0.031, 0.081);
  player.add(frontLip);

  // Brushed anodized aluminum faceplate strip
  const faceplateMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.playerFaceplateAlbedo,
      roughness: 0.34,
      metalness: 0.78,
    })
  );
  const faceplate = makeMesh(new THREE.PlaneGeometry(0.214, 0.031), faceplateMat);
  faceplate.rotation.x = -Math.PI / 2;
  faceplate.position.set(0, 0.0504, 0.049);
  player.add(faceplate);

  // Analog 3-digit tape counter window + chrome reset pin
  const counterBezel = makeMesh(new THREE.BoxGeometry(0.036, 0.004, 0.016), wornTrimPlasticMat);
  counterBezel.position.set(0.081, 0.0512, 0.044);
  player.add(counterBezel);

  const counterScreen = makeMesh(
    new THREE.PlaneGeometry(0.031, 0.012),
    track(new THREE.MeshBasicMaterial({ map: textures.playerCounterTex }))
  );
  counterScreen.rotation.x = -Math.PI / 2;
  counterScreen.position.set(0.081, 0.0534, 0.044);
  player.add(counterScreen);

  const resetPin = makeMesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.005, 8), brushedAlumMat);
  resetPin.position.set(0.105, 0.052, 0.044);
  player.add(resetPin);

  // Red/amber BATT / PLAY status LED
  const playerLed = makeMesh(new THREE.SphereGeometry(0.0038, 10, 10), deckLedMat);
  playerLed.position.set(0.098, 0.0518, 0.062);
  player.add(playerLed);

  // Speaker grille recess + louver slats
  const speakerCloth = makeMesh(
    new THREE.PlaneGeometry(0.048, 0.086),
    track(new THREE.MeshStandardMaterial({ color: 0x0d0f13, roughness: 0.96, metalness: 0.0 }))
  );
  speakerCloth.rotation.x = -Math.PI / 2;
  speakerCloth.position.set(0.084, 0.0524, -0.02);
  player.add(speakerCloth);

  for (let i = 0; i < 9; i++) {
    const slat = makeMesh(new THREE.BoxGeometry(0.048, 0.0028, 0.0036), wornPlasticMat);
    slat.position.set(0.084, 0.0535, -0.058 + i * 0.0096);
    player.add(slat);
  }

  // Hollow bay floor & internal drive mechanics (visible through window when empty!)
  const bayFloor = makeMesh(
    new THREE.PlaneGeometry(0.156, 0.104),
    track(new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.58, metalness: 0.45 }))
  );
  bayFloor.rotation.x = -Math.PI / 2;
  bayFloor.position.set(-0.026, 0.0322, -0.02);
  player.add(bayFloor);

  const driveSpindleL = makeMesh(new THREE.CylinderGeometry(0.007, 0.008, 0.008, 12), brushedAlumMat);
  driveSpindleL.position.set(-0.053, 0.0355, -0.022);
  player.add(driveSpindleL);

  const driveSpindleR = makeMesh(new THREE.CylinderGeometry(0.007, 0.008, 0.008, 12), brushedAlumMat);
  driveSpindleR.position.set(0.001, 0.0355, -0.022);
  player.add(driveSpindleR);

  const headBlock = makeMesh(new THREE.BoxGeometry(0.024, 0.011, 0.01), brushedAlumMat);
  headBlock.position.set(-0.026, 0.037, 0.022);
  player.add(headBlock);

  const pinchRoller = makeMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.011, 12), rubberMat);
  pinchRoller.position.set(0.008, 0.037, 0.02);
  player.add(pinchRoller);

  const capstan = makeMesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.014, 8), brassMat);
  capstan.position.set(0.015, 0.0385, 0.018);
  player.add(capstan);

  // --- Inserted Cassette Tape (hidden while empty, animated into bay when inserted!) ---
  const cassetteGroup = new THREE.Group();
  cassetteGroup.scale.setScalar(0.84);
  cassetteGroup.position.set(-0.026, 0.0325, -0.02);
  cassetteGroup.visible = false;

  const casShellMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.42, metalness: 0.14 })
  );
  const casShell = makeMesh(new THREE.BoxGeometry(0.156, 0.017, 0.1), casShellMat);
  casShell.position.y = 0.0085;
  cassetteGroup.add(casShell);

  const labelMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.cassetteLabelAlbedo,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const label = makeMesh(new THREE.PlaneGeometry(0.136, 0.072), labelMat);
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 0.0173, -0.004);
  cassetteGroup.add(label);

  const reelHubMat = track(new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.45 }));
  const tapeRollMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.65 }));

  const makeSpool = (x: number, tapeRadius: number): THREE.Group => {
    const sg = new THREE.Group();
    sg.position.set(x, 0.0175, -0.003);
    const roll = makeMesh(new THREE.CylinderGeometry(tapeRadius, tapeRadius, 0.004, 18), tapeRollMat);
    sg.add(roll);
    const hub = makeMesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.0055, 12), reelHubMat);
    sg.add(hub);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tooth = makeMesh(
        new THREE.BoxGeometry(0.0028, 0.0062, 0.0058),
        track(new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.6 }))
      );
      tooth.position.set(Math.cos(a) * 0.0068, 0.0005, Math.sin(a) * 0.0068);
      tooth.rotation.y = -a;
      sg.add(tooth);
    }
    return sg;
  };
  const spoolL = makeSpool(-0.032, 0.022);
  const spoolR = makeSpool(0.032, 0.016);
  cassetteGroup.add(spoolL, spoolR);
  player.add(cassetteGroup);

  // --- Hinged Smoked Transparent Acrylic Cassette Door ---
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.026, 0.052, -0.072);

  const doorW = 0.158;
  const doorD = 0.104;
  const dBackRail = makeMesh(new THREE.BoxGeometry(doorW, 0.005, 0.012), wornTrimPlasticMat);
  dBackRail.position.set(0, 0.0025, 0.006);
  doorPivot.add(dBackRail);

  const dFrontRail = makeMesh(new THREE.BoxGeometry(doorW, 0.0055, 0.015), wornTrimPlasticMat);
  dFrontRail.position.set(0, 0.0027, doorD - 0.0075);
  doorPivot.add(dFrontRail);

  const dLeftRail = makeMesh(new THREE.BoxGeometry(0.011, 0.005, doorD - 0.027), wornTrimPlasticMat);
  dLeftRail.position.set(-doorW / 2 + 0.0055, 0.0025, 0.012 + (doorD - 0.027) / 2);
  doorPivot.add(dLeftRail);

  const dRightRail = makeMesh(new THREE.BoxGeometry(0.011, 0.005, doorD - 0.027), wornTrimPlasticMat);
  dRightRail.position.set(doorW / 2 - 0.0055, 0.0025, 0.012 + (doorD - 0.027) / 2);
  doorPivot.add(dRightRail);

  const doorTrim = makeMesh(new THREE.BoxGeometry(doorW - 0.016, 0.0022, 0.0045), brushedAlumMat);
  doorTrim.position.set(0, 0.0056, doorD - 0.0075);
  doorPivot.add(doorTrim);

  const acrylicWinMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd0d9e4,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.17,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const acrylicWindow = makeMesh(new THREE.PlaneGeometry(doorW - 0.022, doorD - 0.026), acrylicWinMat, 12);
  acrylicWindow.rotation.x = -Math.PI / 2;
  acrylicWindow.position.set(0, 0.0038, doorD / 2 - 0.001);
  doorPivot.add(acrylicWindow);
  player.add(doorPivot);

  // --- 5 Authentic Mechanical Piano-Key Transport Buttons ---
  const buildTransportKey = (x: number, mat: THREE.Material, accentHex?: number): THREE.Group => {
    const kg = new THREE.Group();
    kg.position.set(x, 0.0445, 0.07);
    const keyMesh = makeMesh(new THREE.BoxGeometry(0.028, 0.014, 0.024), mat);
    kg.add(keyMesh);
    const ridge = makeMesh(new THREE.BoxGeometry(0.024, 0.0025, 0.004), darkMetalMat);
    ridge.position.set(0, 0.0076, 0.008);
    kg.add(ridge);
    if (accentHex !== undefined) {
      const strip = makeMesh(
        new THREE.BoxGeometry(0.022, 0.0035, 0.006),
        track(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42, metalness: 0.08 }))
      );
      strip.position.set(0, 0.0074, -0.004);
      kg.add(strip);
    }
    return kg;
  };

  const playKeyMat = track(new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.44, metalness: 0.14 }));
  const stopKeyMat = track(new THREE.MeshStandardMaterial({ color: 0x4b5159, roughness: 0.38, metalness: 0.35 }));
  const ejectKeyMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3d38, roughness: 0.56, metalness: 0.16 }));
  const auxKeyMat = track(new THREE.MeshStandardMaterial({ color: 0x292d33, roughness: 0.52, metalness: 0.2 }));

  const btnPlay = buildTransportKey(-0.072, playKeyMat, 0xa82a23);
  const btnStop = buildTransportKey(-0.038, stopKeyMat, 0xd8d5ce);
  const btnEject = buildTransportKey(-0.004, ejectKeyMat, 0xc9a059);
  const btnRew = buildTransportKey(0.03, auxKeyMat);
  const btnFf = buildTransportKey(0.064, auxKeyMat);
  player.add(btnPlay, btnStop, btnEject, btnRew, btnFf);

  // Side hardware details (volume thumbwheel, jacks, strap lug, corner screws)
  const volWheel = makeMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.009, 16), brushedAlumMat);
  volWheel.position.set(0.114, 0.028, 0.022);
  player.add(volWheel);

  for (const jz of [-0.014, -0.038]) {
    const jack = makeMesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 12), brassMat);
    jack.rotation.z = Math.PI / 2;
    jack.position.set(0.115, 0.028, jz);
    player.add(jack);
    const hole = makeMesh(
      new THREE.CylinderGeometry(0.0024, 0.0024, 0.007, 10),
      track(new THREE.MeshBasicMaterial({ color: 0x050608 }))
    );
    hole.rotation.z = Math.PI / 2;
    hole.position.set(0.1152, 0.028, jz);
    player.add(hole);
  }

  const strapLug = makeMesh(new THREE.TorusGeometry(0.008, 0.0022, 8, 16), darkMetalMat);
  strapLug.rotation.x = Math.PI / 2;
  strapLug.position.set(-0.117, 0.026, -0.048);
  player.add(strapLug);

  for (const sx of [-0.104, 0.104]) {
    for (const sz of [-0.072, 0.072]) {
      const screw = makeMesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8), brushedAlumMat);
      screw.position.set(sx, 0.0512, sz);
      player.add(screw);
    }
  }

  // --- BOTH REALISTIC HANDS & WINTER SWEATER CUFFS HOLDING THE PLAYER NATURALLY ---
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc8a38d,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const nailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdcc2b2,
      roughness: 0.42,
      metalness: 0.04,
    })
  );
  const cuffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d232c,
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const buildHand = (side: -1 | 1): { group: THREE.Group; thumbPivot: THREE.Group } => {
    const hg = new THREE.Group();
    hg.position.set(side * 0.128, 0.014, 0.024);

    // Palm cupping the side wall of the cassette player
    const palm = makeMesh(new THREE.BoxGeometry(0.026, 0.042, 0.078), skinMat, 11);
    palm.position.set(side * 0.004, 0.002, 0.006);
    palm.rotation.z = side * 0.14;
    hg.add(palm);

    // Heel of palm rounding cleanly into wrist
    const palmBase = makeMesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat, 11);
    palmBase.scale.set(0.68, 0.92, 1.45);
    palmBase.position.set(side * 0.008, -0.008, 0.036);
    hg.add(palmBase);

    // 4 curled fingers wrapping underneath & cradling the lower chassis edge
    const fingerSpecs = [
      { z: -0.022, len: 0.054, rad: 0.0082 }, // index
      { z: -0.006, len: 0.058, rad: 0.0086 }, // middle
      { z: 0.011, len: 0.054, rad: 0.008 }, // ring
      { z: 0.027, len: 0.044, rad: 0.0072 }, // pinky
    ];
    for (const f of fingerSpecs) {
      const fGroup = new THREE.Group();
      fGroup.position.set(-side * 0.002, -0.012, f.z);
      // Proximal knuckle pad along side wall
      const knuckle = makeMesh(new THREE.SphereGeometry(f.rad, 10, 8), skinMat, 11);
      knuckle.position.set(side * 0.006, 0.016, 0);
      fGroup.add(knuckle);

      // Lower side wrap down toward underside
      const seg1 = makeMesh(new THREE.CapsuleGeometry(f.rad * 0.92, 0.022, 6, 10), skinMat, 11);
      seg1.position.set(side * 0.002, 0.003, 0);
      seg1.rotation.z = side * -0.22;
      fGroup.add(seg1);

      // Curled fingertip supporting bottom edge of player
      const seg2 = makeMesh(new THREE.CapsuleGeometry(f.rad * 0.85, f.len * 0.56, 6, 10), skinMat, 11);
      seg2.position.set(-side * 0.024, -0.01, 0);
      seg2.rotation.z = Math.PI / 2;
      fGroup.add(seg2);

      hg.add(fGroup);
    }

    // Articulated thumb resting naturally on top rim beside the faceplate
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(side * -0.002, 0.036, 0.024);

    const thumbProx = makeMesh(new THREE.CapsuleGeometry(0.0092, 0.024, 6, 10), skinMat, 11);
    thumbProx.rotation.z = side * 1.18;
    thumbProx.rotation.x = 0.25;
    thumbProx.position.set(-side * 0.014, 0.006, -0.006);
    thumbPivot.add(thumbProx);

    const thumbTip = makeMesh(new THREE.CapsuleGeometry(0.0082, 0.018, 6, 10), skinMat, 11);
    thumbTip.rotation.z = side * 1.44;
    thumbTip.rotation.y = side * -0.28;
    thumbTip.position.set(-side * 0.034, 0.008, -0.012);
    thumbPivot.add(thumbTip);

    // Subtle fingernail glint
    const nail = makeMesh(new THREE.BoxGeometry(0.01, 0.002, 0.009), nailMat, 11);
    nail.position.set(-side * 0.041, 0.0145, -0.013);
    nail.rotation.y = side * -0.28;
    thumbPivot.add(nail);

    hg.add(thumbPivot);

    // Wrist extending gently back/downward toward player's shoulders
    const wrist = makeMesh(new THREE.CylinderGeometry(0.026, 0.029, 0.09, 12), skinMat, 11);
    wrist.position.set(side * 0.022, -0.028, 0.096);
    wrist.rotation.x = Math.PI / 2 - 0.34;
    wrist.rotation.z = side * 0.24;
    hg.add(wrist);

    // Dark charcoal winter knit sweater cuff & forearm sleeve
    const cuff = makeMesh(new THREE.CylinderGeometry(0.036, 0.04, 0.042, 14), cuffMat, 11);
    cuff.position.set(side * 0.034, -0.045, 0.145);
    cuff.rotation.x = Math.PI / 2 - 0.34;
    cuff.rotation.z = side * 0.24;
    hg.add(cuff);

    const sleeve = makeMesh(new THREE.CylinderGeometry(0.04, 0.049, 0.24, 14), cuffMat, 11);
    sleeve.position.set(side * 0.068, -0.092, 0.27);
    sleeve.rotation.x = Math.PI / 2 - 0.34;
    sleeve.rotation.z = side * 0.24;
    hg.add(sleeve);

    return { group: hg, thumbPivot };
  };

  const leftHand = buildHand(-1);
  const rightHand = buildHand(1);
  root.add(leftHand.group, rightHand.group);

  // Subtle idle animation & transport updates
  const update: HeldCassettePlayerRig['update'] = (time, dt, opts) => {
    root.visible = opts.visible;
    if (!opts.visible) return;

    // Gentle living hand tremor / breathing
    const breath = Math.sin(time * 1.45) * 0.0018;
    const micro = Math.cos(time * 0.9) * 0.0014;
    player.position.y = breath;
    player.rotation.z = micro * 1.5;
    leftHand.group.position.y = 0.014 + breath * 0.95;
    rightHand.group.position.y = 0.014 + breath * 0.95;

    // Right thumb smoothly nudges toward transport keys when Play / Stop / Eject pressed
    const nudge = Math.sin(opts.keyNudgeAnim * Math.PI);
    rightHand.thumbPivot.position.x = THREE.MathUtils.damp(
      rightHand.thumbPivot.position.x,
      -0.002 - nudge * 0.055,
      14,
      dt
    );
    rightHand.thumbPivot.position.z = THREE.MathUtils.damp(
      rightHand.thumbPivot.position.z,
      0.024 + nudge * 0.026,
      14,
      dt
    );
    rightHand.thumbPivot.rotation.x = THREE.MathUtils.damp(
      rightHand.thumbPivot.rotation.x,
      nudge * 0.16,
      14,
      dt
    );

    // Inserted cassette visibility & smooth slide-in / eject lift animation
    cassetteGroup.visible = opts.cassetteInserted;
    const slideOffsetY = opts.insertAnim * 0.075;
    const slideOffsetZ = opts.insertAnim * -0.022;
    const targetCasY = opts.playerDoorOpen ? 0.052 + slideOffsetY : 0.0325;
    const targetCasZ = -0.02 + slideOffsetZ;
    cassetteGroup.position.y = THREE.MathUtils.damp(cassetteGroup.position.y, targetCasY, 10, dt);
    cassetteGroup.position.z = THREE.MathUtils.damp(cassetteGroup.position.z, targetCasZ, 10, dt);
    cassetteGroup.rotation.x = THREE.MathUtils.damp(
      cassetteGroup.rotation.x,
      opts.playerDoorOpen ? -0.42 : 0,
      9,
      dt
    );

    // Hinged smoked acrylic cassette door
    doorPivot.rotation.x = THREE.MathUtils.damp(
      doorPivot.rotation.x,
      opts.playerDoorOpen ? -0.85 : 0,
      9.5,
      dt
    );

    // Mechanical piano-key travel
    btnPlay.position.y = THREE.MathUtils.damp(
      btnPlay.position.y,
      opts.tapePlaying && opts.cassetteInserted && !opts.playerDoorOpen ? 0.0372 : 0.0445,
      16,
      dt
    );
    btnStop.position.y = THREE.MathUtils.damp(
      btnStop.position.y,
      opts.stopPressAnim > 0.01 ? 0.0372 : 0.0445,
      18,
      dt
    );
    btnEject.position.y = THREE.MathUtils.damp(
      btnEject.position.y,
      opts.playerDoorOpen || opts.ejectPressAnim > 0.01 ? 0.0372 : 0.0445,
      16,
      dt
    );

    // Spool rotation & LED glow
    if (opts.tapePlaying && opts.cassetteInserted && opts.tapeStage !== 3 && !opts.playerDoorOpen) {
      const speed = opts.tapeStage === 4 ? 2.4 : 3.2;
      spoolL.rotation.y -= dt * speed;
      spoolR.rotation.y -= dt * speed * 1.08;
      driveSpindleL.rotation.y -= dt * speed;
      driveSpindleR.rotation.y -= dt * speed * 1.08;
      deckLedMat.emissiveIntensity = 2.6;
      deckLedLight.intensity = THREE.MathUtils.damp(deckLedLight.intensity, 0.55, 8, dt);
    } else if (opts.tapePlaying && opts.cassetteInserted && opts.tapeStage === 3) {
      // Sudden interruption silence
      deckLedMat.emissiveIntensity = 0.45;
      deckLedLight.intensity = THREE.MathUtils.damp(deckLedLight.intensity, 0.1, 12, dt);
    } else {
      deckLedMat.emissiveIntensity = 0;
      deckLedLight.intensity = THREE.MathUtils.damp(deckLedLight.intensity, 0, 8, dt);
    }
  };

  return {
    root,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
