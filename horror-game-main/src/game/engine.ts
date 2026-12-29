import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audio';
import { BedroomSceneRig, buildBedroomScene } from './bedroomScene';
import { HeldCassettePlayerRig, buildHeldCassettePlayer } from './heldCassettePlayer';
import { buildProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CassetteStage,
  FollowMusicPhase,
  GameMode,
  HudSnapshot,
  StoryStage,
  TAPE_TIMELINE,
} from './types';

// Pre-allocated math helpers outside render loop (zero GC)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _ndcCenter = new THREE.Vector2(0, 0);
const _targetPos = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();
const _tiltQuat = new THREE.Quaternion();
const _lookTarget = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const PLAYER_EYE_H = 1.56;
const PLAYER_CROUCH_H = 1.12;
const PLAYER_RADIUS = 0.24;

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LastRecordingEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private rig: BedroomSceneRig;
  private heldPlayer: HeldCassettePlayerRig;
  private audio: HorrorAudioEngine;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;

  // Loop state
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private lastHudPush = 0;

  // Game & story state
  private mode: GameMode = 'title';
  private storyStage: StoryStage = 'drink_water';
  private act: 1 | 2 = 1;
  private clockText = '11:47';
  private lampOn = true;
  private holdingGlass = false;
  private glassDrinkAnim = 0; // 0 = rest, >0 = raising to drink
  private tableCheckTimer = 0;
  private sleepTimer = 0;
  private sleepFade = 0;
  private wakeClockSwapped = false;
  private tapePlaying = false;
  private tapeElapsed = 0;
  private tapeStage: CassetteStage = 0;
  private tapeFinished = false;
  private inventoryOpen = false;
  private selectedInventoryItem: 'player' | 'cassette' = 'player';
  private activeHotbarSlot: 0 | 1 | 2 | 3 = 0;
  private playerEquipped = false;
  private inspectingPlayer = false;
  private equipBlend = 0; // 0 = stowed in inventory, 1 = raised in both hands
  private inspectYaw = 0;
  private inspectPitch = 0;
  private stopPressAnim = 0;
  private ejectPressAnim = 0;
  private insertAnim = 0;
  private keyNudgeAnim = 0;
  private lastCounterVal = -1;
  private hasCassetteItem = false;
  private cassetteInserted = false;
  private doorAutoCloseTimer = 0;
  private playerDoorOpen = false;
  private playerStopped = false;
  private endRevealUnlocked = false;
  private endingModalShown = false;
  private followPhase: FollowMusicPhase = 'none';
  private followTimer = 0;
  private arrivedHoldTimer = 0;
  private bedroomDoorOpen = false;
  private bedroomDoorBlend = 0;
  private musicProximity = 0;
  private hallwayCreakPlayed = false;
  private reactionSubtitle: string | null = null;
  private frostVignette = 0;
  private curtainPeeked = false;
  private waterLevel = 1.0;

  // Player state
  private playerPos = new THREE.Vector3(-0.32, PLAYER_EYE_H, -1.28);
  private playerYaw = 1.24; // facing slightly left-north toward window & bedside table
  private playerPitch = -0.14;
  private walkBob = 0;
  private stepAccum = 0;
  private currentCrouch = PLAYER_EYE_H;
  private targetFov = 58;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private pointerLockPending = false;
  private lastPointerUnlockTime = -Infinity;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hovered: { id: string; label: string; action: string } | null = null;
  private lastRaycast = 0;

  // Transient UI text
  private monologue: string | null = null;
  private monologueTimer = 0;
  private inspectLabel: { title: string; body: string } | null = null;
  private inspectTimer = 0;

  // Bound event listeners
  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: () => void;
  private boundPointerLockChange: () => void;
  private boundPointerLockError: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    // Keep reflections subtle so moody night shadows dominate while metal & glass catch crisp glints
    this.scene.environmentIntensity = 0.24;
    pmremGenerator.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.05, 85);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = buildProceduralTextures(maxAniso);
    this.rig = buildBedroomScene(this.scene, this.textures, this.isSoftwareGl);
    this.heldPlayer = buildHeldCassettePlayer(this.textures, this.isSoftwareGl);
    this.scene.add(this.heldPlayer.root);
    this.audio = new HorrorAudioEngine();
    this.raycaster.far = 3.2;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.boundResize = this.handleResize.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = () => {
      this.keys.clear();
      this.isDraggingLook = false;
    };
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerUp = () => {
      this.isDraggingLook = false;
    };
    this.boundPointerLockChange = this.handlePointerLockChange.bind(this);
    this.boundPointerLockError = () => {
      this.pointerLockPending = false;
      this.lastPointerUnlockTime = performance.now();
    };
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    document.addEventListener('pointerlockerror', this.boundPointerLockError);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.pushHud(true);
    this.scheduleNextFrame();
  }

  public startNewGame() {
    this.audio.unlock();
    this.audio.stopCassettePlayback();
    this.audio.stopReactionDialogue();
    this.audio.stopOutsideMusic();
    this.audio.setColdAtmosphere(0);

    // Reset story & world state
    this.mode = 'playing';
    this.storyStage = 'drink_water';
    this.act = 1;
    this.clockText = '11:47';
    this.textures.updateClock('11:47');
    this.textures.updateJournal(false);

    this.lampOn = true;
    this.holdingGlass = false;
    this.glassDrinkAnim = 0;
    this.tableCheckTimer = 0;
    this.sleepTimer = 0;
    this.sleepFade = 0;
    this.wakeClockSwapped = false;
    this.tapePlaying = false;
    this.tapeElapsed = 0;
    this.tapeStage = 0;
    this.tapeFinished = false;
    this.inventoryOpen = false;
    this.selectedInventoryItem = 'player';
    this.activeHotbarSlot = 0;
    this.playerEquipped = false;
    this.inspectingPlayer = false;
    this.equipBlend = 0;
    this.inspectYaw = 0;
    this.inspectPitch = 0;
    this.stopPressAnim = 0;
    this.ejectPressAnim = 0;
    this.insertAnim = 0;
    this.keyNudgeAnim = 0;
    this.lastCounterVal = -1;
    this.textures.updateTapeCounter(0);
    this.heldPlayer.root.visible = false;
    this.hasCassetteItem = false;
    this.cassetteInserted = false;
    this.doorAutoCloseTimer = 0;
    this.playerDoorOpen = false;
    this.playerStopped = false;
    this.endRevealUnlocked = false;
    this.endingModalShown = false;
    this.followPhase = 'none';
    this.followTimer = 0;
    this.arrivedHoldTimer = 0;
    this.bedroomDoorOpen = false;
    this.bedroomDoorBlend = 0;
    this.musicProximity = 0;
    this.hallwayCreakPlayed = false;
    this.reactionSubtitle = null;
    this.rig.bedroomDoorPivot.rotation.y = 0;
    this.frostVignette = 0;
    this.curtainPeeked = false;
    this.waterLevel = 1.0;

    // Reset objects
    this.rig.waterGlassGroup.position.copy(this.rig.waterGlassHomePos);
    this.rig.waterGlassGroup.rotation.set(0, 0, 0);
    this.rig.waterGlassGroup.visible = true;
    this.rig.waterLiquidMesh.scale.y = 1.0;
    this.rig.waterLiquidMesh.position.y = 0.07;
    this.rig.waterMeniscusMesh.position.y = 0.114;
    this.rig.cassetteGroup.visible = false;
    this.rig.cassetteGroup.position.copy(this.rig.cassetteHomePos);
    this.rig.cassetteGroup.rotation.set(0, this.rig.cassetteHomeRotY, 0);

    // Spawn player beside the bed facing the bedside table & winter window
    this.playerPos.set(-0.34, PLAYER_EYE_H, -1.05);
    this.currentCrouch = PLAYER_EYE_H;
    this.playerYaw = 1.28;
    this.playerPitch = -0.18;
    this.targetFov = 58;

    this.setMonologue('The house is quiet tonight. I should drink some water before sleeping.', 4.6);
    this.requestPointerLockSafe();
    this.pushHud(true);
  }

  public resumeGame() {
    if (this.mode !== 'paused') return;
    this.audio.unlock();
    this.mode = 'playing';
    this.requestPointerLockSafe();
    this.pushHud(true);
  }

  public continueExploring() {
    this.mode = 'playing';
    this.requestPointerLockSafe();
    this.pushHud(true);
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHud(true);
  }

  public triggerInteract() {
    if (this.mode !== 'playing' || this.inventoryOpen) return;
    this.audio.unlock();
    if (!this.hovered) return;
    this.handleInteraction(this.hovered.id);
  }

  public toggleInventory(force?: boolean) {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    const next = force !== undefined ? force : !this.inventoryOpen;
    if (next === this.inventoryOpen) return;
    this.inventoryOpen = next;
    this.keys.clear();
    this.isDraggingLook = false;
    this.audio.playHandlingTick();
    if (next) {
      this.releasePointerLockSafe();
    } else {
      this.requestPointerLockSafe();
    }
    this.pushHud(true);
  }

  public selectInventoryItem(item: 'player' | 'cassette') {
    if (item === 'cassette' && !this.hasCassetteItem) return;
    this.selectedInventoryItem = item;
    this.audio.playHandlingTick();
    this.pushHud(true);
  }

  public selectHotbarSlot(slot: 1 | 2 | 3) {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    this.activeHotbarSlot = slot;
    if (slot === 1) {
      // Slot 1 always contains the cassette player -> equip naturally in both hands
      this.equipPlayer(true);
    } else {
      // Selecting Slot 2 or Slot 3 puts the cassette player away back into the inventory
      if (this.playerEquipped) {
        this.playerEquipped = false;
        this.inspectingPlayer = false;
        this.inspectYaw = 0;
        this.inspectPitch = 0;
      }
      if (slot === 2 && this.hasCassetteItem && !this.cassetteInserted) {
        this.selectedInventoryItem = 'cassette';
      }
      this.audio.playHandlingTick();
      this.pushHud(true);
    }
  }

  public equipPlayer(closeInventory = true) {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    this.activeHotbarSlot = 1;
    this.playerEquipped = true;
    this.inspectingPlayer = false;
    this.inspectYaw = 0;
    this.inspectPitch = 0;
    this.selectedInventoryItem = 'player';
    this.audio.playHandlingTick();
    if (closeInventory && this.inventoryOpen) {
      this.inventoryOpen = false;
      this.keys.clear();
      this.isDraggingLook = false;
      this.requestPointerLockSafe();
    }
    if (!this.cassetteInserted && !this.tapePlaying && !this.tapeFinished) {
      this.setMonologue(
        this.hasCassetteItem
          ? 'Holding the cassette player. Press R or click Insert Tape to load the mysterious cassette.'
          : 'My old 1980s cassette player. The compartment is empty.',
        4.0
      );
    }
    this.pushHud(true);
  }

  public stowPlayer() {
    if (!this.playerEquipped && this.activeHotbarSlot !== 1) return;
    this.activeHotbarSlot = 0;
    this.playerEquipped = false;
    this.inspectingPlayer = false;
    this.inspectYaw = 0;
    this.inspectPitch = 0;
    this.audio.playHandlingTick();
    this.pushHud(true);
  }

  public toggleInspectPlayer() {
    if (!this.playerEquipped) return;
    this.inspectingPlayer = !this.inspectingPlayer;
    if (!this.inspectingPlayer) {
      this.inspectYaw = 0;
      this.inspectPitch = 0;
    }
    this.audio.playHandlingTick();
    this.pushHud(true);
  }

  public pickUpCassette() {
    if (this.act !== 2 || this.hasCassetteItem) return;
    this.hasCassetteItem = true;
    this.rig.cassetteGroup.visible = false;
    this.hovered = null;
    this.audio.playHandlingTick();
    this.setInspectLabel(
      'THE LAST RECORDING — SIDE A',
      'Added to your inventory. Open Inventory (I or Tab) to hold your cassette player and insert the tape.',
      5.0
    );
    this.setMonologue(
      'I picked up the cassette. Open Inventory (I or Tab) to hold my cassette player.',
      4.8
    );
    this.pushHud(true);
  }

  public insertCassette() {
    if (!this.hasCassetteItem || this.cassetteInserted) return;
    // Automatically raise the player into both hands if inserting from inventory while stowed
    if (!this.playerEquipped) {
      this.playerEquipped = true;
      this.inspectingPlayer = false;
      this.inspectYaw = 0;
      this.inspectPitch = 0;
    }
    this.activeHotbarSlot = 1;
    if (this.inventoryOpen) {
      this.inventoryOpen = false;
      this.keys.clear();
      this.isDraggingLook = false;
      this.requestPointerLockSafe();
    }
    this.cassetteInserted = true;
    this.selectedInventoryItem = 'player';
    this.playerDoorOpen = true;
    this.insertAnim = 1.0;
    this.keyNudgeAnim = 0.85;
    this.doorAutoCloseTimer = 0.72;
    this.audio.playEjectClunk(true);
    this.setMonologue('The cassette slides into the bay. Press Play (P) to listen.', 4.0);
    this.pushHud(true);
  }

  public removeCassette() {
    if (!this.cassetteInserted || !this.playerDoorOpen) return;
    this.cassetteInserted = false;
    this.playerStopped = false;
    this.audio.playHandlingTick();
    this.setMonologue('Removed the cassette and placed it back in your inventory.', 3.2);
    this.pushHud(true);
  }

  public playerPlay() {
    this.audio.unlock();
    this.keyNudgeAnim = 1.0;
    if (!this.cassetteInserted) {
      this.audio.playCassetteClick(false);
      if (this.hasCassetteItem) {
        this.setMonologue('The compartment is empty. Insert the cassette (R) first.', 3.6);
      } else if (this.act === 1) {
        this.setMonologue('Empty. I threw all my tapes out years ago.', 3.6);
      } else {
        this.setMonologue('The cassette player is empty. I need the tape from my bedside table.', 4.0);
      }
      return;
    }

    if (this.playerDoorOpen) {
      this.playerDoorOpen = false;
      this.doorAutoCloseTimer = 0;
      this.audio.playEjectClunk(false);
    }
    if (this.tapePlaying) return;

    if (this.tapeFinished) {
      // Allow replaying the finished tape from the beginning
      this.tapeFinished = false;
      this.tapeElapsed = 0;
      this.lastCounterVal = -1;
      this.textures.updateTapeCounter(0);
    }

    this.playerStopped = false;
    this.tapePlaying = true;
    this.storyStage = 'tape_playing';
    const offset = this.tapeElapsed;
    if (offset >= 19.0) this.tapeStage = 4;
    else if (offset >= 17.8) this.tapeStage = 3;
    else if (offset >= 8.0) this.tapeStage = 2;
    else this.tapeStage = 1;

    if (offset < 0.5) {
      this.setMonologue('The spools begin turning…', 3.4);
    } else {
      this.setMonologue('The spools begin turning again…', 2.4);
    }
    this.audio.startCassettePlayback(offset);
    this.pushHud(true);
  }

  public playerStop() {
    this.audio.unlock();
    this.stopPressAnim = 0.24;
    this.keyNudgeAnim = 1.0;
    this.audio.playCassetteClick(this.cassetteInserted);
    if (!this.cassetteInserted || !this.tapePlaying) return;
    this.tapePlaying = false;
    this.playerStopped = true;
    this.audio.stopCassettePlayback();
    this.targetFov = 58;
    if (!this.lampOn && this.tapeStage === 3) {
      this.lampOn = true;
    }
    this.setMonologue('Stopped. The tape holds its place inside the window.', 3.2);
    this.pushHud(true);
  }

  public playerEject() {
    this.audio.unlock();
    this.ejectPressAnim = 0.24;
    this.keyNudgeAnim = 1.0;
    this.doorAutoCloseTimer = 0;
    if (!this.playerDoorOpen) {
      if (this.tapePlaying) {
        this.tapePlaying = false;
        this.playerStopped = true;
        this.audio.stopCassettePlayback();
        this.targetFov = 58;
      }
      this.playerDoorOpen = true;
      this.audio.playEjectClunk(true);
    } else {
      this.playerDoorOpen = false;
      this.audio.playEjectClunk(false);
    }
    this.pushHud(true);
  }

  private requestPointerLockSafe() {
    if (this.disposed || this.mode !== 'playing') return;
    if (this.pointerLocked || this.pointerLockPending) return;
    // Browsers enforce a ~1.25s cooldown after exiting pointer lock
    if (performance.now() - this.lastPointerUnlockTime < 1500) return;

    const el = this.renderer.domElement;
    if (typeof el.requestPointerLock !== 'function') return;

    try {
      this.pointerLockPending = true;
      const result = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            this.pointerLockPending = false;
          })
          .catch(() => {
            this.pointerLockPending = false;
            this.lastPointerUnlockTime = performance.now();
          });
      } else {
        this.pointerLockPending = false;
      }
    } catch {
      this.pointerLockPending = false;
      this.lastPointerUnlockTime = performance.now();
      // Fallback drag-to-look remains active if sandbox restricts pointer lock
    }
  }

  private releasePointerLockSafe() {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        this.lastPointerUnlockTime = performance.now();
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
  }

  private handlePointerLockChange() {
    const nowLocked = document.pointerLockElement === this.renderer.domElement;
    this.pointerLockPending = false;
    if (this.pointerLocked && !nowLocked) {
      this.lastPointerUnlockTime = performance.now();
    }
    this.pointerLocked = nowLocked;
    this.pushHud(true);
  }

  private handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (this.mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startNewGame();
      }
      return;
    }

    if (e.code === 'Escape') {
      if (this.mode === 'playing' && this.inventoryOpen) {
        this.toggleInventory(false);
      } else if (this.mode === 'playing') {
        this.mode = 'paused';
        this.keys.clear();
        this.releasePointerLockSafe();
        this.pushHud(true);
      } else if (this.mode === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.mode !== 'playing') return;

    if ((e.code === 'KeyI' || e.code === 'Tab') && !e.repeat) {
      e.preventDefault();
      this.toggleInventory();
      return;
    }

    if (this.inventoryOpen) return;

    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (e.code === 'KeyE' && !e.repeat) {
      this.triggerInteract();
    }

    // Hotbar slot selection: 1, 2, 3 (Roblox-style)
    if (!e.repeat) {
      if (e.code === 'Digit1') {
        this.selectHotbarSlot(1);
        return;
      } else if (e.code === 'Digit2') {
        this.selectHotbarSlot(2);
        return;
      } else if (e.code === 'Digit3') {
        this.selectHotbarSlot(3);
        return;
      }
    }

    // Held cassette player transport shortcuts (non-conflicting with hotbar 1/2/3)
    if (this.playerEquipped && !e.repeat) {
      if (e.code === 'KeyP') {
        this.playerPlay();
      } else if (e.code === 'KeyX') {
        this.playerStop();
      } else if (e.code === 'KeyQ') {
        this.playerEject();
      } else if (e.code === 'KeyR' && this.hasCassetteItem && !this.cassetteInserted) {
        this.insertCassette();
      } else if (e.code === 'KeyF') {
        this.toggleInspectPlayer();
      } else if (e.code === 'KeyG') {
        this.stowPlayer();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent) {
    if (this.mode !== 'playing' || this.inventoryOpen) return;
    if (this.inspectingPlayer && this.playerEquipped) {
      if (this.pointerLocked) {
        this.inspectYaw += e.movementX * 0.008;
        this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + e.movementY * 0.008, -1.05, 1.05);
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.inspectYaw += dx * 0.01;
        this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * 0.01, -1.05, 1.05);
      }
      return;
    }
    if (this.pointerLocked) {
      const sens = 0.0022;
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * sens, -1.28, 1.24);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * 0.0042;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * 0.0042, -1.28, 1.24);
    }
  }

  private handlePointerDown(e: PointerEvent) {
    if (this.mode !== 'playing' || this.inventoryOpen) return;
    this.audio.unlock();
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (!this.pointerLocked) {
      this.isDraggingLook = true;
      this.requestPointerLockSafe();
    }

    // Left-click also interacts if hovering an interactable while locked
    if (this.pointerLocked && e.button === 0 && this.hovered) {
      this.handleInteraction(this.hovered.id);
    }
  }

  private setMonologue(text: string, duration = 4.2) {
    this.monologue = text;
    this.monologueTimer = duration;
    this.pushHud(true);
  }

  private setInspectLabel(title: string, body: string, duration = 4.0) {
    this.inspectLabel = { title, body };
    this.inspectTimer = duration;
    this.pushHud(true);
  }

  private getObjectiveText(): string {
    switch (this.storyStage) {
      case 'drink_water':
        return 'Drink the glass of water on your bedside table';
      case 'place_glass':
        return 'Set the glass back down on the bedside table';
      case 'check_table':
        return 'Check the bedside table carefully';
      case 'go_to_sleep':
        return 'Go to sleep in your bed';
      case 'wake_up':
      case 'listen_cassette':
        if (!this.hasCassetteItem) {
          return 'Pick up the mysterious cassette on the bedside table';
        }
        if (!this.playerEquipped && !this.cassetteInserted) {
          return 'Press 1 to hold your cassette player';
        }
        if (!this.cassetteInserted) {
          return 'Insert the cassette into the player in your hands (R)';
        }
        return 'Press Play on the cassette player (P)';
      case 'tape_playing':
        return 'Listen to the recording';
      case 'aftermath':
        if (this.followPhase === 'react_voice' || this.followPhase === 'pause_silence') {
          return '…';
        }
        if (this.followPhase === 'hear_music' || this.followPhase === 'walk_to_door') {
          return 'Follow the music to your bedroom door';
        }
        if (this.followPhase === 'walk_hallway') {
          return 'Slowly follow the music down the hallway';
        }
        if (this.followPhase === 'arrived_parents') {
          return 'Outside your parents\' bedroom';
        }
        return 'Find where the faint music is coming from';
    }
  }

  private getInteractableMeta(id: string): { id: string; label: string; action: string } | null {
    switch (id) {
      case 'water_glass':
        if (this.storyStage === 'drink_water' && !this.holdingGlass) {
          return { id, label: 'Glass of water', action: 'Drink water' };
        }
        if (this.holdingGlass) {
          return { id, label: 'Glass of water', action: 'Place down' };
        }
        return { id, label: 'Glass of water', action: 'Examine' };
      case 'table_surface':
        if (this.holdingGlass && this.storyStage === 'place_glass') {
          return { id, label: 'Bedside table', action: 'Set glass down' };
        }
        if (this.storyStage === 'check_table') {
          return { id, label: 'Bedside table', action: 'Check surface carefully' };
        }
        if (this.act === 2 && this.storyStage === 'listen_cassette' && !this.hasCassetteItem) {
          return { id, label: 'Bedside table', action: 'Look closer' };
        }
        return null;
      case 'loose_cassette':
        if (this.act === 2 && !this.hasCassetteItem) {
          return { id, label: 'Mysterious cassette', action: 'Pick up cassette' };
        }
        return null;
      case 'bed':
        if (this.storyStage === 'go_to_sleep') {
          return { id, label: 'Bed', action: 'Go to sleep' };
        }
        if (this.act === 1) {
          return { id, label: 'Bed', action: 'Sleep' };
        }
        return { id, label: 'Bed', action: 'Examine' };
      case 'lamp':
        return { id, label: 'Bedside lamp', action: this.lampOn ? 'Turn off' : 'Turn on' };
      case 'clock':
        return { id, label: 'Alarm clock', action: `Check time (${this.clockText})` };
      case 'window':
        return { id, label: 'Window', action: 'Look outside' };
      case 'curtains':
        return { id, label: 'Curtains', action: this.curtainPeeked ? 'Adjust' : 'Part slightly' };
      case 'door':
        if (this.endRevealUnlocked && this.followPhase !== 'react_voice' && this.followPhase !== 'pause_silence') {
          return {
            id,
            label: 'Bedroom door',
            action: this.bedroomDoorOpen ? 'Close door' : 'Open door',
          };
        }
        return { id, label: 'Bedroom door', action: 'Check lock' };
      case 'parents_door':
        return { id, label: 'Parents\' bedroom', action: 'Listen at the door' };
      case 'wardrobe':
        return { id, label: 'Wardrobe', action: 'Examine' };
      case 'journal':
        return { id, label: 'Journal', action: 'Read entry' };
      case 'mother_photo':
        return { id, label: 'Framed photograph', action: 'Inspect photo' };
      case 'mirror':
        return { id, label: 'Wall mirror', action: 'Look in mirror' };
      case 'radiator':
        return { id, label: 'Radiator', action: 'Feel warmth' };
      default:
        return null;
    }
  }

  private handleInteraction(id: string) {
    switch (id) {
      case 'water_glass':
        if (this.storyStage === 'drink_water' && !this.holdingGlass) {
          this.holdingGlass = true;
          this.glassDrinkAnim = 1.0;
          this.audio.playGlassClink(false);
          this.audio.playDrinkWater();
          this.waterLevel = 0.52;
          this.rig.waterLiquidMesh.scale.y = 0.52;
          this.rig.waterLiquidMesh.position.y = 0.049;
          this.rig.waterMeniscusMesh.position.y = 0.072;
          this.storyStage = 'place_glass';
          this.setMonologue('Cold, metallic tap water. Better set the glass back down.', 3.8);
        } else if (this.holdingGlass) {
          this.placeGlassDown();
        } else if (this.act === 2) {
          this.audio.playGlassClink(false);
          this.setMonologue('The water is rippling slightly… even though the room is completely still.', 4.4);
        } else {
          this.audio.playGlassClink(false);
          this.setMonologue('Just a half-empty glass of cold winter water.', 3.2);
        }
        break;

      case 'table_surface':
        if (this.holdingGlass && this.storyStage === 'place_glass') {
          this.placeGlassDown();
        } else if (this.storyStage === 'check_table') {
          this.tableCheckTimer = 2.6;
          this.storyStage = 'go_to_sleep';
          this.setInspectLabel(
            'BEDSIDE TABLE — 11:47 PM',
            'You scan the bare walnut wood carefully. Only the lamp, the clock, and your glass of water. Nothing else is here.',
            4.6
          );
          this.setMonologue('Nothing else on the table. Just bare wood. Time to get some sleep.', 4.5);
        } else if (this.act === 2 && !this.hasCassetteItem) {
          this.setMonologue('The loose cassette wasn’t there when I fell asleep. I checked this exact spot.', 4.4);
        }
        break;

      case 'loose_cassette':
        if (this.act === 2) {
          this.pickUpCassette();
        }
        break;

      case 'bed':
        if (this.storyStage === 'go_to_sleep') {
          this.beginSleepTransition();
        } else if (this.storyStage === 'drink_water') {
          this.setMonologue('I should drink some water first before lying down.', 3.4);
        } else if (this.storyStage === 'place_glass') {
          this.setMonologue('I am still holding the water glass.', 3.0);
        } else if (this.storyStage === 'check_table') {
          this.setMonologue('Let me glance at the bedside table first.', 3.2);
        } else {
          this.setMonologue('I cannot go back to sleep. Not after seeing that on the table.', 4.0);
        }
        break;

      case 'lamp':
        if (this.tapeStage === 3) {
          this.audio.playLampSwitch();
          this.setMonologue('The switch clicks… nothing happens.', 3.2);
        } else {
          this.lampOn = !this.lampOn;
          this.audio.playLampSwitch();
          this.pushHud(true);
        }
        break;

      case 'clock':
        if (this.act === 1) {
          this.setMonologue('11:47 PM. Still a long winter night ahead.', 3.2);
        } else {
          this.setMonologue('03:17 AM. The red digits feel far too bright in the dark.', 3.8);
        }
        break;

      case 'window':
        if (this.act === 1) {
          this.setMonologue('Heavy snow drifting through the pines. Quiet and sealed against the frost.', 4.0);
        } else if (this.endRevealUnlocked) {
          this.setInspectLabel(
            'WINDOW — 03:17 AM',
            'Drawn in the frost: 03:17. Beyond the dark pines, a faint amber light glows — and the same winter song drifts across the snow.',
            5.6
          );
        } else if (this.tapeStage >= 3) {
          this.setMonologue('The snow outside looks almost frozen in the air.', 3.8);
        } else {
          this.setMonologue('The storm thickened while I slept. The pines look closer than before.', 4.2);
        }
        break;

      case 'curtains':
        this.curtainPeeked = !this.curtainPeeked;
        this.audio.playCurtainRustle();
        this.setMonologue('A cold draft slips through the seams along the frame.', 3.2);
        break;

      case 'door':
        if (this.endRevealUnlocked && this.followPhase !== 'react_voice' && this.followPhase !== 'pause_silence') {
          this.bedroomDoorOpen = !this.bedroomDoorOpen;
          if (this.bedroomDoorOpen) {
            this.audio.playDoorOpenCreak();
            if (this.followPhase === 'hear_music' || this.followPhase === 'walk_to_door') {
              this.followPhase = 'walk_hallway';
              this.setMonologue('The song is clearer down the hall… coming from my parents\' room.', 4.6);
            }
          } else {
            this.audio.playCassetteClick(true);
          }
          this.pushHud(true);
        } else {
          this.audio.playLockedDoor();
          if (this.act === 1) {
            this.setMonologue('Deadbolt is thrown from the inside. Everything is locked tight.', 3.8);
          } else {
            this.setMonologue('Still bolted from the inside. Nobody could have walked in while I slept.', 4.6);
          }
        }
        break;

      case 'parents_door':
        this.audio.playHandlingTick();
        this.setMonologue('The brass handle is ice cold. The winter song is playing softly inside their room.', 4.8);
        break;

      case 'wardrobe':
        if (this.act === 1) {
          this.setMonologue('Just my winter coats. Both doors are shut.', 3.2);
        } else {
          this.setMonologue('The left door is slightly ajar. I am sure I left it closed.', 4.0);
        }
        break;

      case 'journal':
        if (this.endRevealUnlocked) {
          this.setInspectLabel(
            'JOURNAL — 03:17 AM · MOTHER',
            '"Her winter song is playing outside again. She went looking for it in 1998. Do not leave the light until you know where it is coming from."',
            6.2
          );
        } else {
          this.setInspectLabel(
            'JOURNAL — DEC 28',
            '"Storm rolled in early. Checked the locks twice. House feels quieter than usual tonight."',
            4.6
          );
        }
        break;

      case 'mother_photo':
        if (this.endRevealUnlocked) {
          this.setInspectLabel(
            'WINTER, 1998 — MOTHER',
            'The last photo taken before she vanished into the pines. She always hummed that winter song when the snow fell.',
            5.8
          );
        } else {
          this.setInspectLabel(
            'WINTER, 1998',
            'My mother and me outside the cabin. I haven’t moved this frame in years.',
            4.4
          );
        }
        break;

      case 'mirror':
        if (this.act === 1) {
          this.setMonologue('Tired eyes staring back through the cold blue glass.', 3.6);
        } else if (this.tapeStage >= 3) {
          this.setMonologue('The silvered glass looks darker than the rest of the room.', 3.8);
        } else {
          this.setMonologue('My reflection looks pale in the moonlight.', 3.4);
        }
        break;

      case 'radiator':
        this.setMonologue(
          this.act === 1
            ? 'Barely humming. Enough to keep the frost off the floorboards.'
            : 'The iron feels cold now. The heat cut out while I was asleep.',
          3.6
        );
        break;
    }
  }

  private placeGlassDown() {
    this.holdingGlass = false;
    this.glassDrinkAnim = 0;
    this.rig.waterGlassGroup.visible = true;
    this.rig.waterGlassGroup.position.copy(this.rig.waterGlassHomePos);
    this.rig.waterGlassGroup.rotation.set(0, 0, 0);
    this.audio.playGlassClink(false);
    if (this.storyStage === 'place_glass') {
      this.storyStage = 'check_table';
      this.setMonologue('Let me check the bedside table before I turn in.', 3.6);
    }
    this.pushHud(true);
  }

  private beginSleepTransition() {
    this.mode = 'sleeping';
    this.sleepTimer = 0;
    this.wakeClockSwapped = false;
    this.keys.clear();
    this.audio.playCurtainRustle();
    this.setMonologue('You lie down, listening to the winter wind slow to a hush…', 3.2);
    this.pushHud(true);
  }

  private startCassetteSequence() {
    this.playerPlay();
  }

  private updateSleepSequence(dt: number) {
    this.sleepTimer += dt;
    if (this.sleepTimer < 1.6) {
      // Closing eyelids, settling toward pillow
      const t = this.sleepTimer / 1.6;
      this.sleepFade = THREE.MathUtils.smoothstep(t, 0, 1);
      this.playerPitch = THREE.MathUtils.damp(this.playerPitch, -0.35, 3, dt);
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, 1.15, 2.2, dt);
      this.lampOn = this.sleepTimer < 1.1;
    } else if (this.sleepTimer < 4.5) {
      // Dark stillness — swap world to Act II (03:17 AM)
      this.sleepFade = 1;
      if (!this.wakeClockSwapped && this.sleepTimer >= 2.6) {
        this.wakeClockSwapped = true;
        this.act = 2;
        this.clockText = '03:17';
        this.textures.updateClock('03:17');
        this.audio.setColdAtmosphere(0.85);
        this.audio.playCassetteClick(false); // faint eerie click in the dark!
        // Reveal mysterious cassette right on the bare spot!
        this.rig.cassetteGroup.visible = true;
        // Shift glass subtly & refill? No, make it slightly displaced so something feels OFF
        this.rig.waterGlassGroup.position.set(
          this.rig.waterGlassHomePos.x - 0.025,
          this.rig.waterGlassHomePos.y,
          this.rig.waterGlassHomePos.z + 0.02
        );
        this.lampOn = true;
        // Position player sitting up by edge of bed facing the nightstand directly!
        this.playerPos.set(-0.88, PLAYER_EYE_H - 0.14, -1.04);
        this.playerYaw = 1.2;
        this.playerPitch = -0.36;
      }
      if (this.sleepTimer > 3.2 && this.sleepTimer < 4.4) {
        this.clockText = '03:17';
      }
    } else if (this.sleepTimer < 6.4) {
      // Eyelids slowly open at 03:17 AM
      const t = (this.sleepTimer - 4.5) / 1.9;
      this.sleepFade = 1 - THREE.MathUtils.smoothstep(t, 0, 1);
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, PLAYER_EYE_H, 2.2, dt);
    } else {
      this.sleepFade = 0;
      this.mode = 'playing';
      this.storyStage = 'listen_cassette';
      this.setMonologue(
        '03:17 AM. Something is sitting on the bedside table. It was not there before.',
        5.2
      );
      this.pushHud(true);
    }
  }

  private updateTapeSequence(dt: number) {
    if (!this.tapePlaying) return;
    const duration = this.audio.getCassetteDuration();
    const mediaTime = this.audio.getCassetteCurrentTime();
    if (this.audio.isCassettePlaying() && mediaTime > 0) {
      this.tapeElapsed = Math.min(mediaTime, duration);
    } else if (!this.audio.isCassetteEnded()) {
      this.tapeElapsed = Math.min(this.tapeElapsed + dt, duration);
    }

    // Update analog 3-digit counter on the held 3D player when integer ticks
    const cVal = Math.floor(this.tapeElapsed * 1.35);
    if (cVal !== this.lastCounterVal) {
      this.lastCounterVal = cVal;
      this.textures.updateTapeCounter(this.tapeElapsed);
    }

    // Determine active stage locked to the uploaded MP3 (1=Music, 2=Hidden Voice, 3=Cut/Static, 4=Warning)
    let activeStage: CassetteStage = 1;
    if (this.tapeElapsed >= 19.0) activeStage = 4;
    else if (this.tapeElapsed >= 17.8) activeStage = 3;
    else if (this.tapeElapsed >= 8.0) activeStage = 2;
    else activeStage = 1;

    this.tapeStage = activeStage;

    // Subtle visual tension ramp (NO cheap jumpscares!)
    if (activeStage === 2) {
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.25, 0.5, dt);
      this.targetFov = 56;
    } else if (activeStage === 3) {
      // Abrupt tape cut — warm lamp drops dark for a beat!
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.65, 2.2, dt);
      this.lampOn = false;
      this.targetFov = 53;
    } else if (activeStage === 4) {
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.85, 0.8, dt);
      this.targetFov = 51;
    }

    // End of cassette -> Immediately trigger protagonist reaction dialogue (live in scene!)
    if (this.audio.isCassetteEnded() || this.tapeElapsed >= duration) {
      this.tapeElapsed = duration;
      this.tapePlaying = false;
      this.tapeFinished = true;
      this.tapeStage = 5;
      this.storyStage = 'aftermath';
      this.endRevealUnlocked = true;
      this.textures.updateJournal(true);
      this.targetFov = 56;
      this.lampOn = true; // Dim warm light returns softly
      this.inventoryOpen = false;
      this.inspectingPlayer = false;
      this.followPhase = 'react_voice';
      this.followTimer = 0;
      this.reactionSubtitle = '"Wait... that\'s my voice."';
      this.audio.playReactionDialogue();
      this.pushHud(true);
    }
  }

  private updateFollowMusicSequence(dt: number) {
    if (this.followPhase === 'none') return;

    // Smooth door hinge blend matches visual bedroomDoorPivot rotation
    this.bedroomDoorBlend = THREE.MathUtils.damp(
      this.bedroomDoorBlend,
      this.bedroomDoorOpen ? 1 : 0,
      2.8,
      dt
    );

    if (this.followPhase === 'react_voice') {
      this.followTimer += dt;
      const t = this.audio.isReactionPlaying()
        ? Math.max(this.followTimer, this.audio.getReactionCurrentTime())
        : this.followTimer;
      const nextLine =
        t < 2.25
          ? '"Wait... that\'s my voice."'
          : '"I don\'t remember recording any of that..."';
      if (nextLine !== this.reactionSubtitle) {
        this.reactionSubtitle = nextLine;
        this.pushHud(true);
      }
      if (this.audio.isReactionEnded() || this.followTimer >= 5.55) {
        this.reactionSubtitle = null;
        this.followPhase = 'pause_silence';
        this.followTimer = 0;
        this.audio.setColdAtmosphere(0.95);
        this.pushHud(true);
      }
      return;
    }

    if (this.followPhase === 'pause_silence') {
      this.followTimer += dt;
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.35, 1.0, dt);
      if (this.followTimer >= 1.95) {
        this.followPhase = 'hear_music';
        this.followTimer = 0;
        this.audio.startOutsideMusic();
        this.setMonologue('Wait… that song. It’s playing somewhere outside my room.', 4.6);
        this.pushHud(true);
      }
      return;
    }

    // Update live spatial audio attenuation & stereo pan relative to parents' closed door (-0.35, 11.55)
    const dx = -0.35 - this.playerPos.x;
    const dz = 11.55 - this.playerPos.z;
    const dist = Math.hypot(dx, dz);
    this.musicProximity = THREE.MathUtils.clamp(1 - (dist - 1.0) / 12.2, 0, 1);

    const invDist = dist > 0.001 ? 1 / dist : 0;
    const toDoorX = dx * invDist;
    const toDoorZ = dz * invDist;
    const camRightX = Math.cos(this.playerYaw);
    const camRightZ = -Math.sin(this.playerYaw);
    const pan = (toDoorX * camRightX + toDoorZ * camRightZ) * 0.55;
    this.audio.updateSpatialMusic(dist, this.bedroomDoorBlend, pan);

    if (this.followPhase === 'hear_music') {
      this.followTimer += dt;
      this.targetFov = 55;
      if (this.followTimer >= 2.3) {
        this.followPhase = 'walk_to_door';
        this.targetFov = 57;
        this.pushHud(true);
      }
    } else if (this.followPhase === 'walk_hallway') {
      // Subtle floorboard creak mid-hallway for palpable unease
      if (!this.hallwayCreakPlayed && this.playerPos.z >= 6.0) {
        this.hallwayCreakPlayed = true;
        this.audio.playFloorboardCreak();
      }
      // Rising tension as player nears parents' closed door
      const hallProgress = THREE.MathUtils.clamp((this.playerPos.z - 3.0) / 6.8, 0, 1);
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.25 + hallProgress * 0.52, 1.4, dt);
      this.targetFov = THREE.MathUtils.lerp(57, 49.5, hallProgress);

      if (this.playerPos.z >= 9.65) {
        this.followPhase = 'arrived_parents';
        this.arrivedHoldTimer = 0;
        this.setMonologue('I stop outside their door. The song is right on the other side.', 5.0);
        this.pushHud(true);
      }
    } else if (this.followPhase === 'arrived_parents') {
      this.arrivedHoldTimer += dt;
      this.targetFov = 48.5;
      this.frostVignette = THREE.MathUtils.damp(this.frostVignette, 0.72, 1.1, dt);
      // After a short tense pause standing outside their closed door, show chapter ending card
      if (!this.endingModalShown && this.arrivedHoldTimer >= 3.8) {
        this.endingModalShown = true;
        this.inventoryOpen = false;
        this.inspectingPlayer = false;
        this.releasePointerLockSafe();
        this.mode = 'ending';
        this.pushHud(true);
      }
    }
  }

  private resolveCollisions(nextX: number, nextZ: number): [number, number] {
    const rb = this.rig.roomBounds;
    const hb = this.rig.hallwayBounds;
    const dw = this.rig.doorwayRangeX;
    let x = nextX;
    let z = nextZ;

    if (this.bedroomDoorBlend >= 0.45) {
      const inDoorX = x >= dw.minX && x <= dw.maxX;
      if (this.playerPos.z > rb.maxZ + 0.05) {
        // Currently in doorway or hallway
        if (z < rb.maxZ + 0.05) {
          // Stepping north back into bedroom
          x = THREE.MathUtils.clamp(x, dw.minX, dw.maxX);
          z = THREE.MathUtils.clamp(z, rb.minZ, hb.maxZ);
        } else if (z < hb.minZ) {
          // Inside narrow doorway threshold band
          x = THREE.MathUtils.clamp(x, dw.minX, dw.maxX);
        } else {
          // Inside hallway
          x = THREE.MathUtils.clamp(x, hb.minX, hb.maxX);
          z = THREE.MathUtils.clamp(z, rb.minZ, hb.maxZ);
        }
      } else {
        // Currently in bedroom
        x = THREE.MathUtils.clamp(x, rb.minX, rb.maxX);
        if (z > rb.maxZ) {
          if (inDoorX) {
            // Walk cleanly south through open doorway into hallway!
            z = THREE.MathUtils.clamp(z, rb.minZ, hb.maxZ);
          } else {
            z = rb.maxZ;
          }
        } else {
          z = THREE.MathUtils.clamp(z, rb.minZ, rb.maxZ);
        }
      }
    } else {
      x = THREE.MathUtils.clamp(nextX, rb.minX, rb.maxX);
      z = THREE.MathUtils.clamp(nextZ, rb.minZ, rb.maxZ);
    }

    for (const box of this.rig.colliders) {
      const nearestX = Math.max(box.minX, Math.min(x, box.maxX));
      const nearestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - nearestX;
      const dz = z - nearestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = PLAYER_RADIUS - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Inside box edge fallback
          const dl = Math.abs(x - box.minX);
          const dr = Math.abs(box.maxX - x);
          const dt = Math.abs(z - box.minZ);
          const db = Math.abs(box.maxZ - z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) x = box.minX - PLAYER_RADIUS;
          else if (m === dr) x = box.maxX + PLAYER_RADIUS;
          else if (m === dt) z = box.minZ - PLAYER_RADIUS;
          else z = box.maxZ + PLAYER_RADIUS;
        }
      }
    }
    return [x, z];
  }

  private updatePlayer(dt: number) {
    // Arrow keys look fallback (suppressed when inspecting held cassette player so arrows rotate it!)
    if (!(this.inspectingPlayer && this.playerEquipped)) {
      const turnSpeed = 1.65;
      if (this.keys.has('ArrowLeft')) this.playerYaw += turnSpeed * dt;
      if (this.keys.has('ArrowRight')) this.playerYaw -= turnSpeed * dt;
      if (this.keys.has('ArrowUp')) this.playerPitch = Math.min(1.2, this.playerPitch + 1.15 * dt);
      if (this.keys.has('ArrowDown')) this.playerPitch = Math.max(-1.25, this.playerPitch - 1.15 * dt);
    } else {
      const rotSpeed = 1.9;
      if (this.keys.has('ArrowLeft')) this.inspectYaw -= rotSpeed * dt;
      if (this.keys.has('ArrowRight')) this.inspectYaw += rotSpeed * dt;
      if (this.keys.has('ArrowUp')) this.inspectPitch = Math.max(-1.05, this.inspectPitch - rotSpeed * dt);
      if (this.keys.has('ArrowDown')) this.inspectPitch = Math.min(1.05, this.inspectPitch + rotSpeed * dt);
    }

    // Movement vector in camera horizontal plane
    let moveFwd = 0;
    let moveSide = 0;
    if (this.keys.has('KeyW')) moveFwd += 1;
    if (this.keys.has('KeyS')) moveFwd -= 1;
    if (this.keys.has('KeyD')) moveSide += 1;
    if (this.keys.has('KeyA')) moveSide -= 1;

    const crouching = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const sprinting = this.keys.has('ShiftLeft') && !crouching;
    let speed = crouching ? 1.15 : sprinting ? 2.65 : 1.85;

    // Character performance: progressively slower, heavier walk as he approaches his parents' bedroom
    if (this.followPhase === 'react_voice' || this.followPhase === 'pause_silence') {
      speed *= 0.45; // momentarily frozen in shock
    } else if (this.followPhase === 'walk_hallway') {
      const hallProgress = THREE.MathUtils.clamp((this.playerPos.z - 2.95) / 6.7, 0, 1);
      speed = Math.min(speed, THREE.MathUtils.lerp(1.52, 0.78, hallProgress));
    } else if (this.followPhase === 'arrived_parents') {
      // Stop right outside their bedroom (don't keep pressing into the closed door)
      if (moveFwd > 0 && Math.cos(this.playerYaw) < -0.1) moveFwd = 0;
      speed = Math.min(speed, 0.55);
    }

    _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.crossVectors(_forward, _up).normalize();

    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_forward, moveFwd);
    _moveDir.addScaledVector(_right, moveSide);
    const moving = _moveDir.lengthSq() > 0.001;
    if (moving) {
      _moveDir.normalize();
      const [nx, nz] = this.resolveCollisions(
        this.playerPos.x + _moveDir.x * speed * dt,
        this.playerPos.z + _moveDir.z * speed * dt
      );
      this.playerPos.x = nx;
      this.playerPos.z = nz;
      const slowBobFactor = this.followPhase === 'walk_hallway' ? 0.72 : 1.0;
      this.walkBob += dt * (sprinting ? 10.5 : 7.6) * slowBobFactor;
      this.stepAccum += dt * (sprinting ? 2.4 : 1.75) * slowBobFactor;
      if (this.stepAccum >= 1) {
        this.stepAccum -= 1;
        this.audio.playFootstep();
      }
    }

    const targetH = crouching ? PLAYER_CROUCH_H : PLAYER_EYE_H;
    this.currentCrouch = THREE.MathUtils.damp(this.currentCrouch, targetH, 8, dt);
    const fearSway =
      this.followPhase === 'walk_hallway' || this.followPhase === 'arrived_parents'
        ? 0.012 + this.musicProximity * 0.012
        : 0;
    const bobOffset = moving
      ? Math.sin(this.walkBob) * 0.032
      : Math.sin(this.elapsed * 1.1) * (0.008 + fearSway * 0.35);

    // Gentle lean-in during table check inspection
    if (this.tableCheckTimer > 0) {
      this.tableCheckTimer = Math.max(0, this.tableCheckTimer - dt);
    }

    const subtleRoll = fearSway * Math.sin(this.elapsed * 1.35);
    this.camera.position.set(this.playerPos.x, this.currentCrouch + bobOffset, this.playerPos.z);
    _euler.set(this.playerPitch, this.playerYaw, subtleRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Smoothly hold water glass near bottom-right when drinking
    if (this.holdingGlass) {
      this.glassDrinkAnim = Math.max(0, this.glassDrinkAnim - dt * 0.55);
      const lift = Math.sin(this.glassDrinkAnim * Math.PI) * 0.14;
      _targetPos.set(0.18, -0.16 + lift, -0.44);
      _targetPos.applyQuaternion(this.camera.quaternion).add(this.camera.position);
      this.rig.waterGlassGroup.position.copy(_targetPos);
      this.rig.waterGlassGroup.quaternion.copy(this.camera.quaternion);
      this.rig.waterGlassGroup.rotateX(-lift * 3.8);
    }

    // Keep loose cassette grounded at its bedside table resting spot in Act II
    if (this.act === 2 && !this.hasCassetteItem) {
      this.rig.cassetteGroup.position.copy(this.rig.cassetteHomePos);
      this.rig.cassetteGroup.rotation.set(0, this.rig.cassetteHomeRotY, 0);
    }

    // Raycast interactable object under crosshair (throttled ~20Hz)
    const now = performance.now();
    if (now - this.lastRaycast > 50) {
      this.lastRaycast = now;
      this.raycaster.setFromCamera(_ndcCenter, this.camera);
      const hits = this.raycaster.intersectObjects(this.rig.interactables, true);
      let found: { id: string; label: string; action: string } | null = null;
      for (const hit of hits) {
        const id = hit.object.userData.interactId as string | undefined;
        if (!id) continue;
        // Skip hidden objects
        let curr: THREE.Object3D | null = hit.object;
        let vis = true;
        while (curr) {
          if (!curr.visible) {
            vis = false;
            break;
          }
          curr = curr.parent;
        }
        if (!vis) continue;
        const meta = this.getInteractableMeta(id);
        if (meta) {
          found = meta;
          break;
        }
      }
      if (found?.id !== this.hovered?.id || found?.action !== this.hovered?.action) {
        this.hovered = found;
        this.pushHud(true);
      }
    }
  }

  private updateTitleCamera(time: number) {
    // Cinematic composition framing warm bedside lamp, nightstand, water glass & snowy winter window (no foreground slab!)
    const drift = Math.sin(time * 0.14);
    this.camera.position.set(0.75 + drift * 0.28, 1.38 + Math.cos(time * 0.2) * 0.03, -0.58);
    _lookTarget.set(-1.95, 0.84, -1.62);
    this.camera.lookAt(_lookTarget);
  }

  private getCurrentSubtitle(): HudSnapshot['subtitle'] {
    if (this.followPhase === 'react_voice' && this.reactionSubtitle) {
      return { text: this.reactionSubtitle, speaker: 'voice' };
    }
    if (this.tapePlaying) {
      for (const cue of TAPE_TIMELINE) {
        if (this.tapeElapsed >= cue.start && this.tapeElapsed <= cue.end) {
          return { text: cue.text, speaker: cue.speaker };
        }
      }
    }
    return null;
  }

  private pushHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 90) return;
    this.lastHudPush = now;
    this.onHudUpdate({
      mode: this.mode,
      storyStage: this.storyStage,
      objective: this.getObjectiveText(),
      clockText: this.clockText,
      act: this.act,
      pointerLocked: this.pointerLocked,
      holdingGlass: this.holdingGlass,
      lampOn: this.lampOn,
      muted: this.audio.isMuted(),
      hovered: this.hovered,
      monologue: this.monologue,
      subtitle: this.getCurrentSubtitle(),
      tapePlaying: this.tapePlaying,
      tapeStage: this.tapeStage,
      tapeElapsed: this.tapeElapsed,
      tapeDuration: this.audio.getCassetteDuration(),
      inventoryOpen: this.inventoryOpen,
      selectedInventoryItem: this.selectedInventoryItem,
      activeHotbarSlot: this.activeHotbarSlot,
      playerEquipped: this.playerEquipped,
      inspectingPlayer: this.inspectingPlayer,
      hasCassetteItem: this.hasCassetteItem,
      cassetteInserted: this.cassetteInserted,
      playerDoorOpen: this.playerDoorOpen,
      playerStopped: this.playerStopped,
      sleepFade: this.sleepFade,
      frostVignette: this.frostVignette,
      endRevealUnlocked: this.endRevealUnlocked,
      followPhase: this.followPhase,
      bedroomDoorOpen: this.bedroomDoorOpen,
      musicProximity: this.musicProximity,
      inspectLabel: this.inspectLabel,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    // Fade transient monologue & inspect card
    if (this.monologueTimer > 0) {
      this.monologueTimer -= dt;
      if (this.monologueTimer <= 0) {
        this.monologue = null;
        this.pushHud(true);
      }
    }
    if (this.inspectTimer > 0) {
      this.inspectTimer -= dt;
      if (this.inspectTimer <= 0) {
        this.inspectLabel = null;
        this.pushHud(true);
      }
    }

    if (this.mode === 'title') {
      this.updateTitleCamera(this.elapsed);
    } else if (this.mode === 'sleeping') {
      this.updateSleepSequence(dt);
      this.camera.position.copy(this.playerPos);
      _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
      this.pushHud();
    } else if (this.mode === 'playing') {
      if (!this.inventoryOpen) {
        this.updatePlayer(dt);
      }
      this.updateTapeSequence(dt);
      this.updateFollowMusicSequence(dt);
      if (this.tapePlaying || this.followPhase !== 'none') this.pushHud();
    } else if (this.mode === 'ending') {
      // Hold quietly outside the parents' closed bedroom door listening to the muffled winter song
      const dx = -0.35 - this.playerPos.x;
      const dz = 11.55 - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      this.audio.updateSpatialMusic(dist, this.bedroomDoorBlend, 0);
    }

    // Smooth FOV update
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 2.5, dt);
      this.camera.updateProjectionMatrix();
    }

    // Dynamic lighting mood
    let lampTarget = this.lampOn ? (this.act === 1 ? 4.6 : 2.5) : 0;
    if (this.act === 2 && this.lampOn && this.tapeStage !== 4) {
      // Very subtle unstable filament hum
      const flick = Math.sin(this.elapsed * 19.3) * Math.sin(this.elapsed * 7.1);
      if (flick > 0.88) lampTarget *= 0.68;
    }
    const moonTarget = this.act === 1 ? 2.35 : this.tapeStage >= 4 ? 3.2 : 2.75;
    const windStrength = this.act === 1 ? 0.65 : this.tapeStage >= 3 ? 1.55 : 1.15;
    const waterRipple = this.act === 2 ? (this.tapePlaying ? 0.95 : 0.38) : 0;
    const wardrobeAjar = this.act === 2 ? 1.0 : 0.0;
    const frostReveal = this.endRevealUnlocked ? 1.0 : 0.0;

    // Auto-close compartment door shortly after inserting the cassette
    if (this.doorAutoCloseTimer > 0) {
      this.doorAutoCloseTimer -= dt;
      if (this.doorAutoCloseTimer <= 0) {
        this.doorAutoCloseTimer = 0;
        if (this.playerDoorOpen && this.cassetteInserted) {
          this.playerDoorOpen = false;
          this.audio.playEjectClunk(false);
          this.pushHud(true);
        }
      }
    }

    // Smoothly animate 3D cassette player + both hands raising from / lowering back into inventory
    const showInHands = this.mode === 'playing' && this.playerEquipped;
    this.equipBlend = THREE.MathUtils.damp(this.equipBlend, showInHands ? 1 : 0, 8.5, dt);
    if (this.stopPressAnim > 0) this.stopPressAnim = Math.max(0, this.stopPressAnim - dt);
    if (this.ejectPressAnim > 0) this.ejectPressAnim = Math.max(0, this.ejectPressAnim - dt);
    if (this.insertAnim > 0) this.insertAnim = Math.max(0, this.insertAnim - dt * 1.9);
    if (this.keyNudgeAnim > 0) this.keyNudgeAnim = Math.max(0, this.keyNudgeAnim - dt * 3.8);

    const heldVisible = this.equipBlend > 0.02;
    if (heldVisible) {
      const loweredY = THREE.MathUtils.lerp(-0.42, 0, this.equipBlend);
      if (this.inspectingPlayer && this.playerEquipped) {
        _targetPos.set(0, -0.02 + loweredY, -0.35);
        _euler.set(1.3 + this.inspectPitch, this.inspectYaw, 0, 'YXZ');
      } else {
        _targetPos.set(0, -0.14 + loweredY, -0.42);
        _euler.set(1.12, 0, 0, 'YXZ');
      }
      _targetPos.applyQuaternion(this.camera.quaternion).add(this.camera.position);
      _tiltQuat.setFromEuler(_euler);
      _targetQuat.copy(this.camera.quaternion).multiply(_tiltQuat);
      this.heldPlayer.root.position.lerp(_targetPos, 1 - Math.exp(-14 * dt));
      this.heldPlayer.root.quaternion.slerp(_targetQuat, 1 - Math.exp(-14 * dt));
    }

    this.heldPlayer.update(this.elapsed, dt, {
      visible: heldVisible,
      cassetteInserted: this.cassetteInserted,
      playerDoorOpen: this.playerDoorOpen,
      tapePlaying: this.tapePlaying,
      tapeStage: this.tapeStage,
      stopPressAnim: this.stopPressAnim,
      ejectPressAnim: this.ejectPressAnim,
      insertAnim: this.insertAnim,
      keyNudgeAnim: this.keyNudgeAnim,
    });

    this.rig.updateAtmosphere(this.elapsed, dt, {
      act: this.act,
      lampIntensityTarget: lampTarget,
      moonIntensityTarget: moonTarget,
      windStrength,
      tapePlaying: this.tapePlaying,
      tapeStage: this.tapeStage,
      waterRipple,
      wardrobeAjar,
      frostReveal,
      bedroomDoorOpen: this.bedroomDoorOpen ? 1 : 0,
      hallwayLit: this.followPhase === 'none' ? 0.45 : 1.0,
    });

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointerup', this.boundPointerUp);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    document.removeEventListener('pointerlockerror', this.boundPointerLockError);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.releasePointerLockSafe();
    this.audio.dispose();
    this.heldPlayer.dispose();
    this.rig.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
