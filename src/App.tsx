import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { GameHUD } from './components/GameHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { PauseModal } from './components/PauseModal';
import { TalshaharEngine } from './game/engine';
import {
  loadProgress,
  loadSettings,
  resetProgress,
  saveProgress,
  saveSettings,
} from './game/storage';
import {
  ActiveDialogue,
  DialogueOption,
  GameSettings,
  HudSnapshot,
  PlayerProgress,
  PoliceCitation,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  zoneName: 'Talshahar Natun Bazar',
  taka: 250,
  health: 100,
  wantedLevel: 0,
  wantedTimer: 0,
  cameraMode: 'third-person',
  inVehicle: false,
  vehicleLabel: '',
  speedKmh: 0,
  timeLabel: '10:30 AM',
  nearbyPrompt: null,
  headingDeg: 0,
  playerHeadingRad: Math.PI,
  playerX: -6,
  playerZ: 18,
  blips: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TalshaharEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [loadPct, setLoadPct] = useState(5);
  const [loadStage, setLoadStage] = useState('Initializing Talshahar Open World...');
  const [worldReady, setWorldReady] = useState(false);
  const [enteredGame, setEnteredGame] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dialogue, setDialogue] = useState<ActiveDialogue | null>(null);
  const [citation, setCitation] = useState<PoliceCitation | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerWidth < 640 && window.innerHeight > window.innerWidth * 1.15);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const initialSettings = loadSettings();
    const initialProgress = loadProgress();

    const engine = new TalshaharEngine(container, initialSettings, initialProgress, {
      onLoadProgress: (pct, stage) => {
        setLoadPct(pct);
        setLoadStage(stage);
        if (pct >= 100) setWorldReady(true);
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onDialogueOpen: (dlg) => {
        setDialogue(dlg);
      },
      onPoliceCitation: (cit) => {
        setCitation(cit);
      },
      onProgressSave: (prog) => {
        setProgress(prog);
        saveProgress(prog);
      },
      onPauseRequest: () => {
        setPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;
    engine.init();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleEnterWorld = useCallback(() => {
    engineRef.current?.unlockAudio();
    setEnteredGame(true);
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = resetProgress();
    setProgress(fresh);
    engineRef.current?.resetToDefaultPosition();
    setPaused(false);
    engineRef.current?.setPaused(false);
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.unlockAudio();
    setPaused(false);
    engineRef.current?.setPaused(false);
  }, []);

  const handleOpenPause = useCallback(() => {
    setPaused(true);
    engineRef.current?.setPaused(true);
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
    setSettings((prev) => {
      const next: GameSettings = {
        ...prev,
        cameraMode: prev.cameraMode === 'third-person' ? 'first-person' : 'third-person',
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleSelectDialogueOption = useCallback((opt: DialogueOption) => {
    if (opt.action === 'close') {
      setDialogue(null);
      engineRef.current?.closeDialogue();
      return;
    }
    const result = engineRef.current?.applyDialogueAction(opt);
    if (result) {
      setDialogue((prev) =>
        prev
          ? {
              ...prev,
              text: result.message,
              options: [{ label: 'Thank you', action: 'close', reply: '' }],
            }
          : null
      );
    }
  }, []);

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-stone-950">
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {!enteredGame && (
        <LoadingScreen
          progress={loadPct}
          stage={loadStage}
          ready={worldReady}
          onEnterWorld={handleEnterWorld}
        />
      )}

      {enteredGame && isPortraitMobile && !portraitDismissed && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 bg-stone-900 border border-amber-500/60 rounded-xl px-3.5 py-2 flex items-center gap-2.5 text-xs text-stone-100 shadow-xl max-w-[90vw]">
          <RotateCw className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Rotate to landscape for best mobile controls</span>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="text-amber-300 font-semibold px-1.5 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {enteredGame && !paused && !contextLost && (
        <GameHUD
          hud={hud}
          dialogue={dialogue}
          citation={citation}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addCameraLookDelta(dx, dy)}
          onToggleCamera={handleToggleCamera}
          onOpenPause={handleOpenPause}
          onJump={() => engineRef.current?.triggerJump()}
          onPunch={() => engineRef.current?.triggerPunch()}
          onSprintChange={(active) => engineRef.current?.setMobileSprint(active)}
          onPrimaryAction={() => engineRef.current?.triggerPrimaryAction()}
          onVehicleControls={(t, s) => engineRef.current?.setVehicleControls(t, s)}
          onHorn={() => engineRef.current?.triggerHorn()}
          onSelectDialogueOption={handleSelectDialogueOption}
          onCloseDialogue={() => {
            setDialogue(null);
            engineRef.current?.closeDialogue();
          }}
          onDismissCitation={() => setCitation(null)}
        />
      )}

      {enteredGame && paused && (
        <PauseModal
          settings={settings}
          progress={progress}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onResume={handleResume}
        />
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6 text-center">
          <div className="max-w-sm bg-stone-900 border border-stone-700 rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-stone-100">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-sm text-stone-400">
              Your browser paused WebGL rendering. Reload or wait a moment to restore Talshahar Natun Bazar.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
