import React from 'react';
import { Compass } from 'lucide-react';

interface LoadingScreenProps {
  progress: number;
  stage: string;
  ready: boolean;
  onEnterWorld: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  stage,
  ready,
  onEnterWorld,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950 text-stone-100 p-6">
      <div className="w-full max-w-md border border-stone-800 bg-stone-900 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 text-emerald-400 mb-3">
          <Compass className="w-6 h-6 shrink-0" />
          <span className="text-xs font-medium tracking-wide text-emerald-300">
            Rural Bangladesh 3D Simulator
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-stone-50">
          Talshahar Open World
        </h1>
        <p className="mt-2 text-sm text-stone-400 leading-relaxed">
          Explore Talshahar Natun Bazar, drive village vehicles, talk with local shopkeepers, and roam the countryside.
        </p>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-stone-400 mb-2">
            <span className="truncate pr-2">{stage}</span>
            <span className="font-mono-tabular text-stone-200">{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-2 bg-stone-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="text-xs text-stone-400">
            Best played in landscape view
          </div>
          {ready && (
            <button
              type="button"
              onClick={onEnterWorld}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enter Village
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
