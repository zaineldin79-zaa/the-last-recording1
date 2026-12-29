/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpFromLine,
  Backpack,
  CornerDownLeft,
  Disc3,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Hotbar } from './components/Hotbar';
import { InventoryPanel } from './components/InventoryPanel';
import { LastRecordingEngine } from './game/engine';
import { HudSnapshot, TAPE_DURATION } from './game/types';

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.min(sec, TAPE_DURATION));
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  storyStage: 'drink_water',
  objective: 'Drink the glass of water on your bedside table',
  clockText: '11:47',
  act: 1,
  pointerLocked: false,
  holdingGlass: false,
  lampOn: true,
  muted: false,
  hovered: null,
  monologue: null,
  subtitle: null,
  tapePlaying: false,
  tapeStage: 0,
  tapeElapsed: 0,
  tapeDuration: TAPE_DURATION,
  inventoryOpen: false,
  selectedInventoryItem: 'player',
  activeHotbarSlot: 0,
  playerEquipped: false,
  inspectingPlayer: false,
  hasCassetteItem: false,
  cassetteInserted: false,
  playerDoorOpen: false,
  playerStopped: false,
  sleepFade: 0,
  frostVignette: 0,
  endRevealUnlocked: false,
  followPhase: 'none',
  bedroomDoorOpen: false,
  musicProximity: 0,
  inspectLabel: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<LastRecordingEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new LastRecordingEngine(container, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL initialization failed.');
    }
  }, []);

  const displayClock = hud.act === 1 ? `${hud.clockText} PM` : `${hud.clockText} AM`;
  const tapeProgress = Math.min(100, (hud.tapeElapsed / hud.tapeDuration) * 100);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050a12] text-[#e6ecf5]">
      {/* Isolated WebGL canvas container (React HUD siblings never remount canvas) */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-crosshair"
        aria-label="The Last Recording 3D Bedroom"
      />

      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060c16] p-8 text-center">
          <div className="max-w-md space-y-3">
            <h1 className="font-serif-editorial text-3xl text-[#e6ecf5]">Unable to start 3D view</h1>
            <p className="text-sm text-[#95a6bd]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Subtle atmospheric vignette & film grain (no backdrop-filter over WebGL) */}
      <div className="vignette-overlay film-grain pointer-events-none absolute inset-0 z-10" />

      {/* Icy cold psychological tension edge overlay during cassette climax */}
      {hud.frostVignette > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500"
          style={{
            opacity: hud.frostVignette * 0.55,
            background:
              'radial-gradient(ellipse at center, transparent 42%, rgba(92, 148, 210, 0.14) 76%, rgba(8, 20, 38, 0.72) 100%)',
          }}
        />
      )}

      {/* Sleep eyelid blackout transition */}
      {hud.sleepFade > 0.005 && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#02050a]"
          style={{ opacity: hud.sleepFade }}
        >
          {hud.sleepFade > 0.86 && (
            <div className="text-center">
              <div className="font-mono-tape text-3xl tracking-[0.22em] text-[#cf553e]/90">
                {hud.clockText}
              </div>
              <p className="mt-3 font-serif-editorial text-lg italic tracking-wide text-[#8b9cb5]">
                {hud.act === 1 ? 'Silence settles over the house.' : 'You wake to the sound of winter wind.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TITLE SCREEN */}
      {hud.mode === 'title' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-end p-8 sm:p-14">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, rgba(4, 9, 17, 0.88) 0%, rgba(4, 9, 17, 0.42) 40%, rgba(4, 9, 17, 0.12) 100%)',
            }}
          />

          <div className="relative z-10 max-w-2xl">
            {/* Bespoke SVG editorial title lockup */}
            <svg
              viewBox="0 0 640 120"
              className="w-full max-w-[560px] text-[#eef3fa]"
              role="img"
              aria-label="The Last Recording"
            >
              <line x1="2" y1="14" x2="72" y2="14" stroke="#8fb4dc" strokeWidth="1" opacity="0.65" />
              <text
                x="84"
                y="18"
                fill="#9ab5d4"
                fontSize="11"
                letterSpacing="4.5"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                DECEMBER 28 · 03:17
              </text>
              <text
                x="0"
                y="84"
                fill="currentColor"
                fontSize="58"
                fontWeight="500"
                letterSpacing="3"
                fontFamily="Cormorant Garamond, Georgia, serif"
              >
                THE LAST
              </text>
              <text
                x="2"
                y="114"
                fill="#c2d6ec"
                fontSize="28"
                fontStyle="italic"
                letterSpacing="9.5"
                fontFamily="Cormorant Garamond, Georgia, serif"
              >
                RECORDING
              </text>
              <line x1="2" y1="119" x2="292" y2="119" stroke="#d8a26a" strokeWidth="0.9" opacity="0.5" />
            </svg>

            <p className="mt-5 max-w-md font-serif-editorial text-lg leading-relaxed text-[#b7c6db]">
              A quiet winter night. A glass of water on an empty bedside table.
              And a cassette that was not there when you fell asleep.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-6">
              <button
                onClick={() => engineRef.current?.startNewGame()}
                className="group inline-flex cursor-pointer items-center gap-3 border border-[#8fb4dc]/60 bg-[#0d1929]/90 px-8 py-3 text-sm font-medium tracking-[0.18em] text-[#eef4fc] uppercase transition-colors hover:border-[#d8a26a] hover:bg-[#16273d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8a26a]"
              >
                <Play className="h-3.5 w-3.5 fill-current text-[#d8a26a]" />
                <span>Begin</span>
              </button>

              <button
                onClick={() => engineRef.current?.toggleMute()}
                className="inline-flex cursor-pointer items-center gap-2 text-xs tracking-[0.14em] text-[#9ab0c9] uppercase transition-colors hover:text-[#eef4fc]"
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{hud.muted ? 'Audio muted' : 'Sound on'}</span>
              </button>
            </div>

            <p className="mt-7 text-xs tracking-[0.12em] text-[#7f95b0]">
              WASD Move · Mouse Look · E Interact · 1–3 Hotbar · I / Tab Inventory · Esc Pause
            </p>
          </div>
        </div>
      )}

      {/* PLAYING HUD (>90% unobstructed) */}
      {(hud.mode === 'playing' || hud.mode === 'sleeping') && (
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Top-left quiet time & objective */}
          <div className="absolute top-6 left-7 flex flex-col gap-1">
            <div className="flex items-center gap-2.5 text-xs tracking-[0.16em] text-[#9bb3cf] uppercase">
              <span className="font-mono-tape text-[#e0b27c]">{displayClock}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.act === 1 ? 'Before Sleep' : 'After Waking'}</span>
            </div>
            <p className="font-serif-editorial text-lg tracking-wide text-[#e5edf7]/92">
              {hud.objective}
            </p>
          </div>

          {/* Top-right inventory, mute button & pause indicator */}
          <div className="pointer-events-auto absolute top-6 right-7 flex items-center gap-3">
            {hud.mode === 'playing' && (
              <button
                onClick={() => engineRef.current?.toggleInventory()}
                className={`inline-flex h-9 cursor-pointer items-center gap-2 border px-3 font-mono-tape text-[11px] tracking-[0.14em] uppercase transition-colors ${
                  hud.inventoryOpen
                    ? 'border-[#d8a26a] bg-[#1d2838] text-[#f5e3c2]'
                    : 'border-white/15 bg-[#0a1320]/75 text-[#c7d7eb] hover:border-[#d8a26a] hover:text-white'
                }`}
                aria-label="Toggle inventory"
                title="Inventory (I or Tab)"
              >
                <Backpack className="h-3.5 w-3.5" />
                <span>Inventory</span>
                <span className="text-[#7c94b0]">I</span>
              </button>
            )}
            <button
              onClick={() => engineRef.current?.toggleMute()}
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-white/15 bg-[#0a1320]/75 text-[#b9cde3] transition-colors hover:border-white/35 hover:text-white"
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              title="Toggle audio (M)"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center border border-white/15 bg-[#0a1320]/75 text-[#b9cde3] transition-colors hover:border-white/35 hover:text-white"
              aria-label="Pause game"
              title="Pause (Esc)"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Center minimal crosshair reticle */}
          {hud.mode === 'playing' && !hud.inventoryOpen && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
              <div
                className={`rounded-full transition-all duration-150 ${
                  hud.hovered
                    ? 'h-4 w-4 border border-[#e3b57e]/90 bg-transparent'
                    : 'h-1.5 w-1.5 bg-[#d6e4f5]/65'
                }`}
              />
            </div>
          )}

          {/* Contextual interact prompt */}
          {hud.mode === 'playing' && !hud.inventoryOpen && hud.hovered && (
            <div className="absolute top-[54%] left-1/2 -translate-x-1/2 text-center">
              <div className="inline-flex items-center gap-2.5 border border-[#e3b57e]/35 bg-[#070f1b]/82 px-3.5 py-1.5 text-xs tracking-wide text-[#e9f0fa]">
                <span className="font-mono-tape font-medium text-[#e3b57e]">E</span>
                <span className="text-[#9cb2cc]">·</span>
                <span className="whitespace-nowrap">{hud.hovered.action}</span>
              </div>
              <div className="mt-1 text-[11px] tracking-[0.12em] text-[#9eb4cc]/85 uppercase">
                {hud.hovered.label}
              </div>
            </div>
          )}

          {/* Drag-to-look subtle whisper when pointer isn't locked */}
          {hud.mode === 'playing' && !hud.inventoryOpen && !hud.pointerLocked && !hud.hovered && (
            <div className="pointer-events-none absolute right-7 bottom-22 hidden text-[11px] tracking-[0.12em] text-[#839ab5]/75 sm:bottom-6 sm:block">
              Click or drag to look · Arrow keys also turn camera
            </div>
          )}

          {/* Inspection note plate */}
          {hud.inspectLabel && (
            <div className="absolute top-24 left-1/2 w-[min(460px,90vw)] -translate-x-1/2 border border-[#8fb4dc]/25 bg-[#060d18]/88 px-6 py-4 text-center">
              <div className="font-mono-tape text-[11px] tracking-[0.2em] text-[#d8a26a]">
                {hud.inspectLabel.title}
              </div>
              <p className="mt-2 font-serif-editorial text-lg leading-snug text-[#e8eff8]">
                {hud.inspectLabel.body}
              </p>
            </div>
          )}

          {/* Bottom-center editorial subtitles & transport dock seated cleanly above the 3-slot hotbar */}
          {!hud.inventoryOpen && (
          <div className="absolute bottom-22 left-1/2 flex w-[min(640px,94vw)] -translate-x-1/2 flex-col items-center gap-2.5 text-center sm:bottom-24 sm:gap-3">
            {hud.subtitle ? (
              <p
                className={`font-serif-editorial text-xl leading-snug tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)] sm:text-2xl ${
                  hud.subtitle.speaker === 'voice'
                    ? 'italic text-[#dce8f8]'
                    : hud.subtitle.speaker === 'cue'
                    ? 'font-mono-tape text-xs tracking-[0.18em] text-[#8fb0d4] uppercase'
                    : 'text-[#c9d7ea]'
                }`}
              >
                {hud.subtitle.text}
              </p>
            ) : hud.monologue ? (
              <p className="font-serif-editorial text-lg italic leading-snug text-[#d4e1f2] drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)] sm:text-xl">
                {hud.monologue}
              </p>
            ) : null}

            {/* Sleek hairline analog cassette transport progress bar */}
            {hud.tapePlaying && (
              <div className="mt-1 w-full max-w-[380px]">
                <div className="mb-1.5 flex items-center justify-between font-mono-tape text-[11px] tracking-[0.16em] text-[#9bb3cf]">
                  <span>
                    {hud.tapeStage === 3 ? 'INTERRUPTED' : hud.tapeStage === 4 ? 'SIDE A · WARNING' : 'SIDE A · PLAYING'}
                  </span>
                  <span>
                    {formatTime(hud.tapeElapsed)} / {formatTime(hud.tapeDuration)}
                  </span>
                </div>
                <div className="h-[2px] w-full bg-white/15">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.tapeStage >= 3 ? 'bg-[#c95343]' : 'bg-[#d8a26a]'
                    }`}
                    style={{ width: `${tapeProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Compact 1980s transport & inspect dock (ONLY visible while holding the 3D player in both hands) */}
            {hud.mode === 'playing' && hud.playerEquipped && (
              <div className="pointer-events-auto mt-1 flex flex-wrap items-center justify-center gap-1 border border-[#8fb4dc]/30 bg-[#070f1b]/92 px-2 py-1.5 sm:gap-1.5 sm:px-2.5 sm:py-2">
                {hud.hasCassetteItem && !hud.cassetteInserted && (
                  <button
                    onClick={() => engineRef.current?.insertCassette()}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[#d8a26a] bg-[#2a2117] px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] text-[#f7e2be] uppercase transition-colors hover:bg-[#3a2d1f] sm:px-3 sm:text-[11px]"
                    title="Insert Cassette (R)"
                  >
                    <Disc3 className="h-3 w-3" />
                    <span>Insert</span>
                    <span className="hidden text-[#bda47c] sm:inline">R</span>
                  </button>
                )}
                <button
                  onClick={() => engineRef.current?.playerPlay()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] uppercase transition-colors sm:px-3 sm:text-[11px] ${
                    hud.tapePlaying && hud.cassetteInserted
                      ? 'border-[#b94438] bg-[#4e1b17] text-[#ffd7d1]'
                      : 'border-white/15 bg-[#121e2d] text-[#dce7f5] hover:border-[#d8a26a]'
                  }`}
                  title="Play (P)"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>Play</span>
                  <span className="hidden text-[#8ba2bc] sm:inline">P</span>
                </button>
                <button
                  onClick={() => engineRef.current?.playerStop()}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-white/15 bg-[#121e2d] px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] text-[#dce7f5] uppercase transition-colors hover:border-[#d8a26a] sm:px-3 sm:text-[11px]"
                  title="Stop (X)"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Stop</span>
                  <span className="hidden text-[#8ba2bc] sm:inline">X</span>
                </button>
                <button
                  onClick={() => engineRef.current?.playerEject()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] uppercase transition-colors sm:px-3 sm:text-[11px] ${
                    hud.playerDoorOpen
                      ? 'border-[#d8a26a] bg-[#2a2319] text-[#f2d6ab]'
                      : 'border-white/15 bg-[#121e2d] text-[#dce7f5] hover:border-[#d8a26a]'
                  }`}
                  title="Eject / Close (Q)"
                >
                  <ArrowUpFromLine className="h-3 w-3" />
                  <span>{hud.playerDoorOpen ? 'Close' : 'Eject'}</span>
                  <span className="hidden text-[#8ba2bc] sm:inline">Q</span>
                </button>
                {hud.cassetteInserted && hud.playerDoorOpen && (
                  <button
                    onClick={() => engineRef.current?.removeCassette()}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[#8fb4dc]/45 bg-[#122033] px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] text-[#dce7f5] uppercase transition-colors hover:border-[#d8a26a] sm:px-3 sm:text-[11px]"
                    title="Take tape back into inventory"
                  >
                    <span>Take Tape</span>
                  </button>
                )}
                <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-white/15 sm:inline-block" />
                <button
                  onClick={() => engineRef.current?.toggleInspectPlayer()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] uppercase transition-colors sm:px-3 sm:text-[11px] ${
                    hud.inspectingPlayer
                      ? 'border-[#8fb4dc] bg-[#16283e] text-[#eef4fc]'
                      : 'border-white/15 bg-[#121e2d] text-[#c4d4e8] hover:border-white/40'
                  }`}
                  title="Inspect & Rotate (F)"
                >
                  <Eye className="h-3 w-3" />
                  <span>{hud.inspectingPlayer ? 'Done' : 'Inspect'}</span>
                  <span className="hidden text-[#8ba2bc] sm:inline">F</span>
                </button>
                <button
                  onClick={() => engineRef.current?.stowPlayer()}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-white/15 bg-[#121e2d] px-2.5 py-1.5 font-mono-tape text-[10px] tracking-[0.12em] text-[#c4d4e8] uppercase transition-colors hover:border-white/40 sm:px-3 sm:text-[11px]"
                  title="Put away into inventory (G)"
                >
                  <CornerDownLeft className="h-3 w-3" />
                  <span>Put Away</span>
                  <span className="hidden text-[#8ba2bc] sm:inline">G</span>
                </button>
              </div>
            )}
          </div>
          )}

          {/* Roblox-style 3-slot inventory hotbar (visible during active gameplay) */}
          {hud.mode === 'playing' && !hud.inventoryOpen && (
            <Hotbar
              hud={hud}
              onSelectSlot={(slot) => engineRef.current?.selectHotbarSlot(slot)}
            />
          )}
        </div>
      )}

      {/* INVENTORY PANEL (houses the vintage cassette player from the start of the game) */}
      {hud.mode === 'playing' && hud.inventoryOpen && (
        <InventoryPanel
          hud={hud}
          onClose={() => engineRef.current?.toggleInventory(false)}
          onSelectItem={(item) => engineRef.current?.selectInventoryItem(item)}
          onEquipPlayer={() => engineRef.current?.equipPlayer(true)}
          onStowPlayer={() => engineRef.current?.stowPlayer()}
          onInsertCassette={() => engineRef.current?.insertCassette()}
          onRemoveCassette={() => engineRef.current?.removeCassette()}
          onPlay={() => engineRef.current?.playerPlay()}
          onStop={() => engineRef.current?.playerStop()}
          onEject={() => engineRef.current?.playerEject()}
        />
      )}

      {/* PAUSE MODAL */}
      {hud.mode === 'paused' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#040811]/78 p-6">
          <div className="w-full max-w-sm border border-[#8fb4dc]/25 bg-[#081220]/95 p-8 text-center">
            <p className="font-mono-tape text-[11px] tracking-[0.22em] text-[#8fa9c7] uppercase">
              {displayClock}
            </p>
            <h2 className="mt-2 font-serif-editorial text-4xl font-medium text-[#eef4fc]">Paused</h2>

            <div className="mt-7 flex flex-col gap-3">
              <button
                onClick={() => engineRef.current?.resumeGame()}
                className="flex cursor-pointer items-center justify-center gap-2 border border-[#8fb4dc]/55 bg-[#122238] px-5 py-2.5 text-sm tracking-[0.16em] text-[#eef4fc] uppercase transition-colors hover:border-[#d8a26a]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Resume</span>
              </button>
              <button
                onClick={() => engineRef.current?.startNewGame()}
                className="flex cursor-pointer items-center justify-center gap-2 border border-white/15 px-5 py-2.5 text-sm tracking-[0.16em] text-[#b4c6dc] uppercase transition-colors hover:border-white/35 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restart</span>
              </button>
            </div>

            <p className="mt-6 text-xs leading-relaxed text-[#7e95b0]">
              WASD Move · Mouse / Arrows Look · E Interact · I / Tab Inventory · C Crouch · M Mute
            </p>
          </div>
        </div>
      )}

      {/* SCENE END CARD (stops outside closed parents' bedroom without revealing inside) */}
      {hud.mode === 'ending' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#03070f]/72 p-6">
          <div className="w-full max-w-lg border border-[#8fb4dc]/25 bg-[#07101c]/95 p-10 text-center">
            <div className="font-mono-tape text-xs tracking-[0.24em] text-[#d8a26a]">
              03:17 AM · OUTSIDE THEIR DOOR
            </div>
            <h2 className="mt-3 font-serif-editorial text-5xl font-medium tracking-wide text-[#eef4fc]">
              The Last Recording
            </h2>
            <p className="mt-5 font-serif-editorial text-xl italic leading-relaxed text-[#bccce0]">
              "Wait... that's my voice. I don't remember recording any of that..."
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#8ca2bc]">
              Warm amber light spills beneath the closed door. On the other side, the same winter song plays on.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                onClick={() => engineRef.current?.continueExploring()}
                className="cursor-pointer border border-[#8fb4dc]/55 bg-[#122238] px-6 py-2.5 text-xs font-medium tracking-[0.18em] text-[#eef4fc] uppercase transition-colors hover:border-[#d8a26a]"
              >
                Stay &amp; Listen
              </button>
              <button
                onClick={() => engineRef.current?.startNewGame()}
                className="cursor-pointer border border-white/20 px-6 py-2.5 text-xs font-medium tracking-[0.18em] text-[#b4c6dc] uppercase transition-colors hover:border-white/40 hover:text-white"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
