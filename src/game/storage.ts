import { GameSettings, PlayerProgress } from './types';

const SETTINGS_KEY = 'talshahar_settings_v2';
const PROGRESS_KEY = 'talshahar_progress_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'medium',
  shadows: true,
  drawDistance: 210,
  soundEnabled: true,
  cameraMode: 'third-person',
  joystickSensitivity: 1.0,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  taka: 250,
  health: 100,
  teaDrunk: 0,
  distanceWalked: 0,
  distanceDriven: 0,
  playerX: -6,
  playerZ: 18,
  timeOfDay: 10.5,
};

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = { ...DEFAULT_PROGRESS };
  saveProgress(fresh);
  return fresh;
}
