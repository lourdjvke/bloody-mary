import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, Wrench } from 'lucide-react';
import {
  GRENADES,
  OPERATOR_ABILITIES,
  PERKS,
  WEAPONS,
} from '../game/data';
import { GrenadeType, LoadoutData, WeaponDef } from '../game/types';

interface LoadoutScreenProps {
  loadout: LoadoutData;
  unlockedWeapons: string[];
  credits: number;
  onUpdateLoadout: (patch: Partial<LoadoutData>) => void;
  onUnlockWeapon: (weapon: WeaponDef) => void;
  onOpenGunsmith: (weaponId: string) => void;
  onBack: () => void;
}

type SlotTab = 'primary' | 'secondary' | 'melee' | 'equipment' | 'ability' | 'perks';

export const LoadoutScreen: React.FC<LoadoutScreenProps> = ({
  loadout,
  unlockedWeapons,
  credits,
  onUpdateLoadout,
  onUnlockWeapon,
  onOpenGunsmith,
  onBack,
}) => {
  const [tab, setTab] = useState<SlotTab>('primary');

  const slotWeapons = WEAPONS.filter((w) =>
    tab === 'primary' ? w.slot === 'primary' : tab === 'secondary' ? w.slot === 'secondary' : w.slot === 'melee'
  );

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
          <h1 className="font-display font-bold text-3xl text-white tracking-wide">Loadout</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenGunsmith(loadout.primaryId)}
            className="h-10 px-4 bg-[#d92638] hover:bg-[#ef3346] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            Open Gunsmith
          </button>
          <div className="hidden sm:block px-3 py-2 bg-[#13171d]/92 border border-white/10 font-mono-num text-sm text-[#e5a00d]">
            {credits.toLocaleString()} CR
          </div>
        </div>
      </header>

      {/* Main Content — Left category drawer, center open for live 3D weapon preview */}
      <div className="flex-1 flex flex-col md:flex-row justify-between items-stretch gap-4 my-4 min-h-0">
        {/* Right panel: active slot choices */}
        <aside className="pointer-events-auto md:ml-auto w-full md:w-96 bg-[#13171d]/94 border border-white/12 p-4 flex flex-col gap-3 max-h-full overflow-y-auto">
          {(tab === 'primary' || tab === 'secondary' || tab === 'melee') && (
            <>
              <div className="text-xs text-[#98a2b3] font-medium capitalize">{tab} Weapons</div>
              <div className="space-y-2">
                {slotWeapons.map((w) => {
                  const isUnlocked = unlockedWeapons.includes(w.id);
                  const equippedId =
                    tab === 'primary' ? loadout.primaryId : tab === 'secondary' ? loadout.secondaryId : loadout.meleeId;
                  const equipped = equippedId === w.id;
                  return (
                    <div
                      key={w.id}
                      className={`p-3 border transition-colors ${
                        equipped ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display font-bold text-xl text-white leading-tight">{w.name}</div>
                          <div className="text-[11px] text-[#98a2b3]">{w.category} · Mag {w.magSize}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isUnlocked && w.slot !== 'melee' && (
                            <button
                              onClick={() => onOpenGunsmith(w.id)}
                              className="px-2 py-1 text-[11px] bg-[#1d2430] hover:bg-[#2a3344] border border-white/10 text-white cursor-pointer"
                            >
                              Gunsmith
                            </button>
                          )}
                          {isUnlocked ? (
                            <button
                              onClick={() =>
                                onUpdateLoadout(
                                  tab === 'primary'
                                    ? { primaryId: w.id }
                                    : tab === 'secondary'
                                      ? { secondaryId: w.id }
                                      : { meleeId: w.id }
                                )
                              }
                              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                equipped ? 'bg-[#d92638] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                            >
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          ) : (
                            <button
                              onClick={() => onUnlockWeapon(w)}
                              disabled={credits < w.unlockCost}
                              className={`px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1 ${
                                credits >= w.unlockCost
                                  ? 'bg-[#e5a00d] text-black cursor-pointer'
                                  : 'bg-white/10 text-[#6b7280] cursor-not-allowed'
                              }`}
                            >
                              <Lock className="w-3 h-3" /> {w.unlockCost}
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-[#98a2b3] mt-1.5">{w.description}</p>
                      <div className="grid grid-cols-3 gap-2 mt-2 text-[10px] font-mono-num text-[#cbd5e1]">
                        <span>DMG {w.stats.damage}</span>
                        <span>ROF {w.stats.fireRate}</span>
                        <span>ACC {w.stats.accuracy}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'equipment' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Lethal Ordnance</div>
                <div className="space-y-2">
                  {GRENADES.filter((g) => g.category === 'lethal').map((g) => (
                    <button
                      key={g.id}
                      onClick={() => onUpdateLoadout({ lethalId: g.id as GrenadeType })}
                      className={`w-full p-3 border text-left cursor-pointer ${
                        loadout.lethalId === g.id ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span className="font-semibold text-sm text-white">{g.name}</span>
                        {loadout.lethalId === g.id && <Check className="w-4 h-4 text-[#d92638]" />}
                      </div>
                      <p className="text-[11px] text-[#98a2b3] mt-1">{g.description}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Tactical Ordnance</div>
                <div className="space-y-2">
                  {GRENADES.filter((g) => g.category === 'tactical').map((g) => (
                    <button
                      key={g.id}
                      onClick={() => onUpdateLoadout({ tacticalId: g.id as GrenadeType })}
                      className={`w-full p-3 border text-left cursor-pointer ${
                        loadout.tacticalId === g.id ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span className="font-semibold text-sm text-white">{g.name}</span>
                        {loadout.tacticalId === g.id && <Check className="w-4 h-4 text-[#d92638]" />}
                      </div>
                      <p className="text-[11px] text-[#98a2b3] mt-1">{g.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'ability' && (
            <div className="space-y-2">
              <div className="text-xs text-[#98a2b3] mb-1">Operator Field Ability</div>
              {OPERATOR_ABILITIES.map((ab) => (
                <button
                  key={ab.id}
                  onClick={() => onUpdateLoadout({ abilityId: ab.id })}
                  className={`w-full p-3 border text-left cursor-pointer ${
                    loadout.abilityId === ab.id ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10'
                  }`}
                >
                  <div className="flex justify-between">
                    <span className="font-semibold text-sm text-white">{ab.name}</span>
                    <span className="font-mono-num text-[11px] text-[#e5a00d]">{ab.cooldown}s CD</span>
                  </div>
                  <p className="text-[11px] text-[#98a2b3] mt-1">{ab.description}</p>
                </button>
              ))}
            </div>
          )}

          {tab === 'perks' && (
            <div className="space-y-4">
              {([1, 2, 3] as const).map((slotNum) => {
                const currentPerk = slotNum === 1 ? loadout.perk1 : slotNum === 2 ? loadout.perk2 : loadout.perk3;
                return (
                  <div key={slotNum}>
                    <div className="text-xs text-[#98a2b3] mb-2">Perk Slot {slotNum}</div>
                    <div className="space-y-1.5">
                      {PERKS.filter((p) => p.slot === slotNum).map((p) => (
                        <button
                          key={p.id}
                          onClick={() =>
                            onUpdateLoadout(
                              slotNum === 1 ? { perk1: p.id } : slotNum === 2 ? { perk2: p.id } : { perk3: p.id }
                            )
                          }
                          className={`w-full p-2.5 border text-left cursor-pointer ${
                            currentPerk === p.id ? 'bg-[#2a1419] border-[#d92638]' : 'bg-[#0f1318] border-white/10'
                          }`}
                        >
                          <div className="font-semibold text-xs text-white">{p.name}</div>
                          <div className="text-[11px] text-[#98a2b3]">{p.description}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom slot tabs */}
      <footer className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'primary', label: 'Primary' },
            { id: 'secondary', label: 'Secondary' },
            { id: 'melee', label: 'Melee' },
            { id: 'equipment', label: 'Grenades' },
            { id: 'ability', label: 'Ability' },
            { id: 'perks', label: 'Perks' },
          ] as Array<{ id: SlotTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#d92638] border-[#d92638] text-white'
                : 'bg-[#13171d]/92 border-white/10 text-[#cbd5e1] hover:bg-[#1e2530]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </footer>
    </div>
  );
};
