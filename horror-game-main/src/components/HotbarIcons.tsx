/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function CassetteHotbarIcon({ active, playing }: { active: boolean; playing: boolean }) {
  return (
    <svg
      viewBox="0 0 40 28"
      className="h-6 w-9 sm:h-7 sm:w-10"
      aria-hidden="true"
    >
      {/* Outer 1980s body */}
      <rect
        x="2"
        y="2"
        width="36"
        height="24"
        rx="2"
        fill={active ? '#343b45' : '#252a32'}
        stroke={active ? '#c9d6e5' : '#6c7a8c'}
        strokeWidth="1.2"
      />
      {/* Cassette window */}
      <rect
        x="5"
        y="5"
        width="21"
        height="12"
        rx="1"
        fill="#10141a"
        stroke="#4f5a68"
        strokeWidth="0.9"
      />
      {/* Dual spindles / reels */}
      <circle cx="11.5" cy="11" r="2.6" fill="none" stroke="#9aa8ba" strokeWidth="1" />
      <circle cx="19.5" cy="11" r="2.6" fill="none" stroke="#9aa8ba" strokeWidth="1" />
      {/* Speaker louver lines */}
      <line x1="29" y1="6" x2="35" y2="6" stroke="#788596" strokeWidth="1" />
      <line x1="29" y1="9" x2="35" y2="9" stroke="#788596" strokeWidth="1" />
      <line x1="29" y1="12" x2="35" y2="12" stroke="#788596" strokeWidth="1" />
      <line x1="29" y1="15" x2="35" y2="15" stroke="#788596" strokeWidth="1" />
      {/* Transport keys strip */}
      <rect x="5" y="19.5" width="4.5" height="3.2" fill="#b83b32" />
      <rect x="10.8" y="19.5" width="4.5" height="3.2" fill="#6f7986" />
      <rect x="16.6" y="19.5" width="4.5" height="3.2" fill="#b59457" />
      {/* Status LED */}
      <circle cx="33" cy="21.1" r="1.7" fill={playing ? '#ff4430' : '#4a1b17'} />
    </svg>
  );
}

export function LooseTapeHotbarIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 40 26"
      className="h-5 w-8 sm:h-6 sm:w-9"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="3"
        width="36"
        height="20"
        rx="1.8"
        fill={active ? '#2b2d32' : '#1f2126'}
        stroke={active ? '#e2c28b' : '#7a756c'}
        strokeWidth="1.2"
      />
      {/* Ivory label */}
      <rect x="5.5" y="5.5" width="29" height="7" rx="0.6" fill="#d5c6a8" />
      {/* Reels */}
      <circle cx="13" cy="16" r="2.8" fill="#111317" stroke="#8a7254" strokeWidth="1.1" />
      <circle cx="27" cy="16" r="2.8" fill="#111317" stroke="#6f5a42" strokeWidth="1.1" />
      <line x1="15.8" y1="16" x2="24.2" y2="16" stroke="#3c3024" strokeWidth="1.4" />
    </svg>
  );
}
