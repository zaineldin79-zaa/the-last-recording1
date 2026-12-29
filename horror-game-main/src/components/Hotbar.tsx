/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CassetteHotbarIcon, LooseTapeHotbarIcon } from './HotbarIcons';
import { HudSnapshot } from '../game/types';

interface HotbarProps {
  hud: HudSnapshot;
  onSelectSlot: (slot: 1 | 2 | 3) => void;
}

/**
 * Roblox-style 3-slot square inventory hotbar adapted to the dark winter horror aesthetic.
 * Slot 1 always holds the vintage cassette player.
 * Slots 2 and 3 start empty (Slot 2 displays the loose cassette once picked up, before insertion).
 */
export function Hotbar({ hud, onSelectSlot }: HotbarProps) {
  const showTapeInSlot2 = hud.hasCassetteItem && !hud.cassetteInserted;
  const isPlayingLive = hud.tapePlaying && hud.cassetteInserted && !hud.playerDoorOpen;

  const slots: Array<{
    num: 1 | 2 | 3;
    title: string;
    filled: boolean;
    ariaLabel: string;
  }> = [
    {
      num: 1,
      title: 'Player',
      filled: true,
      ariaLabel: 'Slot 1: Cassette Player',
    },
    {
      num: 2,
      title: showTapeInSlot2 ? 'Cassette' : '',
      filled: showTapeInSlot2,
      ariaLabel: showTapeInSlot2 ? 'Slot 2: Mysterious Cassette' : 'Slot 2: Empty',
    },
    {
      num: 3,
      title: '',
      filled: false,
      ariaLabel: 'Slot 3: Empty',
    },
  ];

  return (
    <nav
      aria-label="Inventory hotbar"
      className="pointer-events-auto absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 sm:bottom-5 sm:gap-2.5"
    >
      {slots.map((slot) => {
        const selected = hud.activeHotbarSlot === slot.num;
        return (
          <button
            key={slot.num}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectSlot(slot.num);
            }}
            aria-pressed={selected}
            aria-label={slot.ariaLabel}
            title={`${slot.ariaLabel} (${slot.num})`}
            className={`group relative flex h-14 w-14 cursor-pointer touch-manipulation flex-col items-center justify-center border transition-all duration-150 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8a26a] sm:h-16 sm:w-16 ${
              selected
                ? 'scale-[1.04] border-[#d8a26a] bg-[#162030]/95 shadow-[0_0_0_1px_rgba(216,162,106,0.45),0_8px_20px_rgba(0,0,0,0.65)]'
                : 'border-white/20 bg-[#080e17]/82 shadow-[0_4px_14px_rgba(0,0,0,0.5)] hover:border-white/45 hover:bg-[#101927]/90'
            }`}
          >
            {/* Slot number (1, 2, 3) top-left Roblox-style */}
            <span
              className={`absolute top-1 left-1.5 font-mono-tape text-[10px] leading-none font-medium ${
                selected ? 'text-[#f0c78c]' : 'text-[#8ea4bf]'
              }`}
            >
              {slot.num}
            </span>

            {/* Slot contents */}
            {slot.num === 1 && (
              <>
                <CassetteHotbarIcon active={selected} playing={isPlayingLive} />
                <span
                  className={`mt-0.5 max-w-[90%] truncate font-mono-tape text-[9px] tracking-[0.06em] uppercase ${
                    selected ? 'text-[#f2e2c6]' : 'text-[#b5c6da]'
                  }`}
                >
                  {slot.title}
                </span>
              </>
            )}

            {slot.num === 2 && showTapeInSlot2 && (
              <>
                <LooseTapeHotbarIcon active={selected} />
                <span
                  className={`mt-0.5 max-w-[90%] truncate font-mono-tape text-[9px] tracking-[0.06em] uppercase ${
                    selected ? 'text-[#f2e2c6]' : 'text-[#b5c6da]'
                  }`}
                >
                  {slot.title}
                </span>
              </>
            )}

            {/* Subtle bottom active bar accent */}
            {selected && (
              <span
                aria-hidden="true"
                className="absolute right-2 bottom-0 left-2 h-[2px] bg-[#d8a26a]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
