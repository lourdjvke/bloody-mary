import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import {
  ATTACHMENTS,
  computeWeaponSpec,
  DEFAULT_GUNSMITH,
  getWeaponById,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/data';
import { getWeaponThumbnail } from '../game/engine/thumbnails';
import { AttachmentSlot, GunsmithConfig, WeaponSkinDef } from '../game/types';

interface GunsmithScreenProps {
  weaponId: string;
  gunsmithMap: Record<string, GunsmithConfig>;
  unlockedWeapons: string[];
  unlockedSkins: string[];
  credits: number;
  onSelectWeapon: (id: string) => void;
  onUpdateGunsmith: (weaponId: string, config: GunsmithConfig) => void;
  onUnlockSkin: (skin: WeaponSkinDef) => void;
  onEquipAsPrimary: (weaponId: string) => void;
  onBack: () => void;
}

const SLOTS: Array<{ id: AttachmentSlot | 'skin'; label: string }> = [
  { id: 'optic', label: 'OPTIC' },
  { id: 'barrel', label: 'BARREL' },
  { id: 'muzzle', label: 'MUZZLE' },
  { id: 'grip', label: 'GRIP' },
  { id: 'stock', label: 'STOCK' },
  { id: 'magazine', label: 'MAG' },
  { id: 'skin', label: 'CAMO' },
];

export const GunsmithScreen: React.FC<GunsmithScreenProps> = ({
  weaponId,
  gunsmithMap,
  unlockedWeapons,
  unlockedSkins,
  credits,
  onSelectWeapon,
  onUpdateGunsmith,
  onUnlockSkin,
  onEquipAsPrimary,
  onBack,
}) => {
  const [activeSlot, setActiveSlot] = useState<AttachmentSlot | 'skin'>('optic');
  const def = getWeaponById(weaponId);
  const cfg = gunsmithMap[weaponId] || { ...DEFAULT_GUNSMITH };
  const computed = computeWeaponSpec(weaponId, cfg);

  const firearmList = WEAPONS.filter((w) => w.slot !== 'melee' && unlockedWeapons.includes(w.id));
  const slotAttachments = activeSlot === 'skin' ? [] : ATTACHMENTS.filter((a) => a.slot === activeSlot);

  const weaponThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const w of firearmList) {
      map[w.id] = getWeaponThumbnail(w.id, gunsmithMap[w.id] || DEFAULT_GUNSMITH);
    }
    return map;
  }, [firearmList, gunsmithMap]);

  const statRows: Array<{ label: string; key: keyof typeof def.stats; max: number }> = [
    { label: 'DMG', key: 'damage', max: 100 },
    { label: 'RPM', key: 'fireRate', max: 1000 },
    { label: 'ACC', key: 'accuracy', max: 100 },
    { label: 'MOB', key: 'mobility', max: 100 },
    { label: 'RNG', key: 'range', max: 100 },
    { label: 'CTRL', key: 'control', max: 100 },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 safe-pad">
      {/* Header */}
      <header className="pointer-events-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBack}
            className="h-9 w-9 bg-[#10141a]/90 border border-white/15 text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="font-display font-extrabold text-xl tracking-wider text-white bg-[#10141a]/80 px-3 py-1 border border-white/10">
            {def.category}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {def.slot === 'primary' && (
            <button
              onClick={() => onEquipAsPrimary(def.id)}
              className="chamfer-btn h-9 px-4 bg-[#e5a00d] text-[#0b0d10] font-display font-black text-sm tracking-widest cursor-pointer"
            >
              EQUIP
            </button>
          )}
          <div className="h-9 px-2.5 bg-[#10141a]/90 border border-white/10 flex items-center font-mono-num text-xs font-bold text-[#e5a00d]">
            {credits.toLocaleString()} C
          </div>
        </div>
      </header>

      {/* Middle: Slim Left Stat Bars | Open Center Live 3D Gun | Right Attachment/Camo Chips */}
      <div className="flex-1 flex items-center justify-between gap-2 my-2 min-h-0">
        <div className="pointer-events-auto hidden sm:flex flex-col gap-1.5 w-36 bg-[#10141a]/82 border border-white/10 p-2.5">
          {statRows.map((row) => {
            const cur = computed.stats[row.key];
            const delta = cur - def.stats[row.key];
            return (
              <div key={row.key}>
                <div className="flex justify-between text-[10px] font-mono-num">
                  <span className="text-[#94a3b8]">{row.label}</span>
                  <span className="text-white">
                    {cur}
                    {delta !== 0 && (
                      <span className={delta > 0 ? 'text-emerald-400 ml-1' : 'text-red-400 ml-1'}>
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-1 bg-white/10 mt-0.5">
                  <div
                    className={`h-full ${delta > 0 ? 'bg-emerald-400' : delta < 0 ? 'bg-[#d92638]' : 'bg-[#e5a00d]'}`}
                    style={{ width: `${Math.min(100, (cur / row.max) * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Attachment / Camo Drawer */}
        <aside className="pointer-events-auto w-44 sm:w-56 bg-[#10141a]/90 border border-white/12 p-2 flex flex-col gap-2 max-h-full overflow-hidden">
          <div className="flex flex-wrap gap-1">
            {SLOTS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSlot(s.id)}
                className={`px-2 py-1 text-[10px] font-bold tracking-wider border cursor-pointer ${
                  activeSlot === s.id
                    ? 'bg-[#d92638] border-[#d92638] text-white'
                    : 'bg-[#171d26] border-white/10 text-[#94a3b8]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0">
            {activeSlot === 'skin' ? (
              <div className="grid grid-cols-2 gap-1.5">
                {WEAPON_SKINS.map((skin) => {
                  const unlocked = unlockedSkins.includes(skin.id);
                  const active = cfg.skin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      onClick={() =>
                        unlocked ? onUpdateGunsmith(weaponId, { ...cfg, skin: skin.id }) : onUnlockSkin(skin)
                      }
                      className={`p-1.5 border flex flex-col items-center gap-1 cursor-pointer ${
                        active ? 'border-[#e5a00d] bg-[#1e2430]' : 'border-white/10 bg-[#0d1117]'
                      }`}
                    >
                      <div className="w-full h-7 relative" style={{ background: skin.swatchCss }}>
                        {!unlocked && (
                          <div className="absolute inset-0 bg-black/55 flex items-center justify-center gap-0.5 text-[9px] font-mono-num text-[#e5a00d]">
                            <Lock className="w-3 h-3" />
                            {skin.unlockCost}
                          </div>
                        )}
                        {active && (
                          <Check className="absolute top-0.5 right-0.5 w-3 h-3 text-white drop-shadow" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              slotAttachments.map((att) => {
                const equipped = cfg[activeSlot] === att.id;
                return (
                  <button
                    key={att.id}
                    onClick={() => onUpdateGunsmith(weaponId, { ...cfg, [activeSlot]: att.id })}
                    className={`w-full px-2.5 py-2 border text-left flex items-center justify-between text-[11px] font-bold cursor-pointer ${
                      equipped
                        ? 'bg-[#2a1419] border-[#d92638] text-white'
                        : 'bg-[#0d1117] border-white/10 text-[#cbd5e1]'
                    }`}
                  >
                    <span className="truncate">{att.name}</span>
                    {equipped && <Check className="w-3.5 h-3.5 text-[#e5a00d] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Swipe Strip of Real Weapon Renders (no text names!) */}
      <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-0.5">
        {firearmList.map((w) => {
          const active = w.id === weaponId;
          return (
            <button
              key={w.id}
              onClick={() => onSelectWeapon(w.id)}
              className={`shrink-0 w-24 h-12 p-1 border bg-[#0f131a]/90 flex items-center justify-center cursor-pointer transition-all ${
                active ? 'border-[#e5a00d] scale-105 bg-[#201619]' : 'border-white/12 opacity-70 hover:opacity-100'
              }`}
            >
              {weaponThumbs[w.id] ? (
                <img src={weaponThumbs[w.id]} alt={w.category} className="w-full h-full object-contain" />
              ) : (
                <span className="text-[10px] font-bold text-white">{w.category}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
