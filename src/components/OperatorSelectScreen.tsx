import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, RotateCcw, Sliders } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  CAMO_OPTIONS,
  DEFAULT_OPERATOR_CUSTOMIZATION,
  FACEMASK_OPTIONS,
  getAbilityById,
  HEADGEAR_OPTIONS,
  OPERATORS,
  VISOR_SWATCHES,
} from '../game/data';
import { OperatorCustomization, OperatorDef } from '../game/types';

export type PreviewPose = 'idle' | 'aim' | 'reload' | 'inspect' | 'crouch' | 'jump';

interface OperatorSelectScreenProps {
  selectedOperatorId: string;
  unlockedOperators: string[];
  credits: number;
  customization: OperatorCustomization;
  onUpdateCustomization: (patch: Partial<OperatorCustomization>) => void;
  onSelect: (id: string) => void;
  onUnlock: (op: OperatorDef) => void;
  onBack: () => void;
  onAnimChange: (anim: PreviewPose) => void;
  currentAnim: PreviewPose;
}

const PREVIEW_POSES: PreviewPose[] = ['idle', 'aim', 'crouch', 'jump', 'reload', 'inspect'];

export const OperatorSelectScreen: React.FC<OperatorSelectScreenProps> = ({
  selectedOperatorId,
  unlockedOperators,
  credits,
  customization,
  onUpdateCustomization,
  onSelect,
  onUnlock,
  onBack,
  onAnimChange,
  currentAnim,
}) => {
  const [previewId, setPreviewId] = useState(selectedOperatorId);
  const [tab, setTab] = useState<'details' | 'customize'>('customize');
  const op = OPERATORS.find((o) => o.id === previewId) || OPERATORS[0];
  const unlocked = unlockedOperators.includes(op.id);
  const equipped = selectedOperatorId === op.id;
  const ability = getAbilityById(op.abilityId);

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
          <h1 className="font-display font-bold text-3xl text-white tracking-wide">Operators</h1>
        </div>
        <div className="px-3.5 py-2 bg-[#13171d]/92 border border-white/10 font-mono-num text-sm text-[#e5a00d]">
          {credits.toLocaleString()} CR
        </div>
      </header>

      {/* Center transparent over 3D turntable; Right detail / customize drawer */}
      <div className="flex-1 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 my-4 min-h-0">
        {/* Left compact pose controls */}
        <div className="pointer-events-auto flex md:flex-col flex-wrap gap-1.5">
          {PREVIEW_POSES.map((anim) => (
            <button
              key={anim}
              onClick={() => onAnimChange(anim)}
              className={`px-3 py-1.5 text-xs font-medium border capitalize cursor-pointer whitespace-nowrap ${
                currentAnim === anim
                  ? 'bg-[#d92638] border-[#d92638] text-white'
                  : 'bg-[#13171d]/90 border-white/10 text-[#cbd5e1] hover:bg-[#1f2631]'
              }`}
            >
              {anim}
            </button>
          ))}
        </div>

        {/* Right detail / customization panel */}
        <aside className="pointer-events-auto w-full md:w-84 bg-[#13171d]/94 border border-white/12 flex flex-col max-h-full overflow-hidden">
          <div className="grid grid-cols-2 border-b border-white/10 shrink-0">
            <button
              onClick={() => setTab('details')}
              className={`py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                tab === 'details'
                  ? 'bg-[#2a1419] text-white border-b-2 border-[#d92638]'
                  : 'text-[#98a2b3] hover:text-white'
              }`}
            >
              Dossier
            </button>
            <button
              onClick={() => setTab('customize')}
              className={`py-2.5 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                tab === 'customize'
                  ? 'bg-[#2a1419] text-white border-b-2 border-[#d92638]'
                  : 'text-[#98a2b3] hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              Customize
            </button>
          </div>

          <div className="p-4 flex flex-col gap-4 overflow-y-auto min-h-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#98a2b3]">{op.faction} · {op.rarity}</div>
                <div className="font-display font-extrabold text-3xl text-white leading-tight mt-0.5">
                  {op.callsign}
                </div>
                <div className="text-xs text-[#cbd5e1]">{op.name}</div>
              </div>
              {tab === 'customize' && (
                <button
                  onClick={() => onUpdateCustomization(DEFAULT_OPERATOR_CUSTOMIZATION)}
                  title="Reset customization"
                  className="p-1.5 bg-[#0b0d10]/80 hover:bg-[#1f2632] border border-white/12 text-[#cbd5e1] cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {tab === 'details' ? (
              <>
                <p className="text-xs text-[#98a2b3] leading-relaxed">{op.description}</p>

                <div className="space-y-2 pt-3 border-t border-white/10 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#98a2b3]">Outfit</span>
                    <span className="text-white text-right">{op.outfit}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#98a2b3]">Gear</span>
                    <span className="text-white text-right">{op.equipment}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#98a2b3]">Signature Ability</span>
                    <span className="text-[#e5a00d] text-right">{ability.name}</span>
                  </div>
                </div>

                <p className="text-[11px] text-[#98a2b3] bg-[#0b0d10]/70 p-2.5 border border-white/8">
                  {ability.description}
                </p>
              </>
            ) : (
              <div className="space-y-3.5 pt-2 border-t border-white/10">
                {/* Headgear */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3] mb-1.5">
                    Headgear
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {HEADGEAR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onUpdateCustomization({ headgear: opt.id })}
                        className={`px-2 py-1.5 text-[11px] border text-left truncate cursor-pointer transition-colors ${
                          customization.headgear === opt.id
                            ? 'bg-[#2a1419] border-[#d92638] text-white'
                            : 'bg-[#0b0d10]/75 border-white/10 text-[#cbd5e1] hover:bg-[#1d2430]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Uniform Camo */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3] mb-1.5">
                    Uniform Camo
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CAMO_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onUpdateCustomization({ camo: opt.id })}
                        className={`px-2 py-1.5 text-[11px] border flex items-center gap-2 cursor-pointer transition-colors ${
                          customization.camo === opt.id
                            ? 'bg-[#2a1419] border-[#d92638] text-white'
                            : 'bg-[#0b0d10]/75 border-white/10 text-[#cbd5e1] hover:bg-[#1d2430]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 shrink-0 border border-white/25"
                          style={{ background: opt.swatch }}
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Face Mask */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3] mb-1.5">
                    Face Mask
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FACEMASK_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onUpdateCustomization({ faceMask: opt.id })}
                        className={`px-2 py-1.5 text-[11px] border text-left truncate cursor-pointer transition-colors ${
                          customization.faceMask === opt.id
                            ? 'bg-[#2a1419] border-[#d92638] text-white'
                            : 'bg-[#0b0d10]/75 border-white/10 text-[#cbd5e1] hover:bg-[#1d2430]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accent Color */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3] mb-1.5">
                    Trim Accent
                  </div>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        onClick={() => onUpdateCustomization({ accentColor: sw.color })}
                        title={sw.label}
                        className={`w-7 h-7 border-2 cursor-pointer transition-transform ${
                          customization.accentColor === sw.color
                            ? 'border-white scale-110'
                            : 'border-white/20 hover:border-white/60'
                        }`}
                        style={{ backgroundColor: sw.css }}
                      />
                    ))}
                  </div>
                </div>

                {/* Visor Color */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#98a2b3] mb-1.5">
                    Visor Lens
                  </div>
                  <div className="flex items-center gap-2">
                    {VISOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.color}
                        onClick={() => onUpdateCustomization({ visorColor: sw.color })}
                        title={sw.label}
                        className={`w-7 h-7 border-2 cursor-pointer transition-transform ${
                          customization.visorColor === sw.color
                            ? 'border-white scale-110'
                            : 'border-white/20 hover:border-white/60'
                        }`}
                        style={{ backgroundColor: sw.css }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-4 pt-3 border-t border-white/10 shrink-0">
            {unlocked ? (
              <button
                onClick={() => onSelect(op.id)}
                disabled={equipped}
                className={`w-full py-2.5 font-display font-bold text-xl tracking-wider flex items-center justify-center gap-2 transition-colors ${
                  equipped
                    ? 'bg-[#1f2937] text-[#9ca3af] cursor-default border border-white/10'
                    : 'chamfer-sm bg-[#d92638] hover:bg-[#ef3346] text-white cursor-pointer'
                }`}
              >
                {equipped ? (
                  <>
                    <Check className="w-4 h-4" /> Equipped
                  </>
                ) : (
                  'Equip Operator'
                )}
              </button>
            ) : (
              <button
                onClick={() => onUnlock(op)}
                disabled={credits < op.unlockCost}
                className={`w-full py-2.5 font-display font-bold text-xl tracking-wider flex items-center justify-center gap-2 transition-colors ${
                  credits >= op.unlockCost
                    ? 'chamfer-sm bg-[#e5a00d] hover:bg-[#f2b123] text-black cursor-pointer'
                    : 'bg-[#1f232a] text-[#6b7280] cursor-not-allowed border border-white/10'
                }`}
              >
                <Lock className="w-4 h-4" />
                Unlock · {op.unlockCost} CR
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom operator roster strip */}
      <footer className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-1">
        {OPERATORS.map((item) => {
          const isUnlocked = unlockedOperators.includes(item.id);
          const isPreview = previewId === item.id;
          const isEquipped = selectedOperatorId === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setPreviewId(item.id);
                if (isUnlocked) onSelect(item.id);
              }}
              className={`shrink-0 w-36 px-3.5 py-2.5 border text-left transition-colors cursor-pointer ${
                isPreview
                  ? 'bg-[#2a1419] border-[#d92638]'
                  : 'bg-[#13171d]/92 border-white/10 hover:bg-[#1d2430]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display font-bold text-lg text-white leading-none">{item.callsign}</span>
                {!isUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#98a2b3]" />
                ) : isEquipped ? (
                  <Check className="w-3.5 h-3.5 text-[#d92638]" />
                ) : null}
              </div>
              <div className="text-[11px] text-[#98a2b3] mt-1 truncate">{item.rarity}</div>
            </button>
          );
        })}
      </footer>
    </div>
  );
};
