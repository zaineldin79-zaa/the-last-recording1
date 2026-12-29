export type GameMode = 'title' | 'playing' | 'paused' | 'sleeping' | 'ending';

export type StoryStage =
  | 'drink_water'
  | 'place_glass'
  | 'check_table'
  | 'go_to_sleep'
  | 'wake_up'
  | 'listen_cassette'
  | 'tape_playing'
  | 'aftermath';

export type CassetteStage = 0 | 1 | 2 | 3 | 4 | 5;

export type FollowMusicPhase =
  | 'none'
  | 'react_voice'
  | 'pause_silence'
  | 'hear_music'
  | 'walk_to_door'
  | 'walk_hallway'
  | 'arrived_parents';

export interface InteractableMeta {
  id: string;
  label: string;
  action: string;
  enabled: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  storyStage: StoryStage;
  objective: string;
  clockText: string;
  act: 1 | 2;
  pointerLocked: boolean;
  holdingGlass: boolean;
  lampOn: boolean;
  muted: boolean;
  hovered: { id: string; label: string; action: string } | null;
  monologue: string | null;
  subtitle: { text: string; speaker: 'voice' | 'cue' | 'thought' } | null;
  tapePlaying: boolean;
  tapeStage: CassetteStage;
  tapeElapsed: number;
  tapeDuration: number;
  inventoryOpen: boolean;
  selectedInventoryItem: 'player' | 'cassette';
  activeHotbarSlot: 0 | 1 | 2 | 3;
  playerEquipped: boolean;
  inspectingPlayer: boolean;
  hasCassetteItem: boolean;
  cassetteInserted: boolean;
  playerDoorOpen: boolean;
  playerStopped: boolean;
  sleepFade: number; // 0 = awake, 1 = black
  frostVignette: number; // 0 = subtle, 1 = icy climax
  endRevealUnlocked: boolean;
  followPhase: FollowMusicPhase;
  bedroomDoorOpen: boolean;
  musicProximity: number; // 0 = faint far, 1 = right outside parents' door
  inspectLabel: { title: string; body: string } | null;
}

export interface TapeCue {
  start: number;
  end: number;
  stage: CassetteStage;
  speaker: 'voice' | 'cue' | 'thought';
  text: string;
  speakText?: string;
}

export const TAPE_DURATION = 37.88;

export const TAPE_TIMELINE: TapeCue[] = [
  // STAGE 1 — THE MUSIC
  {
    start: 0.2,
    end: 3.9,
    stage: 1,
    speaker: 'cue',
    text: '[ PLAY · A crackling vintage winter song begins ]',
  },
  {
    start: 4.1,
    end: 7.9,
    stage: 1,
    speaker: 'thought',
    text: '♪ "Snow falls like whispers..." ♪',
  },

  // STAGE 2 — THE HIDDEN VOICE (underneath the music)
  {
    start: 8.0,
    end: 10.6,
    stage: 2,
    speaker: 'voice',
    text: '"Hello? Is this thing working?"',
  },
  {
    start: 10.8,
    end: 13.8,
    stage: 2,
    speaker: 'voice',
    text: '"I don\'t know if anyone can hear this."',
  },
  {
    start: 14.0,
    end: 17.7,
    stage: 2,
    speaker: 'voice',
    text: '"If you\'re listening... please, don\'t follow the—"',
  },

  // STAGE 3 — THE INTERRUPTION (abrupt tape cut / static)
  {
    start: 17.8,
    end: 18.9,
    stage: 3,
    speaker: 'cue',
    text: '[ The tape cuts sharply with a burst of static ]',
  },

  // STAGE 4 — THE WARNING (clear voice after interruption)
  {
    start: 19.0,
    end: 22.7,
    stage: 4,
    speaker: 'voice',
    text: '"Wait... No. No, that\'s not supposed to happen."',
  },
  {
    start: 22.8,
    end: 24.8,
    stage: 4,
    speaker: 'voice',
    text: '"How did you find this?"',
  },
  {
    start: 25.0,
    end: 30.8,
    stage: 4,
    speaker: 'voice',
    text: '"No, no, listen to me. If you want to know what happened to your life... follow the music."',
  },
  {
    start: 31.0,
    end: 34.4,
    stage: 4,
    speaker: 'voice',
    text: '"Follow the music."',
  },
  {
    start: 34.6,
    end: 37.6,
    stage: 4,
    speaker: 'cue',
    text: '[ Static fades to silence · the deck clicks off ]',
  },
];
