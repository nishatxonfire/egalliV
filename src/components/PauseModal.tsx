import React from 'react';
import { RotateCcw, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings, GraphicsQuality, PlayerProgress } from '../game/types';

interface PauseModalProps {
  settings: GameSettings;
  progress: PlayerProgress;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
  onResume: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  settings,
  progress,
  onUpdateSettings,
  onResetProgress,
  onResume,
}) => {
  const setQuality = (quality: GraphicsQuality) => {
    const drawDistance = quality === 'low' ? 140 : quality === 'medium' ? 210 : 290;
    const shadows = quality !== 'low';
    onUpdateSettings({ ...settings, quality, drawDistance, shadows });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-stone-900 border border-stone-700 rounded-2xl p-5 sm:p-6 text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-stone-800">
          <div>
            <h2 className="font-display text-xl font-bold text-stone-50">
              Talshahar Open World
            </h2>
            <p className="text-xs text-stone-400">
              Game Paused · Progress Saved Locally
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 cursor-pointer"
            aria-label="Resume Game"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Local Progress Summary */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-stone-950 border border-stone-800 rounded-xl p-3">
          <div>
            <div className="text-[11px] text-stone-400">Balance</div>
            <div className="font-mono-tabular text-sm font-bold text-amber-300">
              ৳{progress.taka}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Cha Cups</div>
            <div className="font-mono-tabular text-sm font-bold text-emerald-300">
              {progress.teaDrunk}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-stone-400">Distance</div>
            <div className="font-mono-tabular text-sm font-bold text-stone-200">
              {Math.round(progress.distanceWalked + progress.distanceDriven)}m
            </div>
          </div>
        </div>

        {/* Graphics Settings */}
        <div className="mt-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-300 mb-2.5">
            <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
            <span>Graphics & Performance</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize border transition cursor-pointer ${
                  settings.quality === q
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-stone-800 border-stone-700 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, shadows: !settings.shadows })}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-medium cursor-pointer"
            >
              <span>Shadows</span>
              <span className={settings.shadows ? 'text-emerald-400 font-semibold' : 'text-stone-400'}>
                {settings.shadows ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-medium cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                {settings.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Audio
              </span>
              <span className={settings.soundEnabled ? 'text-emerald-400 font-semibold' : 'text-stone-400'}>
                {settings.soundEnabled ? 'On' : 'Muted'}
              </span>
            </button>
          </div>
        </div>

        {/* District & Controls Guide */}
        <div className="mt-5 text-xs text-stone-400 bg-stone-950/70 border border-stone-800 rounded-xl p-3 space-y-1.5">
          <div className="font-semibold text-stone-300">Map Districts</div>
          <div>Talshahar Natun Bazar · Highway & Filling Station · River Khal Bridges · High School · West Brick Kiln</div>
          <div className="font-semibold text-stone-300 pt-1">Controls</div>
          <div>Mobile: Joystick to move · Drag screen to look · Hit button to fight NPCs · Enter moving traffic vehicles</div>
          <div>Keyboard: WASD / Arrows · Shift Sprint · Space Jump · F Punch · E Talk/Drive · V Camera · H Horn</div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onResetProgress}
            className="px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-red-900/60 border border-stone-700 text-xs font-medium text-stone-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Village Save</span>
          </button>

          <button
            type="button"
            onClick={onResume}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
