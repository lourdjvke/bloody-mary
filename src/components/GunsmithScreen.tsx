import React, { useState } from 'react';
import { ArrowLeft, Check, Lock } from 'lucide-react';
import {
  ATTACHMENTS,
  computeWeaponSpec,
  DEFAULT_GUNSMITH,
  getWeaponById,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/data';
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
  { id: 'optic', label: 'Optic' },
  { id: 'barrel', label: 'Barrel' },
  { id: 'muzzle', label: 'Muzzle' },
  { id: 'grip', label: 'Grip' },
  { id: 'stock', label: 'Stock' },
  { id: 'magazine', label: 'Magazine' },
  { id: 'skin', label: 'Skins' },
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
  const baseStats = def.stats;
  const computed = computeWeaponSpec(weaponId, cfg);

  const firearmList = WEAPONS.filter((w) => w.slot !== 'melee' && unlockedWeapons.includes(w.id));
  const slotAttachments = activeSlot === 'skin' ? [] : ATTACHMENTS.filter((a) => a.slot === activeSlot);

  const statRows: Array<{ label: string; key: keyof typeof baseStats; max: number }> = [
    { label: 'Damage', key: 'damage', max: 100 },
    { label: 'Fire Rate', key: 'fireRate', max: 1000 },
    { label: 'Accuracy', key: 'accuracy', max: 100 },
    { label: 'Mobility', key: 'mobility', max: 100 },
    { label: 'Range', key: 'range', max: 100 },
    { label: 'Control', key: 'control', max: 100 },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-6">
      {/* Header */}
      <header className="pointer-events-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-10 px-3.5 bg-[#13171d]/92 hover:bg-[#1f2632] border border-white/12 text-sm text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Lobby
          </button>
          <div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white leading-none">
              Gunsmith · {def.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {def.slot === 'primary' && (
            <button
              onClick={() => onEquipAsPrimary(def.id)}
              className="h-10 px-4 bg-[#d92638] hover:bg-[#ef3346] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Equip Primary
            </button>
          )}
          <div className="hidden sm:block px-3 py-2 bg-[#13171d]/92 border border-white/10 font-mono-num text-sm text-[#e5a00d]">
            {credits.toLocaleString()} CR
          </div>
        </div>
      </header>

      {/* Middle: Left stats box, Center unobstructed 3D gun turntable, Right attachment list */}
      <div className="flex-1 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 my-4 min-h-0">
        {/* Left Stats */}
        <div className="pointer-events-auto hidden sm:flex flex-col gap-3 w-64 bg-[#13171d]/92 border border-white/12 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Weapon Stats</span>
            <span className="text-[11px] font-mono-num text-[#98a2b3]">Mag {computed.magSize}</span>
          </div>
          <div className="space-y-2.5">
            {statRows.map((row) => {
              const base = baseStats[row.key];
              const cur = computed.stats[row.key];
              const delta = cur - base;
              const pct = Math.min(100, (cur / row.max) * 100);
              return (
                <div key={row.key}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-[#98a2b3]">{row.label}</span>
                    <span className="font-mono-num text-white">
                      {cur}
                      {delta !== 0 && (
                        <span className={delta > 0 ? 'text-emerald-400 ml-1' : 'text-[#ef4444] ml-1'}>
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${delta > 0 ? 'bg-emerald-400' : delta < 0 ? 'bg-[#ef4444]' : 'bg-[#d92638]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-2 border-t border-white/10 text-[11px] text-[#98a2b3]">
            Drag center to rotate 3D weapon · Scroll to zoom
          </div>
        </div>

        {/* Right Attachment / Skin Selector */}
        <aside className="pointer-events-auto w-full md:w-80 bg-[#13171d]/94 border border-white/12 p-4 flex flex-col gap-2.5 max-h-full overflow-y-auto">
          <div className="text-xs text-[#98a2b3] font-medium capitalize">
            {activeSlot === 'skin' ? 'Weapon Finishes' : `${activeSlot} Attachments`}
          </div>

          {activeSlot !== 'skin'
            ? slotAttachments.map((att) => {
                const equipped = cfg[activeSlot] === att.id;
                return (
                  <button
                    key={att.id}
                    onClick={() => onUpdateGunsmith(weaponId, { ...cfg, [activeSlot]: att.id })}
                    className={`p-3 border text-left transition-colors cursor-pointer ${
                      equipped
                        ? 'bg-[#2a1419] border-[#d92638] text-white'
                        : 'bg-[#0f1318] border-white/10 text-[#cbd5e1] hover:bg-[#192029]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{att.name}</span>
                      {equipped && <Check className="w-4 h-4 text-[#d92638]" />}
                    </div>
                    <p className="text-[11px] text-[#98a2b3] mt-1">{att.description}</p>
                    {att.suppressed && (
                      <div className="text-[10px] text-[#e5a00d] mt-1">Silenced shots & reduced muzzle flash</div>
                    )}
                  </button>
                );
              })
            : WEAPON_SKINS.map((skin) => {
                const unlocked = unlockedSkins.includes(skin.id);
                const equipped = cfg.skin === skin.id;
                return (
                  <button
                    key={skin.id}
                    onClick={() => {
                      if (unlocked) onUpdateGunsmith(weaponId, { ...cfg, skin: skin.id });
                      else onUnlockSkin(skin);
                    }}
                    className={`p-3 border text-left flex items-center gap-3 cursor-pointer ${
                      equipped ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10 hover:bg-[#192029]'
                    }`}
                  >
                    <div
                      className="w-9 h-9 border border-white/20 shrink-0"
                      style={{ background: skin.swatchCss }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-white truncate">{skin.name}</div>
                      <div className="text-[11px] text-[#98a2b3]">{skin.rarity}</div>
                    </div>
                    {equipped ? (
                      <Check className="w-4 h-4 text-[#d92638]" />
                    ) : !unlocked ? (
                      <span className="text-[11px] font-mono-num text-[#e5a00d] flex items-center gap-1">
                        <Lock className="w-3 h-3" /> {skin.unlockCost}
                      </span>
                    ) : null}
                  </button>
                );
              })}
        </aside>
      </div>

      {/* Bottom: Weapon selector + Attachment slot tabs */}
      <footer className="pointer-events-auto flex flex-col gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {SLOTS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSlot(s.id)}
              className={`px-4 py-2 text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                activeSlot === s.id
                  ? 'bg-[#d92638] border-[#d92638] text-white'
                  : 'bg-[#13171d]/92 border-white/10 text-[#cbd5e1] hover:bg-[#1e2530]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {firearmList.map((w) => (
            <button
              key={w.id}
              onClick={() => onSelectWeapon(w.id)}
              className={`px-3 py-1.5 text-xs border cursor-pointer whitespace-nowrap ${
                w.id === weaponId
                  ? 'bg-white text-black font-semibold border-white'
                  : 'bg-[#0f1318]/90 text-[#98a2b3] border-white/10 hover:text-white'
              }`}
            >
              {w.name}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
};
