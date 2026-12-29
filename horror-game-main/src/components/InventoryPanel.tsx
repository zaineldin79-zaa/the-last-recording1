/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowUpFromLine, Disc3, Hand, Play, Square, X } from 'lucide-react';
import { HudSnapshot, TAPE_DURATION } from '../game/types';

interface InventoryPanelProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSelectItem: (item: 'player' | 'cassette') => void;
  onEquipPlayer: () => void;
  onStowPlayer: () => void;
  onInsertCassette: () => void;
  onRemoveCassette: () => void;
  onPlay: () => void;
  onStop: () => void;
  onEject: () => void;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.min(sec, TAPE_DURATION));
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCounter(sec: number): string {
  const val = Math.floor(Math.max(0, sec) * 1.35) % 1000;
  return String(val).padStart(3, '0');
}

export function InventoryPanel({
  hud,
  onClose,
  onSelectItem,
  onEquipPlayer,
  onStowPlayer,
  onInsertCassette,
  onRemoveCassette,
  onPlay,
  onStop,
  onEject,
}: InventoryPanelProps) {
  const isReelsSpinning =
    hud.tapePlaying && hud.cassetteInserted && !hud.playerDoorOpen && hud.tapeStage !== 3;
  const tapeProgress = Math.min(100, (hud.tapeElapsed / hud.tapeDuration) * 100);
  const canInsert = hud.hasCassetteItem && !hud.cassetteInserted;
  const canRemove = hud.cassetteInserted && hud.playerDoorOpen;
  const playerStatus = hud.cassetteInserted
    ? hud.tapePlaying
      ? hud.tapeStage === 3
        ? 'Interrupted'
        : 'Playing'
      : hud.playerDoorOpen
        ? 'Door open'
        : 'Tape loaded'
    : 'Empty bay';

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#040912]/80 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Inventory"
    >
      <div className="w-full max-w-[760px] border border-[#8fb4dc]/25 bg-[#08111e]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-serif-editorial text-2xl tracking-wide text-[#eef4fc]">Inventory</h2>
            <span className="font-mono-tape text-[11px] tracking-[0.16em] text-[#839ab5] uppercase">
              {hud.act === 1 ? `${hud.clockText} PM` : `${hud.clockText} AM`}
            </span>
          </div>
          <button
            onClick={onClose}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-white/15 px-3 py-1.5 font-mono-tape text-[11px] tracking-[0.14em] text-[#b9cde3] uppercase transition-colors hover:border-[#d8a26a] hover:text-white"
            aria-label="Close inventory"
          >
            <span>Close</span>
            <span className="text-[#7890aa]">I</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-0 md:grid-cols-[235px_1fr]">
          {/* Left column: Inventory Slots */}
          <div className="flex flex-col gap-2.5 border-b border-white/10 p-5 md:border-r md:border-b-0">
            <div className="font-mono-tape text-[10px] tracking-[0.2em] text-[#7e95b0] uppercase">
              Carried Items
            </div>

            {/* Slot 1: Vintage Cassette Player (always in inventory) */}
            <button
              onClick={() => onSelectItem('player')}
              className={`cursor-pointer border p-3 text-left transition-colors ${
                hud.selectedInventoryItem === 'player'
                  ? 'border-[#d8a26a]/80 bg-[#121f31]'
                  : 'border-white/12 bg-[#0c1624] hover:border-white/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-serif-editorial text-lg leading-tight text-[#edf3fa]">
                  Cassette Player
                </div>
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    isReelsSpinning ? 'bg-[#d94838]' : hud.cassetteInserted ? 'bg-[#d8a26a]' : 'bg-[#4c5c70]'
                  }`}
                />
              </div>
              <div className="mt-1 font-mono-tape text-[10px] tracking-[0.14em] text-[#8ba3bf] uppercase">
                {hud.playerEquipped ? `In hands · ${playerStatus}` : playerStatus}
              </div>
            </button>

            {/* Slot 2: Mysterious Loose Cassette (appears after pickup) */}
            {hud.hasCassetteItem ? (
              <button
                onClick={() => onSelectItem('cassette')}
                className={`cursor-pointer border p-3 text-left transition-colors ${
                  hud.selectedInventoryItem === 'cassette'
                    ? 'border-[#d8a26a]/80 bg-[#121f31]'
                    : 'border-white/12 bg-[#0c1624] hover:border-white/30'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-serif-editorial text-lg leading-tight text-[#edf3fa]">
                    The Last Recording
                  </div>
                  <Disc3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d8a26a]" />
                </div>
                <div className="mt-1 font-mono-tape text-[10px] tracking-[0.14em] text-[#8ba3bf] uppercase">
                  {hud.cassetteInserted ? 'Inserted in player' : 'Loose · Side A'}
                </div>
              </button>
            ) : (
              <div className="border border-dashed border-white/10 bg-[#070e18] p-3 text-left">
                <div className="font-serif-editorial text-base text-[#56687d]">Empty Slot</div>
                <div className="mt-0.5 font-mono-tape text-[10px] tracking-[0.12em] text-[#455568] uppercase">
                  Nothing found
                </div>
              </div>
            )}

            <div className="mt-auto pt-4 font-mono-tape text-[10px] leading-relaxed tracking-[0.1em] text-[#6d839e]">
              Audio keeps playing if you close your inventory.
            </div>
          </div>

          {/* Right column: Selected Item Detail */}
          <div className="flex flex-col justify-between p-6">
            {hud.selectedInventoryItem === 'player' ? (
              <div className="flex flex-col gap-5">
                {/* Authentic 1980s Portable Cassette Player Faceplate */}
                <div className="relative border border-[#3e454e] bg-gradient-to-b from-[#2b3036] via-[#22262c] to-[#1a1d22] p-4 shadow-inner">
                  {/* Corner screws */}
                  <span className="absolute top-2 left-2 h-1.5 w-1.5 rounded-full bg-[#68717c]" />
                  <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#68717c]" />
                  <span className="absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full bg-[#68717c]" />
                  <span className="absolute bottom-2 right-2 h-1.5 w-1.5 rounded-full bg-[#68717c]" />

                  {/* Top deck area: Cassette Door + Speaker Grille */}
                  <div className="grid grid-cols-[1fr_76px] gap-4">
                    {/* Recessed Cassette Compartment with Smoked Acrylic Window */}
                    <div className="relative overflow-hidden border border-[#14171c] bg-[#101216] p-3">
                      <div
                        className={`relative flex h-[126px] items-center justify-center border border-[#383e47] transition-transform duration-300 ${
                          hud.playerDoorOpen
                            ? '-translate-y-1.5 border-[#d8a26a]/55 bg-[#12161c]'
                            : 'bg-[#111419]'
                        }`}
                      >
                        {!hud.cassetteInserted ? (
                          /* Empty bay: steel drive spindles, read head, pinch roller & brass capstan */
                          <div className="flex h-full w-full flex-col items-center justify-between py-3">
                            <div className="flex items-center gap-14 pt-3">
                              <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#565f6b] bg-[#1b1f25]">
                                <div className="h-3 w-3 rounded-full bg-[#8f97a3]" />
                              </div>
                              <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#565f6b] bg-[#1b1f25]">
                                <div className="h-3 w-3 rounded-full bg-[#8f97a3]" />
                              </div>
                            </div>
                            <div className="font-mono-tape text-[10px] tracking-[0.18em] text-[#6d7a8c] uppercase">
                              {hud.playerDoorOpen ? 'Bay Open — Empty' : 'No Cassette Loaded'}
                            </div>
                            <div className="flex items-end gap-5">
                              <div className="h-3 w-7 bg-[#6f7782]" />
                              <div className="h-3 w-3 rounded-full bg-[#191b1f] ring-1 ring-[#484f59]" />
                              <div className="h-3.5 w-1 bg-[#b89756]" />
                            </div>
                          </div>
                        ) : (
                          /* Loaded "THE LAST RECORDING — SIDE A" Cassette */
                          <div
                            className={`relative flex h-[96px] w-[184px] flex-col justify-between border border-[#4a4f57] bg-[#1d1e22] p-2 shadow-lg transition-transform duration-300 ${
                              hud.playerDoorOpen ? '-translate-y-2 -rotate-1' : ''
                            }`}
                          >
                            {/* Handwritten ivory label */}
                            <div className="border border-[#8c7f68]/50 bg-[#d8ccb2] px-2.5 py-1 text-center">
                              <div className="font-mono-tape text-[7px] tracking-[0.16em] text-[#5e5241] uppercase">
                                Side A · Type I Normal
                              </div>
                              <div className="font-serif-editorial text-sm font-semibold leading-tight text-[#1e1b18]">
                                The Last Recording
                              </div>
                            </div>
                            {/* Dual spinning tape reels */}
                            <div className="flex items-center justify-between px-4 py-1">
                              <div
                                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#7b6246] bg-[#141518] ${
                                  isReelsSpinning ? 'animate-spin' : ''
                                }`}
                                style={{ animationDuration: '2.4s' }}
                              >
                                <span className="h-1 w-4 bg-[#d9d4cb]" />
                              </div>
                              <div className="h-[3px] flex-1 bg-[#2e241b] mx-1.5" />
                              <div
                                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#5b4731] bg-[#141518] ${
                                  isReelsSpinning ? 'animate-spin' : ''
                                }`}
                                style={{ animationDuration: '2.1s' }}
                              >
                                <span className="h-1 w-4 bg-[#d9d4cb]" />
                              </div>
                            </div>
                            {/* Bottom read slot */}
                            <div className="mx-auto h-1.5 w-24 bg-[#0d0e11]" />
                          </div>
                        )}

                        {/* Smoked acrylic diagonal glint */}
                        {!hud.playerDoorOpen && (
                          <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(135deg, rgba(210,224,240,0.08) 0%, transparent 45%, rgba(255,255,255,0.03) 100%)',
                            }}
                          />
                        )}
                      </div>
                    </div>

                    {/* Speaker Louver Grille */}
                    <div className="flex flex-col justify-between border border-[#171a1f] bg-[#111317] p-2">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div key={idx} className="h-[3px] w-full bg-[#2c3138]" />
                      ))}
                    </div>
                  </div>

                  {/* Brushed Aluminum Strip: Model Badge, Analog Counter & Power LED */}
                  <div className="mt-3 flex items-center justify-between border border-[#6e7680]/50 bg-gradient-to-b from-[#9aa2ac] to-[#7d858f] px-3 py-1.5 text-[#171b21]">
                    <div>
                      <div className="font-mono-tape text-[10px] font-semibold tracking-[0.18em] uppercase">
                        Auto-Reverse · 1984
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="border border-[#23272d] bg-[#101318] px-2 py-0.5 font-mono-tape text-xs tracking-[0.2em] text-[#e7e2d5]">
                        {formatCounter(hud.tapeElapsed)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full border border-[#321210] ${
                            isReelsSpinning
                              ? 'bg-[#ff3b24] shadow-[0_0_8px_rgba(255,59,36,0.9)]'
                              : hud.tapePlaying && hud.tapeStage === 3
                                ? 'bg-[#7d241c]'
                                : 'bg-[#3b1512]'
                          }`}
                        />
                        <span className="font-mono-tape text-[9px] font-semibold tracking-[0.1em] uppercase">
                          Batt
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tactile Piano-Key Transport Controls */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      onClick={onPlay}
                      className={`inline-flex cursor-pointer items-center gap-1.5 border px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] uppercase transition-colors ${
                        hud.tapePlaying && hud.cassetteInserted
                          ? 'border-[#b94438] bg-[#4e1b17] text-[#ffd7d1]'
                          : 'border-[#4a515a] bg-[#171a1f] text-[#e5ecf5] hover:border-[#d8a26a]'
                      }`}
                    >
                      <Play className="h-3 w-3 fill-current text-[#d64538]" />
                      <span>Play</span>
                    </button>

                    <button
                      onClick={onStop}
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-[#4a515a] bg-[#2a2f36] px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] text-[#e5ecf5] uppercase transition-colors hover:border-[#d8a26a]"
                    >
                      <Square className="h-2.5 w-2.5 fill-current" />
                      <span>Stop</span>
                    </button>

                    <button
                      onClick={onEject}
                      className={`inline-flex cursor-pointer items-center gap-1.5 border px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] uppercase transition-colors ${
                        hud.playerDoorOpen
                          ? 'border-[#d8a26a] bg-[#2a2319] text-[#f2d6ab]'
                          : 'border-[#4a515a] bg-[#222624] text-[#e5ecf5] hover:border-[#d8a26a]'
                      }`}
                    >
                      <ArrowUpFromLine className="h-3 w-3 text-[#c9a059]" />
                      <span>{hud.playerDoorOpen ? 'Close' : 'Eject'}</span>
                    </button>

                    {hud.playerEquipped ? (
                      <button
                        onClick={() => {
                          onStowPlayer();
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-[#8fb4dc]/45 bg-[#122033] px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] text-[#dce7f5] uppercase transition-colors hover:border-[#d8a26a]"
                      >
                        <span>Put Away</span>
                      </button>
                    ) : (
                      <button
                        onClick={onEquipPlayer}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-[#d8a26a] bg-[#2a2117] px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] text-[#f7e2be] uppercase transition-colors hover:bg-[#3a2d1f]"
                      >
                        <Hand className="h-3.5 w-3.5" />
                        <span>Hold in Hands</span>
                      </button>
                    )}

                    {canInsert && (
                      <button
                        onClick={onInsertCassette}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1.5 border border-[#d8a26a] bg-[#2a2117] px-4 py-2 font-mono-tape text-[11px] tracking-[0.12em] text-[#f7e2be] uppercase transition-colors hover:bg-[#3a2d1f]"
                      >
                        <Disc3 className="h-3.5 w-3.5" />
                        <span>{hud.playerEquipped ? 'Insert Cassette' : 'Hold & Insert Tape'}</span>
                      </button>
                    )}

                    {canRemove && (
                      <button
                        onClick={onRemoveCassette}
                        className="ml-auto inline-flex cursor-pointer items-center gap-1.5 border border-[#8fb4dc]/50 bg-[#122033] px-3.5 py-2 font-mono-tape text-[11px] tracking-[0.12em] text-[#d8e6f7] uppercase transition-colors hover:border-[#d8a26a]"
                      >
                        <span>Take Tape</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Playback Progress / Subtitle Preview */}
                <div className="min-h-[44px]">
                  {hud.tapePlaying && hud.cassetteInserted ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono-tape text-[11px] tracking-[0.16em] text-[#9bb3cf]">
                        <span>
                          {hud.tapeStage === 3
                            ? 'INTERRUPTED'
                            : hud.tapeStage === 4
                              ? 'SIDE A · WARNING'
                              : 'SIDE A · PLAYING'}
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
                      {hud.subtitle && (
                        <p
                          className={`pt-1 font-serif-editorial text-lg leading-snug ${
                            hud.subtitle.speaker === 'voice' ? 'italic text-[#dce8f8]' : 'text-[#b7c9df]'
                          }`}
                        >
                          {hud.subtitle.text}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="font-serif-editorial text-base italic leading-relaxed text-[#9cb2cc]">
                      {!hud.cassetteInserted
                        ? hud.hasCassetteItem
                          ? 'Your vintage cassette player is empty. Click Insert Cassette to load "The Last Recording — Side A".'
                          : hud.act === 1
                            ? 'Your old portable cassette player. The compartment is empty.'
                            : 'The compartment is empty. Pick up the mysterious cassette from your bedside table first.'
                        : hud.playerDoorOpen
                          ? 'Close the door to play, or take the tape back into your inventory.'
                          : hud.tapeElapsed > 0 && hud.tapeElapsed < hud.tapeDuration
                            ? 'The tape is paused in place. Press Play to continue listening.'
                            : 'The cassette is seated inside. Press Play to hear what is on Side A.'}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* Loose Cassette Inspection View */
              <div className="flex h-full flex-col justify-between gap-6">
                <div className="flex flex-col items-center justify-center border border-white/10 bg-[#0c1522] p-8">
                  <div className="flex h-[150px] w-[264px] flex-col justify-between border border-[#4a4f57] bg-[#1e2024] p-3.5 shadow-2xl">
                    <div className="border border-[#8c7f68]/50 bg-[#d8ccb2] px-3 py-2 text-center">
                      <div className="font-mono-tape text-[8px] tracking-[0.18em] text-[#5e5241] uppercase">
                        Side A · Found at 03:17 AM
                      </div>
                      <div className="mt-0.5 font-serif-editorial text-xl font-semibold text-[#1e1b18]">
                        The Last Recording
                      </div>
                      <div className="mt-0.5 font-mono-tape text-[8px] italic text-[#5e5241]">
                        &ldquo;do not stop before it ends.&rdquo;
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-7">
                      <div className="h-9 w-9 rounded-full border-2 border-[#7b6246] bg-[#111215]" />
                      <div className="h-1 flex-1 bg-[#2e241b] mx-2" />
                      <div className="h-9 w-9 rounded-full border-2 border-[#5b4731] bg-[#111215]" />
                    </div>
                    <div className="mx-auto h-2 w-32 bg-[#0d0e11]" />
                  </div>
                </div>

                <div className="space-y-4">
                  <p className="font-serif-editorial text-lg leading-relaxed text-[#c6d6e8]">
                    An unlabelled magnetic cassette sitting on your bedside table when you woke up.
                    The ink on the paper sleeve looks disturbingly like your own handwriting.
                  </p>
                  {!hud.cassetteInserted ? (
                    <button
                      onClick={onInsertCassette}
                      className="inline-flex cursor-pointer items-center gap-2 border border-[#d8a26a] bg-[#2a2117] px-5 py-2.5 font-mono-tape text-xs tracking-[0.14em] text-[#f7e2be] uppercase transition-colors hover:bg-[#3a2d1f]"
                    >
                      <Disc3 className="h-3.5 w-3.5" />
                      <span>
                        {hud.playerEquipped ? 'Insert into Held Player' : 'Equip Player & Insert'}
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={onEquipPlayer}
                      className="inline-flex cursor-pointer items-center gap-2 border border-[#8fb4dc]/50 bg-[#122033] px-5 py-2.5 font-mono-tape text-xs tracking-[0.14em] text-[#dce7f5] uppercase transition-colors hover:border-[#d8a26a]"
                    >
                      <Hand className="h-3.5 w-3.5" />
                      <span>Hold Player in Hands</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
