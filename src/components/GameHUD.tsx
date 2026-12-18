import React, { useRef, useState } from 'react';
import {
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Hand,
  Heart,
  MessageSquare,
  Pause,
  ShieldAlert,
  Star,
  Volume2,
  Zap,
} from 'lucide-react';
import { ActiveDialogue, DialogueOption, HudSnapshot, PoliceCitation } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  dialogue: ActiveDialogue | null;
  citation: PoliceCitation | null;
  onJoystickMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleCamera: () => void;
  onOpenPause: () => void;
  onJump: () => void;
  onPunch: () => void;
  onSprintChange: (active: boolean) => void;
  onPrimaryAction: () => void;
  onVehicleControls: (throttle: number, steer: number) => void;
  onHorn: () => void;
  onSelectDialogueOption: (opt: DialogueOption) => void;
  onCloseDialogue: () => void;
  onDismissCitation: () => void;
}

const RADAR_RADIUS_WORLD = 125;

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  dialogue,
  citation,
  onJoystickMove,
  onLookDelta,
  onToggleCamera,
  onOpenPause,
  onJump,
  onPunch,
  onSprintChange,
  onPrimaryAction,
  onVehicleControls,
  onHorn,
  onSelectDialogueOption,
  onCloseDialogue,
  onDismissCitation,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });
  const vehState = useRef({ gas: false, brake: false, left: false, right: false });

  const syncVehicle = () => {
    const throttle = (vehState.current.gas ? 1 : 0) - (vehState.current.brake ? 1 : 0);
    const steer = (vehState.current.left ? 1 : 0) - (vehState.current.right ? 1 : 0);
    onVehicleControls(throttle, steer);
  };

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onJoystickMove(dx / maxR, -dy / maxR);
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const bindHold = (key: keyof typeof vehState.current) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      vehState.current[key] = true;
      syncVehicle();
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      vehState.current[key] = false;
      syncVehicle();
    },
    onPointerCancel: () => {
      vehState.current[key] = false;
      syncVehicle();
    },
  });

  const toggleSprint = () => {
    const next = !sprintLocked;
    setSprintLocked(next);
    onSprintChange(next);
  };

  // Map world coord to SVG radar coord (0..100, center 50,50)
  const toRadar = (wx: number, wz: number) => {
    const rx = 50 + ((wx - hud.playerX) / RADAR_RADIUS_WORLD) * 48;
    const ry = 50 + ((wz - hud.playerZ) / RADAR_RADIUS_WORLD) * 48;
    return { x: rx, y: ry };
  };

  const arrowDeg = -(hud.playerHeadingRad * 180) / Math.PI + 180;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Fullscreen touch-drag look zone */}
      <div
        className="absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Top HUD Bar */}
      <div className="relative z-10 flex items-start justify-between gap-3 px-3 sm:px-5 pt-3 pointer-events-none">
        {/* Top Left: Radar Minimap + Status Bar */}
        <div className="flex items-start gap-2.5 pointer-events-none">
          {/* GTA-style Minimap Radar */}
          <div className="pointer-events-auto w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-stone-950/90 border-2 border-stone-500/70 overflow-hidden shadow-xl shrink-0 relative">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <rect x="0" y="0" width="100" height="100" fill="#1c271c" />
              {/* River Canal X=135 */}
              <rect
                x={toRadar(122, 0).x}
                y={0}
                width={(26 / RADAR_RADIUS_WORLD) * 48}
                height={100}
                fill="#1d4ed8"
                opacity="0.55"
              />
              {/* Main Roads */}
              <line x1={toRadar(0, -400).x} y1={0} x2={toRadar(0, 400).x} y2={100} stroke="#57534e" strokeWidth="3.2" />
              <line x1={0} y1={toRadar(0, 0).y} x2={100} y2={toRadar(0, 0).y} stroke="#57534e" strokeWidth="2.8" />
              <line x1={0} y1={toRadar(0, -140).y} x2={100} y2={toRadar(0, -140).y} stroke="#78716c" strokeWidth="4" />
              <line x1={0} y1={toRadar(0, 120).y} x2={100} y2={toRadar(0, 120).y} stroke="#78716c" strokeWidth="2.6" />
              <line x1={toRadar(-150, 0).x} y1={0} x2={toRadar(-150, 0).x} y2={100} stroke="#57534e" strokeWidth="2.4" />
              <line x1={toRadar(95, 0).x} y1={0} x2={toRadar(95, 0).x} y2={100} stroke="#57534e" strokeWidth="2.4" />

              {/* Blips */}
              {hud.blips.map((b, i) => {
                const p = toRadar(b.x, b.z);
                if (p.x < 3 || p.x > 97 || p.y < 3 || p.y > 97) return null;
                const fill =
                  b.kind === 'police'
                    ? '#3b82f6'
                    : b.kind === 'pickup'
                    ? '#facc15'
                    : b.kind === 'vehicle'
                    ? '#a8a29e'
                    : '#10b981';
                return <circle key={i} cx={p.x} cy={p.y} r={b.kind === 'police' ? 2.8 : 2.1} fill={fill} />;
              })}

              {/* Player Arrow */}
              <g transform={`translate(50, 50) rotate(${arrowDeg})`}>
                <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#ffffff" stroke="#059669" strokeWidth="1" />
              </g>
            </svg>
            <div className="absolute bottom-0.5 inset-x-0 text-center text-[9px] font-mono-tabular text-stone-300 pointer-events-none">
              N
            </div>
          </div>

          {/* Zone, Time, Taka, Health */}
          <div className="pointer-events-auto bg-stone-950/85 border border-stone-700/70 rounded-xl px-3 py-2 flex flex-col gap-1 text-xs sm:text-sm text-stone-100 shadow-lg max-w-[48vw]">
            <div className="flex items-center gap-2">
              <span className="font-display font-semibold text-emerald-300 truncate">
                {hud.zoneName}
              </span>
              <span className="text-stone-500 hidden md:inline" aria-hidden="true">·</span>
              <span className="font-mono-tabular text-stone-300 hidden md:inline whitespace-nowrap">
                {hud.timeLabel}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono-tabular font-semibold text-amber-300 whitespace-nowrap">
                ৳{hud.taka}
              </span>
              <div className="flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 shrink-0" />
                <div className="w-16 sm:w-20 h-1.5 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{ width: `${Math.max(0, Math.min(100, hud.health))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Wanted Stars, Camera Switch, Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          {hud.wantedLevel > 0 && (
            <div className="bg-red-950/90 border border-red-500/80 rounded-xl px-3 py-2 flex items-center gap-1.5 text-red-200 shadow-lg">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      s <= hud.wantedLevel ? 'fill-amber-400 text-amber-400' : 'text-red-900'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCamera}
            title="Switch Camera (V)"
            className="bg-stone-950/85 hover:bg-stone-900 active:scale-95 border border-stone-700/70 rounded-xl px-3 py-2 flex items-center gap-1.5 text-xs font-medium text-stone-100 shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">{hud.cameraMode === 'third-person' ? '3rd Person' : '1st Person'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPause}
            title="Pause & Settings (Esc)"
            className="bg-stone-950/85 hover:bg-stone-900 active:scale-95 border border-stone-700/70 rounded-xl p-2.5 text-stone-100 shadow-lg shrink-0 cursor-pointer"
            aria-label="Open Pause Menu"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Controls Layer */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between px-4 sm:px-6 pb-4 sm:pb-6 pointer-events-none">
        {/* Bottom Left: Virtual Joystick OR Steer Controls */}
        {!hud.inVehicle ? (
          <div
            ref={joyRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="pointer-events-auto touch-none relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-stone-950/65 border-2 border-stone-400/40 flex items-center justify-center shadow-xl"
            aria-label="Movement Joystick"
          >
            <div className="w-10 h-10 rounded-full border border-stone-500/30 pointer-events-none" />
            <div
              className="absolute w-12 h-12 rounded-full bg-emerald-500/90 border-2 border-white/80 shadow-md pointer-events-none"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              type="button"
              {...bindHold('left')}
              aria-label="Steer Left"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-stone-950/80 active:bg-emerald-700 border border-stone-600/80 flex items-center justify-center text-stone-100 shadow-xl cursor-pointer"
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
            <button
              type="button"
              {...bindHold('right')}
              aria-label="Steer Right"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-stone-950/80 active:bg-emerald-700 border border-stone-600/80 flex items-center justify-center text-stone-100 shadow-xl cursor-pointer"
            >
              <ChevronRight className="w-7 h-7" />
            </button>
          </div>
        )}

        {/* Center Bottom: Speedometer OR Nearby Action Prompt */}
        <div className="pointer-events-none flex flex-col items-center gap-2 mb-1">
          {hud.inVehicle && (
            <div className="bg-stone-950/85 border border-stone-700/70 rounded-xl px-4 py-1.5 text-center shadow-lg">
              <div className="text-[11px] text-stone-400 truncate max-w-[170px]">{hud.vehicleLabel}</div>
              <div className="font-mono-tabular text-base font-bold text-amber-300">
                {hud.speedKmh} km/h
              </div>
            </div>
          )}

          {!hud.inVehicle && hud.nearbyPrompt && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="pointer-events-auto bg-emerald-600 hover:bg-emerald-500 active:scale-95 border border-emerald-300/60 text-white rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-semibold shadow-xl cursor-pointer whitespace-nowrap"
            >
              {hud.nearbyPrompt.type === 'vehicle' ? (
                <Car className="w-4 h-4 shrink-0" />
              ) : (
                <MessageSquare className="w-4 h-4 shrink-0" />
              )}
              <span>{hud.nearbyPrompt.label}</span>
            </button>
          )}
        </div>

        {/* Bottom Right: Combat/Jump/Run OR Driving Controls */}
        {!hud.inVehicle ? (
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              onClick={toggleSprint}
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex flex-col items-center justify-center text-[11px] font-semibold shadow-xl active:scale-95 cursor-pointer ${
                sprintLocked
                  ? 'bg-amber-600 border-amber-300 text-white'
                  : 'bg-stone-950/80 border-stone-600/80 text-stone-200'
              }`}
            >
              <Zap className="w-4 h-4 mb-0.5" />
              <span>Run</span>
            </button>

            <button
              type="button"
              onClick={onPunch}
              title="Punch / Hit NPC (F)"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-rose-700/90 hover:bg-rose-600 active:scale-95 border border-rose-400/70 text-white font-semibold text-xs flex flex-col items-center justify-center shadow-xl cursor-pointer"
            >
              <Hand className="w-5 h-5 mb-0.5" />
              <span>Hit</span>
            </button>

            <button
              type="button"
              onClick={onJump}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-stone-950/85 hover:bg-stone-900 active:scale-95 border border-stone-600/80 text-stone-100 font-semibold text-xs sm:text-sm shadow-xl cursor-pointer"
            >
              Jump
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onHorn}
                className="px-3.5 py-2 rounded-xl bg-stone-950/85 active:scale-95 border border-stone-600/80 text-stone-100 text-xs font-semibold flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-amber-400" />
                <span>Horn</span>
              </button>
              <button
                type="button"
                onClick={onPrimaryAction}
                className="px-3.5 py-2 rounded-xl bg-red-700 hover:bg-red-600 active:scale-95 border border-red-400/60 text-white text-xs font-semibold shadow-lg cursor-pointer"
              >
                Exit
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                {...bindHold('brake')}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-stone-950/85 active:bg-red-700 border border-stone-600/80 text-stone-100 font-semibold text-xs shadow-xl cursor-pointer"
              >
                Brake
              </button>
              <button
                type="button"
                {...bindHold('gas')}
                className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-emerald-700/90 active:bg-emerald-500 border border-emerald-400/70 text-white font-semibold text-sm shadow-xl cursor-pointer"
              >
                Drive
              </button>
            </div>
          </div>
        )}
      </div>

      {/* NPC Dialogue Overlay */}
      {dialogue && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/55 p-4 pointer-events-auto">
          <div className="w-full max-w-lg bg-stone-900 border border-stone-700 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-50">
                  {dialogue.npcName}
                </h2>
                <div className="text-xs text-emerald-400">{dialogue.npcRoleLabel}</div>
              </div>
              <div className="font-mono-tabular text-xs font-semibold text-amber-300">
                Pocket: ৳{hud.taka}
              </div>
            </div>

            <p className="text-sm text-stone-200 leading-relaxed py-2 border-y border-stone-800">
              “{dialogue.text}”
            </p>

            <div className="mt-4 flex flex-col gap-2">
              {dialogue.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectDialogueOption(opt)}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    opt.action === 'close'
                      ? 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                      : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {dialogue.options.length === 0 && (
                <button
                  type="button"
                  onClick={onCloseDialogue}
                  className="w-full px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-sm font-medium cursor-pointer"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Non-Graphic Police Fine Modal */}
      {citation && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
          <div className="w-full max-w-md bg-stone-900 border border-blue-700/70 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 text-blue-400 mb-2">
              <ShieldAlert className="w-5 h-5" />
              <span className="text-xs font-semibold tracking-wide">
                Talshahar Police Thana
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-stone-50">
              Busted — Traffic & Peace Fine
            </h2>
            <p className="mt-2 text-sm text-stone-300 leading-relaxed">
              {citation.reason}
            </p>
            <div className="mt-4 py-2.5 px-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between text-sm">
              <span className="text-stone-400">Fine Deducted</span>
              <span className="font-mono-tabular font-bold text-amber-300">
                ৳{citation.fineTaka}
              </span>
            </div>
            <button
              type="button"
              onClick={onDismissCitation}
              className="mt-5 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm cursor-pointer"
            >
              Acknowledge & Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
