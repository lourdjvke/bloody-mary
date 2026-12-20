import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Eye,
  Heart,
  Menu,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { GRENADES } from '../game/data';
import { CombatEngine } from '../game/engine/CombatEngine';
import { GameSettings, GrenadeType, HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot | null;
  engine: CombatEngine | null;
  settings: GameSettings;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onExitMatch: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  engine,
  settings,
  onToggleMute,
  onOpenSettings,
  onExitMatch,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [paused, setPaused] = useState(false);
  const [showBoard, setShowBoard] = useState(false);

  // Tab scoreboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowBoard(true);
      } else if (e.code === 'Escape') {
        setPaused((p) => {
          const next = !p;
          engine?.setPaused(next);
          return next;
        });
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Tab') setShowBoard(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [engine]);

  // Draw live tactical minimap
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas || !hud) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(13, 17, 23, 0.88)';
    ctx.fillRect(0, 0, size, size);

    const scale = (size / 2 - 6) / Math.max(10, hud.mapHalfSize);
    const toMap = (wx: number, wz: number) => [size / 2 + wx * scale, size / 2 + wz * scale];

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = (i * size) / 4;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Walls / Buildings
    ctx.fillStyle = 'rgba(148,163,184,0.34)';
    for (const w of hud.mapWalls) {
      const [mx, mz] = toMap(w.x - w.w / 2, w.z - w.d / 2);
      ctx.fillRect(mx, mz, Math.max(2, w.w * scale), Math.max(2, w.d * scale));
    }

    // BR Safe Zone
    if (hud.mode === 'br') {
      const [zx, zz] = toMap(hud.safeZoneCenterX, hud.safeZoneCenterZ);
      ctx.strokeStyle = '#d92638';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(zx, zz, hud.safeZoneRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Objectives
    for (const obj of hud.objectives) {
      if (!obj.active) continue;
      const [ox, oz] = toMap(obj.x, obj.z);
      ctx.fillStyle = obj.owner === 'alpha' ? '#3b82f6' : obj.owner === 'bravo' ? '#d92638' : '#e5a00d';
      ctx.beginPath();
      ctx.arc(ox, oz, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(obj.label, ox, oz + 3);
    }

    // Blips
    for (const b of hud.minimapBlips) {
      const [bx, bz] = toMap(b.x, b.z);
      if (b.isPlayer) {
        // Player view cone
        const yaw = b.yaw || 0;
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(-yaw);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-9, -18);
        ctx.lineTo(9, -18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (b.team === 'vehicle') {
        const vColor = b.vehicleType === 'tank' ? '#d92638' : b.vehicleType === 'bike' ? '#f59e0b' : '#facc15';
        const vLabel = b.label || (b.vehicleType === 'tank' ? 'T' : b.vehicleType === 'bike' ? 'B' : 'M');
        ctx.fillStyle = vColor;
        ctx.fillRect(bx - 5, bz - 5, 10, 10);
        ctx.strokeStyle = '#0b0d10';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 5, bz - 5, 10, 10);
        ctx.fillStyle = b.vehicleType === 'tank' ? '#ffffff' : '#0b0d10';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(vLabel, bx, bz + 3);
      } else if (b.team === 'pickup') {
        ctx.fillStyle = 'rgba(229,160,13,0.75)';
        ctx.fillRect(bx - 1.5, bz - 1.5, 3, 3);
      } else {
        ctx.fillStyle = b.team === 'alpha' ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, bz, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [hud]);

  if (!hud) return null;

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engine?.setTouchMove(0, 0);
  };

  const updateJoy = (cx: number, cy: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = cx - ox;
    let dy = cy - oy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    engine?.setTouchMove(dx / maxR, -dy / maxR);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };
  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    engine?.applyLookDelta(dx * 1.45, dy * 1.45);
  };
  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) lookPointerId.current = null;
  };

  const opacity = settings.hud.opacity;
  const scale = settings.hud.buttonScale;
  const isLeft = settings.hud.leftHanded;
  const showSniperScope = hud.adsAmount > 0.72 && hud.scopeType === 'sniper';

  const resumeGame = () => {
    setPaused(false);
    engine?.setPaused(false);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none">
      {/* Right-half touch drag look pad */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className={`pointer-events-auto absolute top-14 bottom-0 w-1/2 ${isLeft ? 'left-0' : 'right-0'}`}
        style={{ touchAction: 'none' }}
      />

      {/* Flashbang whiteout */}
      {hud.flashBlind > 0.01 && (
        <div
          className="absolute inset-0 bg-white pointer-events-none"
          style={{ opacity: Math.min(0.96, hud.flashBlind) }}
        />
      )}

      {/* Stun tint */}
      {hud.stunAmount > 0.02 && (
        <div
          className="absolute inset-0 bg-[#38bdf8]/25 pointer-events-none"
          style={{ opacity: hud.stunAmount }}
        />
      )}

      {/* Damage vignette */}
      {(hud.damageFlash > 0.01 || hud.inGasZone) && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(217,38,56,${Math.max(hud.damageFlash * 0.75, hud.inGasZone ? 0.55 : 0)})`,
          }}
        />
      )}

      {/* Heavy crimson blood splatter screen overlay */}
      {hud.bloodScreenAlpha > 0.01 && (
        <svg
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ opacity: Math.min(0.92, hud.bloodScreenAlpha) }}
        >
          <defs>
            <radialGradient id="bm-edge-blood" cx="50%" cy="50%" r="65%">
              <stop offset="52%" stopColor="rgba(120,0,12,0)" />
              <stop offset="85%" stopColor="rgba(125,8,18,0.52)" />
              <stop offset="100%" stopColor="rgba(78,0,8,0.88)" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="1000" height="600" fill="url(#bm-edge-blood)" />
          {Array.from({ length: 14 }).map((_, i) => {
            const seed = (hud.bloodHitId * 31 + i * 73) % 997;
            const side = i % 4;
            const t = (seed % 100) / 100;
            const cx = side === 0 ? 28 + (seed % 90) : side === 1 ? 882 + (seed % 90) : 70 + t * 860;
            const cy = side === 2 ? 22 + (seed % 70) : side === 3 ? 508 + (seed % 70) : 50 + t * 500;
            const r = 14 + (seed % 34);
            const dropLen = 20 + (seed % 58);
            const fill = i % 3 === 0 ? '#5c050e' : i % 3 === 1 ? '#8c0d19' : '#b81424';
            return (
              <g key={`${hud.bloodHitId}-${i}`} fill={fill}>
                <ellipse cx={cx} cy={cy} rx={r} ry={r * (0.72 + ((seed % 35) / 100))} transform={`rotate(${seed % 180} ${cx} ${cy})`} />
                <ellipse cx={cx + ((seed % 26) - 13)} cy={cy + r * 0.65} rx={r * 0.24} ry={dropLen * 0.5} opacity={0.82} />
                <circle cx={cx + ((seed % 64) - 32)} cy={cy + ((seed % 54) - 27)} r={2.5 + (seed % 6)} opacity={0.9} />
                <circle cx={cx - ((seed % 48) - 24)} cy={cy + ((seed % 62) - 31)} r={1.8 + (seed % 4)} opacity={0.85} />
              </g>
            );
          })}
        </svg>
      )}

      {/* Sniper Scope Reticle Overlay */}
      {showSniperScope && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background: 'radial-gradient(circle, transparent 28%, rgba(0,0,0,0.96) 36%)',
            }}
          />
          <div className="absolute w-[62vh] h-[1px] bg-black/80" />
          <div className="absolute h-[62vh] w-[1px] bg-black/80" />
          <div className="absolute w-2 h-2 rounded-full bg-[#d92638]" />
        </div>
      )}

      {/* Dynamic Center Crosshair & Hit Markers */}
      {hud.phase === 'active' && !showSniperScope && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-12 h-12 flex items-center justify-center">
            {hud.adsAmount < 0.75 && (
              <>
                <div className="absolute w-[2px] h-2.5 bg-white/90" style={{ transform: `translateY(${-hud.spreadPx}px)` }} />
                <div className="absolute w-[2px] h-2.5 bg-white/90" style={{ transform: `translateY(${hud.spreadPx}px)` }} />
                <div className="absolute h-[2px] w-2.5 bg-white/90" style={{ transform: `translateX(${-hud.spreadPx}px)` }} />
                <div className="absolute h-[2px] w-2.5 bg-white/90" style={{ transform: `translateX(${hud.spreadPx}px)` }} />
              </>
            )}
            <div className={`w-1.5 h-1.5 rounded-full ${hud.scopeType === 'reddot' || hud.scopeType === 'holo' ? 'bg-[#ff2233]' : 'bg-white/90'}`} />

            {hud.hitMarker !== 'none' && (
              <svg viewBox="0 0 40 40" className="absolute w-9 h-9">
                <g
                  stroke={hud.hitMarker === 'kill' ? '#d92638' : hud.hitMarker === 'headshot' ? '#e5a00d' : '#ffffff'}
                  strokeWidth={hud.hitMarker === 'kill' ? 3 : 2.2}
                  strokeLinecap="round"
                >
                  <line x1="8" y1="8" x2="15" y2="15" />
                  <line x1="32" y1="8" x2="25" y2="15" />
                  <line x1="8" y1="32" x2="15" y2="25" />
                  <line x1="32" y1="32" x2="25" y2="25" />
                </g>
              </svg>
            )}
          </div>
          {hud.isReloading && (
            <div className="mt-1 w-16 h-1 bg-black/55 mx-auto overflow-hidden">
              <div className="h-full bg-[#e5a00d]" style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
        {/* Left: Minimap + Teammates */}
        <div className="flex flex-col gap-1.5">
          <div className="relative border border-white/20 bg-[#0b0d10]/85 overflow-hidden">
            <canvas ref={minimapRef} width={108} height={108} className="w-[88px] h-[88px] sm:w-[108px] sm:h-[108px] block" />
          </div>
          {settings.showFps && (
            <div className="font-mono-num text-[10px] text-[#cbd5e1] bg-[#0b0d10]/80 px-1.5 py-0.5 w-fit">
              {hud.fps} FPS
            </div>
          )}
          <div className="hidden md:flex flex-col gap-1 w-28">
            {hud.teammates.slice(0, 3).map((tm) => (
              <div key={tm.id} className="bg-[#0b0d10]/72 px-1.5 py-0.5 border border-white/10">
                <div className="flex justify-between text-[9px] text-[#e2e8f0]">
                  <span className="truncate">{tm.name}</span>
                  <span className="font-mono-num">{tm.alive ? tm.health : 'OUT'}</span>
                </div>
                <div className="w-full h-1 bg-white/10 mt-0.5">
                  <div className="h-full bg-[#38bdf8]" style={{ width: `${tm.alive ? tm.health : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Score / Timer / Objectives */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-3 px-4 py-1.5 bg-[#0b0d10]/85 border border-white/14">
            {hud.mode === 'br' ? (
              <>
                <span className="text-xs text-[#98a2b3]">Alive</span>
                <span className="font-display font-bold text-xl text-white leading-none">{hud.aliveCount}</span>
                <span className="text-white/25">|</span>
                <span className="font-mono-num text-sm text-[#e5a00d]">{formatTime(hud.timeRemaining)}</span>
              </>
            ) : hud.mode === 'ffa' ? (
              <>
                <span className="text-xs text-[#98a2b3]">Kills</span>
                <span className="font-mono-num font-bold text-lg text-[#38bdf8]">{hud.kills}/{hud.scoreLimit}</span>
                <span className="text-white/25">|</span>
                <span className="font-mono-num text-sm text-white">{formatTime(hud.timeRemaining)}</span>
              </>
            ) : (
              <>
                <span className="font-mono-num font-bold text-lg text-[#38bdf8] min-w-[2ch] text-right">
                  {hud.alphaScore}
                </span>
                <span className="font-mono-num text-sm text-white px-2 border-x border-white/15">
                  {formatTime(hud.timeRemaining)}
                </span>
                <span className="font-mono-num font-bold text-lg text-[#d92638] min-w-[2ch]">
                  {hud.bravoScore}
                </span>
              </>
            )}
          </div>

          {hud.objectives.some((o) => o.active) && (
            <div className="flex items-center gap-1.5">
              {hud.objectives
                .filter((o) => o.active)
                .map((o) => (
                  <div
                    key={o.id}
                    className={`w-6 h-6 flex items-center justify-center font-display font-bold text-xs border ${
                      o.owner === 'alpha'
                        ? 'bg-[#3b82f6] border-[#93c5fd] text-white'
                        : o.owner === 'bravo'
                          ? 'bg-[#d92638] border-[#fda4af] text-white'
                          : 'bg-[#0b0d10]/85 border-[#e5a00d] text-[#e5a00d]'
                    }`}
                  >
                    {o.label}
                  </div>
                ))}
            </div>
          )}

          {hud.roundStatusText && (
            <div className="text-[11px] font-semibold text-[#e5a00d] bg-[#0b0d10]/80 px-2.5 py-0.5 border border-[#e5a00d]/40">
              {hud.roundStatusText}
            </div>
          )}

          {hud.statusBanner && (
            <div className="mt-1 px-3 py-1 bg-[#d92638]/92 text-white font-display font-bold text-sm tracking-wider">
              {hud.statusBanner}
            </div>
          )}

          {hud.inGasZone && (
            <div className="px-3 py-0.5 bg-[#d92638] text-white text-[11px] font-bold">
              OUTSIDE SAFE ZONE — MOVE IN
            </div>
          )}
        </div>

        {/* Right: Utility Buttons + Kill Feed */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => engine?.togglePerspective()}
              title="Toggle FPP/TPP (V)"
              className="h-9 px-2.5 bg-[#0b0d10]/85 hover:bg-[#1e2530] border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {hud.perspective.toUpperCase()}
            </button>
            <button
              onClick={onToggleMute}
              className="h-9 w-9 bg-[#0b0d10]/85 hover:bg-[#1e2530] border border-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              {settings.muted ? <VolumeX className="w-4 h-4 text-[#d92638]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowBoard((s) => !s)}
              className="h-9 px-2.5 bg-[#0b0d10]/85 hover:bg-[#1e2530] border border-white/15 text-[11px] font-mono-num text-white cursor-pointer"
            >
              {hud.kills}/{hud.deaths}
            </button>
            <button
              onClick={() => {
                setPaused(true);
                engine?.setPaused(true);
              }}
              className="h-9 w-9 bg-[#0b0d10]/85 hover:bg-[#1e2530] border border-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {/* Kill Feed */}
          <div className="hidden sm:flex flex-col items-end gap-1 max-w-[210px]">
            {hud.killFeed.slice(0, 4).map((kf) => (
              <div
                key={kf.id}
                className="text-[10px] px-2 py-0.5 bg-[#0b0d10]/80 border border-white/10 text-white truncate max-w-full"
              >
                <span className={kf.killerTeam === 'alpha' ? 'text-[#38bdf8] font-semibold' : 'text-[#ef4444] font-semibold'}>
                  {kf.killer}
                </span>
                <span className="text-[#98a2b3] mx-1">{kf.headshot ? 'HS' : kf.weapon}</span>
                <span className="text-[#e2e8f0]">{kf.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* C-130 Cargo Plane Drop UI */}
      {hud.phase === 'plane' && (
        <div className="pointer-events-auto absolute top-24 left-1/2 -translate-x-1/2 w-[280px] sm:w-[340px] bg-[#0b0d10]/90 border border-[#e5a00d]/60 px-4 py-3 text-center flex flex-col gap-2">
          <div className="text-[10px] text-[#e5a00d] font-semibold tracking-widest uppercase">
            C-130 DROP FLIGHT · {hud.altitude}m
          </div>
          <div className="w-full h-1.5 bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#e5a00d]"
              style={{ width: `${Math.min(100, Math.round(hud.planeProgress * 100))}%` }}
            />
          </div>
          <button
            onClick={() => engine?.triggerJump()}
            className="w-full py-2.5 bg-[#d92638] hover:bg-[#ef3346] text-white font-display font-bold text-xl tracking-wider cursor-pointer"
          >
            JUMP FROM PLANE (SPACE)
          </button>
        </div>
      )}

      {/* BR Freefall & Parachute UI */}
      {(hud.phase === 'freefall' || hud.phase === 'deploying') && (
        <div className="pointer-events-auto absolute top-24 left-1/2 -translate-x-1/2 bg-[#0b0d10]/88 border border-[#e5a00d]/60 px-5 py-2.5 text-center flex flex-col items-center gap-1.5">
          <div className="text-[10px] text-[#e5a00d] font-semibold tracking-widest uppercase">
            {hud.phase === 'freefall' ? 'FREEFALL' : 'PARACHUTE DEPLOYED'}
          </div>
          <div className="font-mono-num text-3xl font-bold text-white leading-none">{hud.altitude}m</div>
          {hud.phase === 'freefall' && (
            <button
              onClick={() => engine?.triggerJump()}
              className="mt-1 px-5 py-2 bg-[#e5a00d] hover:bg-[#f2b123] text-black font-display font-bold text-lg tracking-wider cursor-pointer whitespace-nowrap"
            >
              OPEN CHUTE (SPACE)
            </button>
          )}
        </div>
      )}

      {/* Contextual Interact Prompt */}
      {hud.interactPrompt && hud.phase === 'active' && (
        <button
          onClick={() => engine?.triggerInteract()}
          className="pointer-events-auto absolute left-1/2 bottom-36 -translate-x-1/2 px-5 py-2.5 bg-[#e5a00d] hover:bg-[#f5b423] text-black font-display font-bold text-lg tracking-wider cursor-pointer whitespace-nowrap"
        >
          {hud.interactPrompt}
        </button>
      )}

      {/* Vehicle HUD readout */}
      {hud.inVehicle && (
        <div className="absolute left-1/2 bottom-24 -translate-x-1/2 px-5 py-2.5 bg-[#0b0d10]/90 border border-white/25 flex flex-col gap-1.5 min-w-[240px]">
          <div className="flex items-center justify-between gap-4">
            <span className="font-display font-bold text-lg text-[#e5a00d] tracking-wider uppercase">
              {hud.vehicleName || hud.vehicleType?.toUpperCase()}
            </span>
            <span className="font-mono-num text-lg font-bold text-white">{hud.vehicleSpeed} KM/H</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[#98a2b3] w-6">HP</span>
            <div className="flex-1 h-2 bg-white/15">
              <div
                className={`h-full ${hud.vehicleHealth < 100 ? 'bg-[#d92638]' : 'bg-emerald-400'}`}
                style={{
                  width: `${Math.min(100, Math.round((hud.vehicleHealth / (hud.vehicleType === 'tank' ? 520 : hud.vehicleType === 'bike' ? 140 : 280)) * 100))}%`,
                }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-white w-9 text-right">{Math.max(0, Math.round(hud.vehicleHealth))}</span>
          </div>
          {hud.vehicleType === 'tank' && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-[10px] font-semibold text-[#fca5a5] whitespace-nowrap">120MM CANNON</span>
              <div className="flex-1 h-1.5 bg-white/15">
                <div
                  className={`h-full ${hud.vehicleAmmoCooldown <= 0 ? 'bg-[#e5a00d]' : 'bg-[#d92638]'}`}
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round((1 - hud.vehicleAmmoCooldown / 1.65) * 100)))}%`,
                  }}
                />
              </div>
              <span className="font-mono-num text-[10px] text-white w-11 text-right">
                {hud.vehicleAmmoCooldown <= 0 ? 'READY' : `${hud.vehicleAmmoCooldown.toFixed(1)}s`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Bottom Center: Health, Armor, Weapon Slots & Ammo */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-10">
        {/* Grenade Selector strip */}
        <div className="flex items-center gap-1">
          {GRENADES.map((g) => {
            const count = hud.grenadeCounts[g.id as GrenadeType] || 0;
            const active = hud.selectedGrenade === g.id;
            return (
              <button
                key={g.id}
                onClick={() => engine?.selectGrenade(g.id as GrenadeType)}
                className={`px-2 py-1 text-[10px] font-mono-num border cursor-pointer ${
                  active ? 'bg-[#d92638] border-[#ff8c96] text-white' : 'bg-[#0b0d10]/82 border-white/15 text-[#cbd5e1]'
                }`}
              >
                {g.code} {count}
              </button>
            );
          })}
          {hud.medkits > 0 && (
            <button
              onClick={() => engine?.useMedkit()}
              className="px-2 py-1 text-[10px] font-mono-num bg-emerald-900/80 border border-emerald-400/50 text-white cursor-pointer flex items-center gap-1"
            >
              <Heart className="w-3 h-3" /> {hud.medkits}
            </button>
          )}
        </div>

        {/* Weapon & Vitals strip */}
        <div className="flex items-center gap-3 px-3.5 py-2 bg-[#0b0d10]/88 border border-white/14">
          {/* Health & Armor */}
          <div className="w-24 sm:w-32 space-y-1">
            <div className="flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#38bdf8]" />
              <div className="flex-1 h-1.5 bg-white/12">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${(hud.armor / hud.maxArmor) * 100}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Heart className="w-3 h-3 text-emerald-400" />
              <div className="flex-1 h-2 bg-white/12">
                <div
                  className={`h-full ${hud.health < 35 ? 'bg-[#d92638]' : 'bg-emerald-400'}`}
                  style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] font-bold text-white w-7 text-right">{hud.health}</span>
            </div>
          </div>

          <div className="w-px h-8 bg-white/14" />

          {/* Switch weapons */}
          <div className="flex items-center gap-1">
            {(['primary', 'secondary', 'melee'] as const).map((slot, idx) => (
              <button
                key={slot}
                onClick={() => engine?.switchSlot(slot)}
                className={`px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                  hud.activeSlot === slot
                    ? 'bg-white text-black border-white'
                    : 'bg-transparent text-[#98a2b3] border-white/15 hover:text-white'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div className="w-px h-8 bg-white/14" />

          {/* Ammo readout */}
          <div className="text-right min-w-[68px]">
            <div className="font-mono-num text-lg font-bold text-white leading-none">
              {hud.activeSlot === 'melee' ? '∞' : `${hud.ammo}/${hud.reserve}`}
            </div>
            <div className="text-[10px] text-[#98a2b3] truncate max-w-[96px]">{hud.weaponName}</div>
          </div>
        </div>
      </div>

      {/* Left-Side Touch Movement Joystick */}
      <div
        className={`pointer-events-auto absolute bottom-8 ${isLeft ? 'right-6' : 'left-6'} flex flex-col items-center gap-2`}
        style={{ opacity, transform: `scale(${scale})`, transformOrigin: isLeft ? 'bottom right' : 'bottom left' }}
      >
        <button
          onClick={() => engine?.setTouchSprint(!hud.isSprinting)}
          className={`px-3 py-1 text-[10px] font-bold border uppercase cursor-pointer ${
            hud.isSprinting ? 'bg-[#e5a00d] border-[#e5a00d] text-black' : 'bg-[#0b0d10]/75 border-white/25 text-white'
          }`}
        >
          Sprint
        </button>
        <div
          ref={joystickRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="relative w-28 h-28 rounded-full border-2 border-white/30 bg-[#0b0d10]/45 flex items-center justify-center"
          style={{ touchAction: 'none' }}
        >
          <div
            className="w-12 h-12 rounded-full bg-white/35 border border-white/60 pointer-events-none"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* Right-Side Combat Action Cluster */}
      <div
        className={`pointer-events-auto absolute bottom-8 ${isLeft ? 'left-5' : 'right-5'} flex items-end gap-2.5`}
        style={{ opacity, transform: `scale(${scale})`, transformOrigin: isLeft ? 'bottom left' : 'bottom right' }}
      >
        <div className="flex flex-col gap-2 items-center">
          <button
            onClick={() => engine?.triggerAbility()}
            className={`w-12 h-12 rounded-full border flex flex-col items-center justify-center text-[9px] font-bold cursor-pointer ${
              hud.abilityCooldown > 0
                ? 'bg-[#0b0d10]/75 border-white/20 text-[#98a2b3]'
                : 'bg-[#e5a00d]/85 border-white text-black'
            }`}
          >
            <Zap className="w-4 h-4" />
            {hud.abilityCooldown > 0 ? Math.ceil(hud.abilityCooldown) : 'Q'}
          </button>

          {hud.isCookingGrenade ? (
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => engine?.throwGrenade()}
                className="w-14 h-14 rounded-full bg-[#d92638] border-2 border-white text-white text-[10px] font-bold cursor-pointer"
              >
                THROW
              </button>
              <button
                onClick={() => engine?.cancelGrenadeCook()}
                className="w-14 h-8 bg-[#0b0d10]/90 border border-white/30 text-white text-[10px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onPointerDown={() => engine?.startGrenadeCook()}
              onPointerUp={() => engine?.throwGrenade()}
              className="w-12 h-12 rounded-full bg-[#0b0d10]/78 border border-white/30 text-white text-[9px] font-bold cursor-pointer"
            >
              GREN
            </button>
          )}

          <button
            onClick={() => engine?.toggleProne()}
            className={`w-11 h-11 rounded-full border text-[9px] font-bold cursor-pointer ${
              hud.stance === 'prone' ? 'bg-[#d92638] border-white text-white' : 'bg-[#0b0d10]/75 border-white/25 text-white'
            }`}
          >
            PRONE
          </button>
        </div>

        <div className="flex flex-col gap-2 items-center">
          <button
            onClick={() => engine?.triggerReload()}
            className="w-12 h-12 rounded-full bg-[#0b0d10]/78 border border-white/30 text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            onPointerDown={() => engine?.setTouchAds(!hud.isAds)}
            className={`w-14 h-14 rounded-full border-2 flex items-center justify-center cursor-pointer ${
              hud.isAds ? 'bg-[#e5a00d] border-white text-black' : 'bg-[#0b0d10]/75 border-white/35 text-white'
            }`}
          >
            <Crosshair className="w-6 h-6" />
          </button>
          <button
            onClick={() => engine?.toggleCrouch()}
            className={`w-12 h-12 rounded-full border text-[9px] font-bold cursor-pointer ${
              hud.stance === 'crouch' ? 'bg-[#d92638] border-white text-white' : 'bg-[#0b0d10]/75 border-white/25 text-white'
            }`}
          >
            {hud.isSprinting ? 'SLIDE' : 'CROUCH'}
          </button>
        </div>

        <div className="flex flex-col gap-2 items-center">
          <button
            onClick={() => engine?.triggerJump()}
            className="w-12 h-12 rounded-full bg-[#0b0d10]/78 border border-white/30 text-white text-[10px] font-bold cursor-pointer"
          >
            JUMP
          </button>
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              engine?.setTouchFire(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              engine?.setTouchFire(false);
            }}
            onPointerCancel={() => engine?.setTouchFire(false)}
            className="w-20 h-20 rounded-full bg-[#d92638]/88 active:bg-[#ef3346] border-2 border-white/80 text-white font-display font-extrabold text-xl tracking-wider cursor-pointer"
            style={{ touchAction: 'none' }}
          >
            {hud.inVehicle && hud.vehicleType === 'tank' ? 'CANNON' : 'FIRE'}
          </button>
          <button
            onClick={() => engine?.triggerMeleeQuick()}
            className="w-12 h-10 bg-[#0b0d10]/78 border border-white/25 text-white text-[10px] font-bold cursor-pointer"
          >
            MELEE
          </button>
        </div>
      </div>

      {/* Death / Respawn Overlay */}
      {hud.phase === 'dead' && (
        <div className="absolute inset-0 bg-[#2a060a]/55 flex flex-col items-center justify-center pointer-events-none">
          <div className="font-display font-extrabold text-5xl text-white tracking-wider">ELIMINATED</div>
          <div className="text-sm text-[#fca5a5] mt-1">by {hud.killedBy}</div>
          <div className="mt-4 px-5 py-2 bg-[#0b0d10]/85 border border-white/20 font-mono-num text-lg text-white">
            {hud.mode === 'snd' ? 'Next Round Starting' : `Respawning in ${Math.ceil(hud.respawnTimer)}s`}
          </div>
        </div>
      )}

      {/* Scoreboard Overlay */}
      {showBoard && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b0d10]/84 flex items-center justify-center p-4 z-30">
          <div className="w-full max-w-xl bg-[#13171d] border border-white/15 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="font-display font-bold text-xl text-white">
                Scoreboard · {hud.mode.toUpperCase()}
              </span>
              <button onClick={() => setShowBoard(false)} className="text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0f1318] text-[#98a2b3]">
                  <tr>
                    <th className="text-left px-4 py-2">Operator</th>
                    <th className="px-2 py-2">Team</th>
                    <th className="px-2 py-2 font-mono-num">K</th>
                    <th className="px-2 py-2 font-mono-num">D</th>
                    <th className="px-4 py-2 text-right font-mono-num">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {hud.scoreboard.map((row) => (
                    <tr key={row.id} className={row.isPlayer ? 'bg-[#2a1419]' : ''}>
                      <td className="px-4 py-2 text-white font-medium">{row.name}</td>
                      <td className={`px-2 py-2 text-center ${row.team === 'alpha' ? 'text-[#38bdf8]' : 'text-[#ef4444]'}`}>
                        {row.team === 'alpha' ? 'Alpha' : 'Bravo'}
                      </td>
                      <td className="px-2 py-2 text-center font-mono-num text-white">{row.kills}</td>
                      <td className="px-2 py-2 text-center font-mono-num text-[#cbd5e1]">{row.deaths}</td>
                      <td className="px-4 py-2 text-right font-mono-num text-[#e5a00d]">{row.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Pause Menu */}
      {paused && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b0d10]/85 flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-xs bg-[#13171d] border border-white/15 p-6 flex flex-col gap-3">
            <h2 className="font-display font-bold text-3xl text-white text-center mb-1">PAUSED</h2>
            <button
              onClick={resumeGame}
              className="py-3 bg-[#d92638] hover:bg-[#ef3346] text-white font-display font-bold text-xl tracking-wider cursor-pointer"
            >
              Resume
            </button>
            <button
              onClick={() => engine?.requestPointerLock()}
              className="py-2.5 bg-[#1b212a] hover:bg-[#252d3a] border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              Lock Mouse (Desktop)
            </button>
            <button
              onClick={() => {
                onOpenSettings();
              }}
              className="py-2.5 bg-[#1b212a] hover:bg-[#252d3a] border border-white/12 text-xs font-semibold text-white cursor-pointer"
            >
              Settings & HUD
            </button>
            <button
              onClick={onExitMatch}
              className="py-2.5 bg-[#0f1318] hover:bg-[#2a1419] border border-white/10 text-xs font-semibold text-[#fca5a5] cursor-pointer"
            >
              Leave Match
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
