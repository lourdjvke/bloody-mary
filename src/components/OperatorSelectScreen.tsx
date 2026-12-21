import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Lock, RotateCcw } from 'lucide-react';
import {
  ACCENT_SWATCHES,
  CAMO_OPTIONS,
  DEFAULT_OPERATOR_CUSTOMIZATION,
  FACEMASK_OPTIONS,
  HEADGEAR_OPTIONS,
  OPERATORS,
  VISOR_SWATCHES,
} from '../game/data';
import { getOperatorThumbnail } from '../game/engine/thumbnails';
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

const PREVIEW_POSES: PreviewPose[] = ['idle', 'aim', 'crouch', 'jump'];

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
  const op = OPERATORS.find((o) => o.id === previewId) || OPERATORS[0];
  const unlocked = unlockedOperators.includes(op.id);
  const equipped = selectedOperatorId === op.id;

  const opThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const o of OPERATORS) {
      map[o.id] = getOperatorThumbnail(o.id, o.id === selectedOperatorId ? customization : undefined);
    }
    return map;
  }, [selectedOperatorId, customization]);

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
            {op.callsign}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {unlocked ? (
            <button
              onClick={() => onSelect(op.id)}
              className={`chamfer-btn h-9 px-5 font-display font-black text-sm tracking-widest cursor-pointer flex items-center gap-1 ${
                equipped ? 'bg-emerald-700 text-white' : 'bg-[#e5a00d] text-[#0b0d10]'
              }`}
            >
              {equipped && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              {equipped ? 'EQUIPPED' : 'EQUIP'}
            </button>
          ) : (
            <button
              onClick={() => onUnlock(op)}
              disabled={credits < op.unlockCost}
              className="chamfer-btn h-9 px-4 bg-[#d92638] disabled:bg-[#2a2f3a] text-white font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              {op.unlockCost} C
            </button>
          )}
          <div className="h-9 px-2.5 bg-[#10141a]/90 border border-white/10 flex items-center font-mono-num text-xs font-bold text-[#e5a00d]">
            {credits.toLocaleString()} C
          </div>
        </div>
      </header>

      {/* Center open for live 3D rotating operator; Left pose icons; Right visual swatches */}
      <div className="flex-1 flex items-center justify-between gap-2 my-2 min-h-0">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          {PREVIEW_POSES.map((anim) => (
            <button
              key={anim}
              onClick={() => onAnimChange(anim)}
              className={`px-2.5 py-1.5 text-[10px] font-bold uppercase border cursor-pointer ${
                currentAnim === anim
                  ? 'bg-[#d92638] border-[#d92638] text-white'
                  : 'bg-[#10141a]/85 border-white/12 text-[#cbd5e1]'
              }`}
            >
              {anim}
            </button>
          ))}
        </div>

        {/* Right Visual Customization Swatches (zero verbose descriptions!) */}
        <aside className="pointer-events-auto w-48 sm:w-60 bg-[#10141a]/90 border border-white/12 p-2.5 space-y-2.5 max-h-full overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-widest text-[#94a3b8]">GEAR</span>
            <button
              onClick={() => onUpdateCustomization(DEFAULT_OPERATOR_CUSTOMIZATION)}
              className="text-[10px] text-[#94a3b8] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Headgear visual grid */}
          <div className="grid grid-cols-4 gap-1">
            {HEADGEAR_OPTIONS.map((hg) => (
              <button
                key={hg.id}
                onClick={() => onUpdateCustomization({ headgear: hg.id })}
                className={`py-1.5 border text-[9px] font-bold uppercase cursor-pointer ${
                  customization.headgear === hg.id
                    ? 'bg-[#2a1419] border-[#e5a00d] text-white'
                    : 'bg-[#0c1016] border-white/10 text-[#94a3b8]'
                }`}
              >
                {hg.label.slice(0, 4)}
              </button>
            ))}
          </div>

          {/* Face Mask visual grid */}
          <div className="grid grid-cols-4 gap-1">
            {FACEMASK_OPTIONS.map((fm) => (
              <button
                key={fm.id}
                onClick={() => onUpdateCustomization({ faceMask: fm.id })}
                className={`py-1.5 border text-[9px] font-bold uppercase cursor-pointer ${
                  customization.faceMask === fm.id
                    ? 'bg-[#2a1419] border-[#d92638] text-white'
                    : 'bg-[#0c1016] border-white/10 text-[#94a3b8]'
                }`}
              >
                {fm.label.slice(0, 5)}
              </button>
            ))}
          </div>

          {/* Camo color swatch tiles */}
          <div className="grid grid-cols-7 gap-1">
            {CAMO_OPTIONS.map((cm) => (
              <button
                key={cm.id}
                title={cm.label}
                onClick={() => onUpdateCustomization({ camo: cm.id })}
                style={{ backgroundColor: `#${cm.armor.toString(16).padStart(6, '0')}` }}
                className={`h-6 border cursor-pointer ${
                  customization.camo === cm.id ? 'border-[#e5a00d] ring-1 ring-[#e5a00d]' : 'border-white/20'
                }`}
              />
            ))}
          </div>

          {/* Visor & Accent dots */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
            <div className="flex gap-1">
              {VISOR_SWATCHES.slice(0, 5).map((sw) => (
                <button
                  key={sw.color}
                  onClick={() => onUpdateCustomization({ visorColor: sw.color })}
                  style={{ backgroundColor: sw.css }}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    customization.visorColor === sw.color ? 'border-white scale-110' : 'border-white/25'
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-1">
              {ACCENT_SWATCHES.slice(0, 4).map((sw) => (
                <button
                  key={sw.color}
                  onClick={() => onUpdateCustomization({ accentColor: sw.color })}
                  style={{ backgroundColor: sw.css }}
                  className={`w-5 h-5 border cursor-pointer ${
                    customization.accentColor === sw.color ? 'border-white scale-110' : 'border-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Swipeable Portrait Cards (real 3D bust renders!) */}
      <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-0.5">
        {OPERATORS.map((o) => {
          const active = o.id === previewId;
          const isUnl = unlockedOperators.includes(o.id);
          return (
            <button
              key={o.id}
              onClick={() => setPreviewId(o.id)}
              className={`relative shrink-0 w-16 h-16 border overflow-hidden bg-[#10141a]/90 cursor-pointer transition-all ${
                active ? 'border-[#e5a00d] scale-105' : 'border-white/15 opacity-75 hover:opacity-100'
              }`}
            >
              {opThumbs[o.id] ? (
                <img src={opThumbs[o.id]} alt={o.callsign} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-[#1a202a]" />
              )}
              {!isUnl && (
                <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5 text-[#e5a00d]" />
                </div>
              )}
              {selectedOperatorId === o.id && (
                <div className="absolute bottom-0 right-0 w-4 h-4 bg-[#e5a00d] text-[#0b0d10] flex items-center justify-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
