import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bomb,
  Crosshair,
  Eye,
  Heart,
  Menu,
  Mic,
  MicOff,
  RotateCw,
  Settings,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CombatEngine } from '../game/engine/CombatEngine';
import { getWeaponThumbnail } from '../game/engine/thumbnails';
import { GameSettings, HudSnapshot } from '../game/types';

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

  const primaryThumb = useMemo(() => (hud?.primaryId ? getWeaponThumbnail(hud.primaryId) : ''), [hud?.primaryId]);
  const secondaryThumb = useMemo(() => (hud?.secondaryId ? getWeaponThumbnail(hud.secondaryId) : ''), [hud?.secondaryId]);
  const meleeThumb = useMemo(() => (hud?.meleeId ? getWeaponThumbnail(hud.meleeId) : ''), [hud?.meleeId]);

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

  // Draw crisp COD-style minimap with squad arrows & vehicle badges
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas || !hud) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(10, 14, 20, 0.86)';
    ctx.fillRect(0, 0, size, size);

    const scale = (size * 0.48) / Math.max(1, hud.mapHalfSize);
    const toX = (wx: number) => size / 2 + wx * scale;
    const toY = (wz: number) => size / 2 + wz * scale;

    // Walls & buildings
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    for (const w of hud.mapWalls) {
      ctx.fillRect(toX(w.x - w.w / 2), toY(w.z - w.d / 2), Math.max(1, w.w * scale), Math.max(1, w.d * scale));
    }

    // Safe zone ring in BR
    if (hud.mode === 'br') {
      ctx.strokeStyle = '#d92638';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toX(hud.safeZoneCenterX), toY(hud.safeZoneCenterZ), hud.safeZoneRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Objectives
    for (const o of hud.objectives) {
      if (!o.active) continue;
      const ox = toX(o.x);
      const oy = toY(o.z);
      ctx.fillStyle = o.owner === 'alpha' ? '#38bdf8' : o.owner === 'bravo' ? '#d92638' : '#e5a00d';
      ctx.beginPath();
      ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0d10';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.label, ox, oy + 0.5);
    }

    // Blips: blue squad chevrons, red enemies, amber T/B/M vehicles
    for (const b of hud.minimapBlips) {
      const bx = toX(b.x);
      const by = toY(b.z);
      if (b.isPlayer) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-hud.playerYaw);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(4, 4.5);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (b.team === 'vehicle') {
        ctx.fillStyle = b.vehicleType === 'tank' ? '#d92638' : '#e5a00d';
        ctx.fillRect(bx - 4, by - 4, 8, 8);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label || 'V', bx, by + 0.5);
      } else if (b.team === 'alpha') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.team === 'bravo') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.team === 'pickup') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
      }
    }
  }, [hud]);

  if (!hud) return null;

  const mins = Math.floor(hud.timeRemaining / 60);
  const secs = String(Math.floor(hud.timeRemaining % 60)).padStart(2, '0');
  const alphaPips = Math.min(5, Math.max(0, Math.round((hud.alphaScore / Math.max(1, hud.scoreLimit)) * 5)));
  const bravoPips = Math.min(5, Math.max(0, Math.round((hud.bravoScore / Math.max(1, hud.scoreLimit)) * 5)));
  const isSniperAds = hud.scopeType === 'sniper' && hud.adsAmount > 0.72;
  const opacity = settings.hud.opacity;

  // Virtual Joystick handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };
  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engine?.setTouchMove(0, 0);
    engine?.setTouchSprint(false);
  };
  const updateJoy = (cx: number, cy: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const maxR = r.width / 2 - 14;
    let dx = cx - (r.left + r.width / 2);
    let dy = cy - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    const nx = dx / Math.max(1, maxR);
    const ny = -dy / Math.max(1, maxR);
    engine?.setTouchMove(nx, ny);
    engine?.setTouchSprint(ny > 0.85);
  };

  // Right-side touch look drag region
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
  };
  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    engine?.applyLookDelta(dx * 1.45, dy * 1.45);
  };
  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === lookPointerId.current) lookPointerId.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none safe-pad">
      {/* Right-half invisible look-drag pad */}
      <div
        className="pointer-events-auto absolute top-14 right-0 bottom-0 left-[38%] z-0 touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />

      {/* Realistic Crimson Blood Splatter Vignette */}
      {hud.bloodScreenAlpha > 0.01 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-100"
          style={{
            opacity: hud.bloodScreenAlpha,
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(155,10,22,0.58) 78%, rgba(88,4,12,0.92) 100%)',
          }}
        >
          <svg viewBox="0 0 1200 600" className="w-full h-full object-cover opacity-80" preserveAspectRatio="none">
            <g fill="#7a0712">
              <circle cx="95" cy="90" r="28" />
              <circle cx="135" cy="118" r="14" />
              <circle cx="60" cy="145" r="18" />
              <circle cx="1110" cy="85" r="32" />
              <circle cx="1070" cy="128" r="16" />
              <circle cx="1135" cy="495" r="34" />
              <circle cx="1090" cy="450" r="15" />
              <circle cx="80" cy="510" r="36" />
              <circle cx="140" cy="475" r="14" />
              <circle cx="240" cy="45" r="11" />
              <circle cx="940" cy="545" r="13" />
            </g>
          </svg>
        </div>
      )}

      {/* Flashbang white blind */}
      {hud.flashBlind > 0.01 && (
        <div className="fixed inset-0 z-30 bg-white pointer-events-none" style={{ opacity: hud.flashBlind }} />
      )}

      {/* Sniper scope reticle overlay */}
      {isSniperAds && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center bg-black/75">
          <div className="relative w-72 h-72 rounded-full border-4 border-white/80 bg-transparent shadow-[0_0_0_1200px_rgba(0,0,0,0.88)]">
            <div className="absolute top-1/2 left-0 right-0 h-px bg-black/85" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-black/85" />
            <div className="absolute top-1/2 left-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-[#d92638]" />
          </div>
        </div>
      )}

      {/* Center Dynamic Crosshair & Hit Marker */}
      {hud.phase === 'active' && !isSniperAds && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div className="w-1 h-1 rounded-full bg-white/90" />
          <div className="absolute w-2.5 h-[1.5px] bg-white/85 -left-1/2 top-1/2 -translate-y-1/2" style={{ transform: `translateX(${-hud.spreadPx}px)` }} />
          <div className="absolute w-2.5 h-[1.5px] bg-white/85 left-1/2 top-1/2 -translate-y-1/2" style={{ transform: `translateX(${hud.spreadPx - 10}px)` }} />
          <div className="absolute h-2.5 w-[1.5px] bg-white/85 left-1/2 -top-1/2 -translate-x-1/2" style={{ transform: `translateY(${-hud.spreadPx}px)` }} />
          <div className="absolute h-2.5 w-[1.5px] bg-white/85 left-1/2 top-1/2 -translate-x-1/2" style={{ transform: `translateY(${hud.spreadPx - 10}px)` }} />

          {hud.hitMarker !== 'none' && (
            <svg viewBox="0 0 32 32" className="absolute -top-4 -left-4 w-8 h-8">
              <g
                stroke={hud.hitMarker === 'kill' || hud.hitMarker === 'headshot' ? '#d92638' : '#ffffff'}
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <line x1="6" y1="6" x2="12" y2="12" />
                <line x1="26" y1="6" x2="20" y2="12" />
                <line x1="6" y1="26" x2="12" y2="20" />
                <line x1="26" y1="26" x2="20" y2="20" />
              </g>
            </svg>
          )}
        </div>
      )}

      {/* Top-Left Compact COD Score/Target/Timer Badge */}
      <div className="absolute top-2.5 left-3 z-20 flex flex-col gap-1">
        <div className="flex items-center gap-2 bg-[#0b0f16]/75 border border-white/15 px-2.5 py-1.5">
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-2">
              <span className="font-mono-num text-sm font-black text-[#38bdf8] w-6">{hud.alphaScore}</span>
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className={`w-2.5 h-1.5 skew-x-[-16deg] ${i < alphaPips ? 'bg-[#38bdf8]' : 'bg-white/15'}`} />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono-num text-sm font-black text-[#ef4444] w-6">{hud.bravoScore}</span>
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className={`w-2.5 h-1.5 skew-x-[-16deg] ${i < bravoPips ? 'bg-[#ef4444]' : 'bg-white/15'}`} />
                ))}
              </div>
            </div>
          </div>
          <div className="pl-2 border-l border-white/15 text-right leading-none">
            <div className="text-[9px] font-mono-num text-[#e5a00d] font-bold">TGT:{hud.scoreLimit}</div>
            <div className="text-xs font-mono-num text-white font-bold mt-1">{mins}:{secs}</div>
          </div>
        </div>

        {/* Slim Kill Feed */}
        <div className="space-y-0.5">
          {hud.killFeed.slice(0, 3).map((kf) => (
            <div key={kf.id} className="text-[10px] font-bold flex items-center gap-1 drop-shadow">
              <span className={kf.killerTeam === 'alpha' ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'}>{kf.killer}</span>
              <span className="text-[#e5a00d]">{kf.headshot ? '✦' : '▸'}</span>
              <span className="text-white/90">{kf.victim}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top-Right Compact Minimap + Utility Icons */}
      <div className="absolute top-2.5 right-3 z-20 flex items-start gap-2">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <button
            onClick={() => {
              const next = !paused;
              setPaused(next);
              engine?.setPaused(next);
            }}
            className="w-8 h-8 bg-[#0b0f16]/75 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            className="w-8 h-8 bg-[#0b0f16]/75 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4 text-[#d92638]" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {hud.lanConnected && (
            <button
              onPointerDown={() => void engine?.setPushToTalk(true)}
              onPointerUp={() => void engine?.setPushToTalk(false)}
              onPointerCancel={() => void engine?.setPushToTalk(false)}
              className={`w-8 h-8 border flex items-center justify-center cursor-pointer ${
                hud.pttActive ? 'bg-emerald-600 border-emerald-300 text-white' : 'bg-[#0b0f16]/75 border-white/15 text-emerald-300'
              }`}
            >
              {hud.pttActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
          )}
          <button
            onClick={() => engine?.togglePerspective()}
            className="w-8 h-8 bg-[#0b0f16]/75 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <div className="border border-white/25 overflow-hidden">
            <canvas ref={minimapRef} width={104} height={104} className="block w-[92px] h-[92px] sm:w-[104px] sm:h-[104px]" />
          </div>
          {hud.lanConnected && (
            <span className="text-[9px] font-mono-num text-emerald-400 font-bold">
              {hud.lanLatencyMs}ms
            </span>
          )}
        </div>
      </div>

      {/* Transient Status Banner */}
      {hud.statusBanner && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-4 py-1 bg-[#0b0f16]/85 border-x-2 border-[#e5a00d] font-display font-bold text-sm tracking-widest text-white">
          {hud.statusBanner}
        </div>
      )}

      {/* Interact Prompt Chip (Hijack / Door / Plant) */}
      {hud.interactPrompt && (
        <button
          onClick={() => engine?.triggerInteract()}
          className="pointer-events-auto absolute bottom-28 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 bg-[#e5a00d] text-[#0b0d10] font-display font-black text-sm tracking-wider shadow-lg cursor-pointer"
        >
          {hud.interactPrompt}
        </button>
      )}

      {/* Vehicle HUD Strip */}
      {hud.inVehicle && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-[#0b0f16]/82 border border-white/15 px-3 py-1.5">
          <span className="font-mono-num text-xs font-black text-[#e5a00d]">{hud.vehicleSpeed} KM/H</span>
          <div className="w-24 h-2 bg-white/15 overflow-hidden">
            <div
              className={`h-full ${hud.vehicleHealth / Math.max(1, hud.vehicleMaxHealth) < 0.3 ? 'bg-[#d92638]' : 'bg-emerald-400'}`}
              style={{ width: `${Math.max(0, Math.min(100, (hud.vehicleHealth / Math.max(1, hud.vehicleMaxHealth)) * 100))}%` }}
            />
          </div>
          {hud.vehicleType === 'tank' && (
            <span className="text-[10px] font-mono-num text-white">
              {hud.vehicleAmmoCooldown > 0 ? `${hud.vehicleAmmoCooldown.toFixed(1)}s` : '120MM'}
            </span>
          )}
        </div>
      )}

      {/* C-130 Plane Drop & Parachute Jump Button */}
      {(hud.phase === 'plane' || hud.phase === 'freefall' || hud.phase === 'deploying') && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
          <div className="px-3 py-1 bg-[#0b0f16]/80 border border-white/15 font-mono-num text-xs font-bold text-[#e5a00d]">
            ALT {hud.altitude}M
          </div>
          {hud.phase !== 'deploying' && (
            <button
              onClick={() => engine?.triggerJump()}
              className="chamfer-btn px-8 py-2.5 bg-[#e5a00d] text-[#0b0d10] font-display font-black text-xl tracking-widest cursor-pointer"
            >
              {hud.phase === 'plane' ? 'JUMP' : 'CHUTE'}
            </button>
          )}
        </div>
      )}

      {/* Left Virtual Joystick + Left Fire Button (COD Mobile layout) */}
      <div
        className="pointer-events-auto absolute bottom-4 left-4 z-20 flex flex-col items-center gap-2.5"
        style={{ opacity }}
      >
        <button
          onPointerDown={() => engine?.setTouchFire(true)}
          onPointerUp={() => engine?.setTouchFire(false)}
          onPointerCancel={() => engine?.setTouchFire(false)}
          className="w-12 h-12 rounded-full bg-black/45 active:bg-[#d92638]/70 border border-white/30 flex items-center justify-center cursor-pointer"
        >
          <Crosshair className="w-5 h-5 text-white" />
        </button>

        <div
          ref={joystickRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="relative w-24 h-24 rounded-full bg-black/35 border border-white/25 touch-none flex items-center justify-center"
        >
          <div
            className="w-10 h-10 rounded-full bg-white/40 border border-white/60 pointer-events-none"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>
      </div>

      {/* Bottom-Center Slim HP/Armor Bar + REAL Weapon Silhouette Slots */}
      <div className="pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5">
        <div className="flex items-end gap-1.5">
          {/* Quick Utility Icons (Ability, Medkit, Frag) */}
          <button
            onClick={() => engine?.triggerAbility()}
            className={`w-9 h-9 border flex items-center justify-center cursor-pointer relative ${
              hud.abilityCooldown <= 0 ? 'bg-[#e5a00d]/25 border-[#e5a00d] text-[#e5a00d]' : 'bg-black/50 border-white/15 text-white/40'
            }`}
          >
            <Zap className="w-4 h-4" />
            {hud.abilityCooldown > 0 && (
              <span className="absolute text-[9px] font-mono-num font-bold text-white">{Math.ceil(hud.abilityCooldown)}</span>
            )}
          </button>

          <button
            onClick={() => engine?.useMedkit()}
            className="w-9 h-9 bg-black/55 border border-white/20 text-emerald-400 flex items-center justify-center relative cursor-pointer"
          >
            <Heart className="w-4 h-4" />
            <span className="absolute bottom-0 right-0.5 text-[9px] font-mono-num font-bold text-white">{hud.medkits}</span>
          </button>

          {/* Primary Weapon Silhouette Slot */}
          <button
            onClick={() => engine?.switchSlot('primary')}
            className={`relative h-10 w-24 sm:w-28 border px-1.5 flex items-center justify-center cursor-pointer ${
              hud.activeSlot === 'primary'
                ? 'bg-[#e5a00d]/20 border-[#e5a00d]'
                : 'bg-black/50 border-white/20 opacity-75'
            }`}
          >
            {primaryThumb && <img src={primaryThumb} alt="" className="h-8 w-full object-contain" />}
            {hud.activeSlot === 'primary' && (
              <span className="absolute bottom-0 left-1 text-[9px] font-mono-num font-black text-white drop-shadow">
                {hud.ammo}/{hud.reserve}
              </span>
            )}
          </button>

          {/* Secondary Weapon Silhouette Slot */}
          <button
            onClick={() => engine?.switchSlot('secondary')}
            className={`relative h-10 w-16 sm:w-20 border px-1 flex items-center justify-center cursor-pointer ${
              hud.activeSlot === 'secondary'
                ? 'bg-[#e5a00d]/20 border-[#e5a00d]'
                : 'bg-black/50 border-white/20 opacity-75'
            }`}
          >
            {secondaryThumb && <img src={secondaryThumb} alt="" className="h-7 w-full object-contain" />}
            {hud.activeSlot === 'secondary' && (
              <span className="absolute bottom-0 left-1 text-[9px] font-mono-num font-black text-white drop-shadow">
                {hud.ammo}/{hud.reserve}
              </span>
            )}
          </button>

          {/* Melee Silhouette Slot */}
          <button
            onClick={() => engine?.switchSlot('melee')}
            className={`relative h-10 w-12 border px-1 flex items-center justify-center cursor-pointer ${
              hud.activeSlot === 'melee'
                ? 'bg-[#e5a00d]/20 border-[#e5a00d]'
                : 'bg-black/50 border-white/20 opacity-75'
            }`}
          >
            {meleeThumb ? <img src={meleeThumb} alt="" className="h-6 w-full object-contain" /> : <Swords className="w-4 h-4 text-white" />}
          </button>

          <button
            onPointerDown={() => engine?.startGrenadeCook()}
            onPointerUp={() => engine?.throwGrenade()}
            onPointerCancel={() => engine?.cancelGrenadeCook()}
            className="w-9 h-9 bg-black/55 border border-white/20 text-[#ef4444] flex items-center justify-center relative cursor-pointer"
          >
            <Bomb className="w-4 h-4" />
            <span className="absolute bottom-0 right-0.5 text-[9px] font-mono-num font-bold text-white">
              {hud.grenadeCounts[hud.selectedGrenade]}
            </span>
          </button>
        </div>

        {/* Slim COD Mobile HP & Armor Bar */}
        <div className="flex items-center gap-2 w-64 sm:w-80">
          <span className="font-mono-num text-[10px] font-bold text-white w-7 text-right">{hud.health}</span>
          <div className="flex-1 h-1.5 bg-black/65 border border-white/15 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${hud.health < 35 ? 'bg-[#d92638]' : 'bg-white'}`}
              style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
            />
          </div>
          <div className="w-16 h-1.5 bg-black/65 border border-white/15 overflow-hidden">
            <div
              className="h-full bg-[#38bdf8]"
              style={{ width: `${Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Right Translucent Touch Action Cluster (Fire, ADS, Reload, Jump, Crouch) */}
      <div
        className="pointer-events-auto absolute bottom-4 right-4 z-20 grid grid-cols-3 gap-2 items-end"
        style={{ opacity }}
      >
        <button
          onClick={() => engine?.triggerReload()}
          className="w-10 h-10 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center cursor-pointer"
        >
          <RotateCw className={`w-4 h-4 ${hud.isReloading ? 'animate-spin text-[#e5a00d]' : ''}`} />
        </button>
        <button
          onPointerDown={() => engine?.setTouchAds(true)}
          onPointerUp={() => engine?.setTouchAds(false)}
          onPointerCancel={() => engine?.setTouchAds(false)}
          className={`w-11 h-11 rounded-full border flex items-center justify-center cursor-pointer ${
            hud.isAds ? 'bg-[#e5a00d]/70 border-[#e5a00d] text-[#0b0d10]' : 'bg-black/45 border-white/30 text-white'
          }`}
        >
          <Crosshair className="w-5 h-5" />
        </button>
        <button
          onClick={() => engine?.triggerJump()}
          className="w-10 h-10 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>

        <button
          onClick={() => engine?.toggleCrouch()}
          className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer ${
            hud.stance === 'crouch' ? 'bg-[#e5a00d]/60 border-[#e5a00d] text-[#0b0d10]' : 'bg-black/45 border-white/25 text-white'
          }`}
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          onPointerDown={() => engine?.setTouchFire(true)}
          onPointerUp={() => engine?.setTouchFire(false)}
          onPointerCancel={() => engine?.setTouchFire(false)}
          className="col-span-2 w-16 h-16 rounded-full bg-black/50 active:bg-[#d92638]/80 border-2 border-white/45 text-white flex items-center justify-center justify-self-end cursor-pointer"
        >
          <Crosshair className="w-7 h-7" />
        </button>
      </div>

      {/* Respawn overlay */}
      {hud.phase === 'dead' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-black/55 pointer-events-none">
          <div className="font-display font-black text-4xl text-[#d92638] tracking-widest">ELIMINATED</div>
          <div className="font-mono-num text-sm text-white mt-1">{Math.max(0, hud.respawnTimer).toFixed(1)}s</div>
        </div>
      )}

      {/* Compact Pause Menu */}
      {paused && (
        <div className="pointer-events-auto fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="w-64 bg-[#10141a] border border-white/15 p-4 space-y-2.5">
            <button
              onClick={() => {
                setPaused(false);
                engine?.setPaused(false);
              }}
              className="w-full py-2.5 bg-[#e5a00d] text-[#0b0d10] font-display font-black text-lg tracking-widest cursor-pointer"
            >
              RESUME
            </button>
            <button
              onClick={onOpenSettings}
              className="w-full py-2 bg-[#1a202a] border border-white/15 text-white font-display font-bold text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              SETTINGS
            </button>
            <button
              onClick={onExitMatch}
              className="w-full py-2 bg-[#2a1419] border border-[#d92638]/60 text-white font-display font-bold text-sm tracking-wider cursor-pointer"
            >
              LEAVE
            </button>
          </div>
        </div>
      )}

      {/* Tab Scoreboard */}
      {showBoard && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4 pointer-events-none">
          <div className="w-full max-w-md bg-[#10141a] border border-white/15 overflow-hidden">
            <div className="grid grid-cols-4 px-3 py-2 text-[10px] font-bold text-[#94a3b8] border-b border-white/10">
              <span className="col-span-2">OP</span>
              <span className="text-right">K / D</span>
              <span className="text-right">PTS</span>
            </div>
            {hud.scoreboard.map((e) => (
              <div
                key={e.id}
                className={`grid grid-cols-4 px-3 py-1.5 text-xs font-mono-num ${
                  e.team === 'alpha' ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'
                } ${e.isPlayer ? 'bg-white/10 font-bold' : ''}`}
              >
                <span className="col-span-2 truncate">{e.name}</span>
                <span className="text-right">{e.kills}/{e.deaths}</span>
                <span className="text-right text-[#e5a00d]">{e.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
