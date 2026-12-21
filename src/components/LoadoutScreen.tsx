import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Lock, Wrench } from 'lucide-react';
import { DEFAULT_GUNSMITH, GRENADES, OPERATOR_ABILITIES, PERKS, WEAPONS } from '../game/data';
import { getWeaponThumbnail } from '../game/engine/thumbnails';
import { GrenadeType, GunsmithConfig, LoadoutData, WeaponDef } from '../game/types';

interface LoadoutScreenProps {
  loadout: LoadoutData;
  gunsmithMap?: Record<string, GunsmithConfig>;
  unlockedWeapons: string[];
  credits: number;
  onUpdateLoadout: (patch: Partial<LoadoutData>) => void;
  onUnlockWeapon: (weapon: WeaponDef) => void;
  onOpenGunsmith: (weaponId: string) => void;
  onBack: () => void;
}

type SlotTab = 'primary' | 'secondary' | 'melee' | 'gear';

export const LoadoutScreen: React.FC<LoadoutScreenProps> = ({
  loadout,
  gunsmithMap,
  unlockedWeapons,
  credits,
  onUpdateLoadout,
  onUnlockWeapon,
  onOpenGunsmith,
  onBack,
}) => {
  const [tab, setTab] = useState<SlotTab>('primary');
  const [carouselIdx, setCarouselIdx] = useState(0);
  const swipeStartX = useRef<number | null>(null);

  const slotWeapons = useMemo(
    () =>
      WEAPONS.filter((w) =>
        tab === 'primary' ? w.slot === 'primary' : tab === 'secondary' ? w.slot === 'secondary' : w.slot === 'melee'
      ),
    [tab]
  );

  // Clamp index on tab switch
  const safeIdx = Math.min(Math.max(0, carouselIdx), Math.max(0, slotWeapons.length - 1));
  const activeWeapon = slotWeapons[safeIdx];

  const equippedId =
    tab === 'primary' ? loadout.primaryId : tab === 'secondary' ? loadout.secondaryId : loadout.meleeId;

  const thumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const w of slotWeapons) {
      map[w.id] = getWeaponThumbnail(w.id, gunsmithMap?.[w.id] || DEFAULT_GUNSMITH);
    }
    return map;
  }, [slotWeapons, gunsmithMap]);

  const handleTabChange = (next: SlotTab) => {
    setTab(next);
    if (next !== 'gear') {
      const list = WEAPONS.filter((w) => w.slot === next);
      const eq = next === 'primary' ? loadout.primaryId : next === 'secondary' ? loadout.secondaryId : loadout.meleeId;
      const found = list.findIndex((w) => w.id === eq);
      setCarouselIdx(found >= 0 ? found : 0);
    }
  };

  const shift = (dir: -1 | 1) => {
    setCarouselIdx((prev) => {
      const next = prev + dir;
      if (next < 0) return slotWeapons.length - 1;
      if (next >= slotWeapons.length) return 0;
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    swipeStartX.current = e.clientX;
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (swipeStartX.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (dx > 40) shift(-1);
    else if (dx < -40) shift(1);
  };

  const isUnlocked = activeWeapon ? unlockedWeapons.includes(activeWeapon.id) : false;
  const isEquipped = activeWeapon ? equippedId === activeWeapon.id : false;

  return (
    <div className="absolute inset-0 z-20 bg-[#0b0d10] bg-[radial-gradient(ellipse_at_center,rgba(217,38,56,0.16),transparent_62%)] flex flex-col justify-between overflow-hidden safe-pad">
      {/* Compact Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-[#10141a]/90 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-9 w-9 bg-[#1a202a] hover:bg-[#242c39] border border-white/12 text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="font-display font-extrabold text-2xl tracking-wider text-white">LOADOUT</h1>
        </div>
        <div className="flex items-center gap-2">
          {activeWeapon && isUnlocked && activeWeapon.slot !== 'melee' && tab !== 'gear' && (
            <button
              onClick={() => onOpenGunsmith(activeWeapon.id)}
              className="h-9 px-3 bg-[#1b222e] hover:bg-[#263042] border border-white/15 text-xs font-display font-bold tracking-wider text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-[#e5a00d]" />
              GUNSMITH
            </button>
          )}
          <div className="h-9 px-3 bg-[#13171d] border border-white/10 flex items-center font-mono-num text-xs font-bold text-[#e5a00d]">
            {credits.toLocaleString()} C
          </div>
        </div>
      </header>

      {/* Center: Swipeable Floating Weapon Carousel OR Gear Grid */}
      {tab !== 'gear' && activeWeapon ? (
        <div
          className="relative flex-1 flex flex-col items-center justify-center overflow-hidden select-none touch-pan-y"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {/* Left / Right arrows */}
          <button
            onClick={() => shift(-1)}
            className="absolute left-2 sm:left-6 z-20 w-10 h-10 bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => shift(1)}
            className="absolute right-2 sm:right-6 z-20 w-10 h-10 bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Floating Carousel Track (visual gun renders, active center scaled big with glowing pedestal!) */}
          <div className="relative w-full h-56 sm:h-64 flex items-center justify-center">
            {slotWeapons.map((w, i) => {
              let offset = i - safeIdx;
              const half = Math.floor(slotWeapons.length / 2);
              if (offset > half) offset -= slotWeapons.length;
              if (offset < -half) offset += slotWeapons.length;
              if (Math.abs(offset) > 2) return null;

              const isCenter = offset === 0;
              const tx = offset * 240;
              const scale = isCenter ? 1.24 : Math.abs(offset) === 1 ? 0.72 : 0.48;
              const opacity = isCenter ? 1 : Math.abs(offset) === 1 ? 0.48 : 0.18;

              return (
                <button
                  key={w.id}
                  onClick={() => setCarouselIdx(i)}
                  style={{
                    transform: `translateX(${tx}px) scale(${scale})`,
                    opacity,
                    zIndex: isCenter ? 10 : 5 - Math.abs(offset),
                  }}
                  className="absolute flex flex-col items-center justify-center transition-all duration-300 ease-out cursor-pointer focus:outline-none"
                >
                  <div className="relative w-64 sm:w-72 h-36 flex items-center justify-center">
                    {thumbs[w.id] ? (
                      <img
                        src={thumbs[w.id]}
                        alt={w.category}
                        draggable={false}
                        className={`w-full h-full object-contain transition-all duration-300 ${
                          isCenter ? 'drop-shadow-[0_14px_24px_rgba(217,38,56,0.55)] -translate-y-2' : ''
                        }`}
                      />
                    ) : (
                      <div className="w-40 h-16 bg-white/10" />
                    )}
                    {/* Glowing pedestal ring underneath active center weapon */}
                    {isCenter && (
                      <div className="absolute bottom-1 w-48 h-5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(229,160,13,0.75)_0%,rgba(217,38,56,0.45)_45%,transparent_75%)] blur-[2px]" />
                    )}
                    {!unlockedWeapons.includes(w.id) && (
                      <div className="absolute top-2 right-4 w-7 h-7 bg-black/75 border border-white/20 flex items-center justify-center">
                        <Lock className="w-3.5 h-3.5 text-[#e5a00d]" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Minimal Bottom Control Bar for Active Weapon (NO paragraph descriptions!) */}
          <div className="mt-2 flex flex-col items-center gap-2.5 z-20">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 bg-white/10 text-[#e5a00d]">
                {activeWeapon.category}
              </span>
              <span className="text-[10px] font-mono-num text-[#cbd5e1]">
                DMG {activeWeapon.stats.damage} · RPM {activeWeapon.stats.fireRate}
              </span>
            </div>

            {isUnlocked ? (
              <button
                onClick={() =>
                  onUpdateLoadout(
                    tab === 'primary'
                      ? { primaryId: activeWeapon.id }
                      : tab === 'secondary'
                        ? { secondaryId: activeWeapon.id }
                        : { meleeId: activeWeapon.id }
                  )
                }
                className={`chamfer-btn px-10 py-2 font-display font-black text-xl tracking-widest flex items-center gap-2 cursor-pointer ${
                  isEquipped
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#e5a00d] hover:bg-[#f5b422] text-[#0b0d10]'
                }`}
              >
                {isEquipped && <Check className="w-4 h-4 stroke-[3]" />}
                {isEquipped ? 'EQUIPPED' : 'EQUIP'}
              </button>
            ) : (
              <button
                onClick={() => onUnlockWeapon(activeWeapon)}
                disabled={credits < activeWeapon.unlockCost}
                className="chamfer-btn px-8 py-2 bg-[#d92638] disabled:bg-[#2a2f3a] disabled:text-[#64748b] text-white font-display font-black text-lg tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {activeWeapon.unlockCost} C
              </button>
            )}

            {/* Dot indicators */}
            <div className="flex gap-1.5 mt-1">
              {slotWeapons.map((w, i) => (
                <button
                  key={w.id}
                  onClick={() => setCarouselIdx(i)}
                  className={`h-1.5 transition-all cursor-pointer ${
                    i === safeIdx ? 'w-5 bg-[#e5a00d]' : equippedId === w.id ? 'w-2 bg-emerald-400' : 'w-1.5 bg-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Grenades */}
          <div className="bg-[#12161d] border border-white/10 p-3 space-y-2">
            <div className="text-[10px] font-bold text-[#94a3b8] tracking-widest">LETHAL / TACTICAL</div>
            <div className="grid grid-cols-2 gap-1.5">
              {GRENADES.map((g) => {
                const isEq = g.category === 'lethal' ? loadout.lethalId === g.id : loadout.tacticalId === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() =>
                      onUpdateLoadout(
                        g.category === 'lethal'
                          ? { lethalId: g.id as GrenadeType }
                          : { tacticalId: g.id as GrenadeType }
                      )
                    }
                    className={`py-2.5 px-2 border text-xs font-display font-bold tracking-wider cursor-pointer ${
                      isEq ? 'bg-[#2a1419] border-[#d92638] text-white' : 'bg-[#0c1016] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    {g.code}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Operator Ability */}
          <div className="bg-[#12161d] border border-white/10 p-3 space-y-2">
            <div className="text-[10px] font-bold text-[#94a3b8] tracking-widest">SKILL</div>
            <div className="grid grid-cols-2 gap-1.5">
              {OPERATOR_ABILITIES.map((ab) => (
                <button
                  key={ab.id}
                  onClick={() => onUpdateLoadout({ abilityId: ab.id })}
                  className={`py-2.5 px-2 border text-[11px] font-display font-bold tracking-wide cursor-pointer ${
                    loadout.abilityId === ab.id ? 'bg-[#2a1419] border-[#e5a00d] text-white' : 'bg-[#0c1016] border-white/10 text-[#94a3b8]'
                  }`}
                >
                  {ab.name.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          {/* Perks */}
          <div className="bg-[#12161d] border border-white/10 p-3 space-y-2">
            <div className="text-[10px] font-bold text-[#94a3b8] tracking-widest">PERKS</div>
            <div className="grid grid-cols-2 gap-1.5">
              {PERKS.map((pk) => {
                const key = pk.slot === 1 ? 'perk1' : pk.slot === 2 ? 'perk2' : 'perk3';
                const active = loadout[key] === pk.id;
                return (
                  <button
                    key={pk.id}
                    onClick={() => onUpdateLoadout({ [key]: pk.id } as Partial<LoadoutData>)}
                    className={`py-2 px-2 border text-[10px] font-bold uppercase cursor-pointer ${
                      active ? 'bg-[#1b2838] border-[#38bdf8] text-white' : 'bg-[#0c1016] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    {pk.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Slot Tabs */}
      <nav className="grid grid-cols-4 border-t border-white/10 bg-[#10141a] shrink-0">
        {(['primary', 'secondary', 'melee', 'gear'] as SlotTab[]).map((t) => (
          <button
            key={t}
            onClick={() => handleTabChange(t)}
            className={`py-3 font-display font-bold text-sm tracking-widest uppercase border-t-2 cursor-pointer ${
              tab === t ? 'border-[#e5a00d] text-white bg-[#1a202a]' : 'border-transparent text-[#94a3b8] hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
};
