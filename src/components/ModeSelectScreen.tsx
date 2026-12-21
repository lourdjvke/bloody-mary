import React, { useState } from 'react';
import { ArrowLeft, Check, Play, Shield, Users } from 'lucide-react';
import { BR_CLASSES, GAME_MODES, MAPS } from '../game/data';
import { BRClassId, BRTeamSize, GameModeId, MapId, MatchConfig, PerspectiveMode } from '../game/types';

interface ModeSelectScreenProps {
  variant: 'multiplayer' | 'battleroyale';
  matchConfig: MatchConfig;
  onUpdateConfig: (patch: Partial<MatchConfig>) => void;
  onBack: () => void;
  onDeploy: (override?: Partial<MatchConfig>) => void;
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  variant,
  matchConfig,
  onUpdateConfig,
  onBack,
  onDeploy,
}) => {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const isBR = variant === 'battleroyale';
  const mpModes = GAME_MODES.filter((m) => m.id !== 'br' && m.id !== 'training');
  const squadSize = matchConfig.squadSize || '4v4';

  return (
    <div className="absolute inset-0 z-20 bg-[#0b0d10] flex flex-col overflow-hidden safe-pad">
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/10 shrink-0 bg-[#10141a]">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="h-9 w-9 bg-[#1a202a] hover:bg-[#242c39] border border-white/12 text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="font-display font-extrabold text-2xl tracking-wider text-white">
            {isBR ? 'BATTLE ROYALE' : 'MULTIPLAYER'}
          </h1>
        </div>

        <button
          onClick={() => onDeploy(isBR ? { mode: 'br' } : undefined)}
          className="chamfer-btn px-7 py-2 bg-[#e5a00d] hover:bg-[#f5b422] text-[#0b0d10] font-display font-black text-xl tracking-widest flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-[#0b0d10]" />
          DEPLOY
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Compact Visual Chips */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {!isBR ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                {mpModes.map((m) => {
                  const active = matchConfig.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onUpdateConfig({ mode: m.id as GameModeId, scoreLimit: m.scoreLimit })}
                      className={`px-3 py-3 border text-left transition-colors cursor-pointer flex items-center justify-between ${
                        active
                          ? 'bg-[#2a1419] border-[#d92638] text-white'
                          : 'bg-[#13171d] border-white/10 text-[#cbd5e1] hover:bg-[#1a2029]'
                      }`}
                    >
                      <span className="font-display font-bold text-lg tracking-wide leading-none">
                        {m.shortName}
                      </span>
                      {active && <Check className="w-4 h-4 text-[#d92638]" />}
                    </button>
                  );
                })}
              </div>

              {/* Squad Format: 4v4 or 1v4 */}
              <div className="grid grid-cols-2 gap-2">
                {(['4v4', '1v4'] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => onUpdateConfig({ squadSize: sz })}
                    className={`py-2.5 border font-display font-extrabold text-lg tracking-widest flex items-center justify-center gap-2 cursor-pointer ${
                      squadSize === sz
                        ? 'bg-[#1b2838] border-[#38bdf8] text-white'
                        : 'bg-[#13171d] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    {sz.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Queue + AI Level */}
              <div className="flex gap-2">
                <div className="flex-1 flex bg-[#13171d] border border-white/10 p-1 gap-1">
                  {[
                    { label: 'PUB', val: false },
                    { label: 'RANK', val: true },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => onUpdateConfig({ isRanked: opt.val })}
                      className={`flex-1 py-1.5 text-[11px] font-bold tracking-wider cursor-pointer ${
                        matchConfig.isRanked === opt.val ? 'bg-[#d92638] text-white' : 'text-[#94a3b8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex-1 flex bg-[#13171d] border border-white/10 p-1 gap-1">
                  {(['recruit', 'veteran', 'elite'] as const).map((diff) => (
                    <button
                      key={diff}
                      onClick={() => onUpdateConfig({ botDifficulty: diff })}
                      className={`flex-1 py-1.5 text-[10px] font-bold uppercase cursor-pointer ${
                        matchConfig.botDifficulty === diff ? 'bg-[#e5a00d] text-[#0b0d10]' : 'text-[#94a3b8]'
                      }`}
                    >
                      {diff.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(['solo', 'duo', 'squad'] as BRTeamSize[]).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => onUpdateConfig({ brTeamSize: sz, mode: 'br' })}
                    className={`py-3 border font-display font-bold text-lg uppercase cursor-pointer ${
                      matchConfig.brTeamSize === sz
                        ? 'bg-[#2a1419] border-[#d92638] text-white'
                        : 'bg-[#13171d] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['tpp', 'fpp'] as PerspectiveMode[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => onUpdateConfig({ brPerspective: p, mode: 'br' })}
                    className={`py-2.5 border font-display font-bold text-lg uppercase cursor-pointer ${
                      matchConfig.brPerspective === p
                        ? 'bg-[#1b2838] border-[#38bdf8] text-white'
                        : 'bg-[#13171d] border-white/10 text-[#94a3b8]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BR_CLASSES.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => onUpdateConfig({ brClass: cls.id as BRClassId, mode: 'br' })}
                    className={`p-3 border flex items-center gap-2 cursor-pointer ${
                      matchConfig.brClass === cls.id
                        ? 'bg-[#2a1419] border-[#d92638] text-white'
                        : 'bg-[#13171d] border-white/10 text-[#cbd5e1]'
                    }`}
                  >
                    <Shield className="w-4 h-4 text-[#e5a00d]" />
                    <span className="font-display font-bold text-base uppercase">{cls.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Clean Image-Backed Map Cards (ZERO prose!) */}
        <div className="lg:col-span-7 grid grid-cols-2 gap-2.5">
          {MAPS.map((map) => {
            const selected = matchConfig.map === map.id;
            return (
              <button
                key={map.id}
                onClick={() => onUpdateConfig({ map: map.id as MapId })}
                className={`group relative aspect-[16/9] overflow-hidden border text-left cursor-pointer ${
                  selected ? 'border-[#e5a00d] ring-2 ring-[#e5a00d]' : 'border-white/15 hover:border-white/40'
                }`}
              >
                {!imgErrors[map.id] ? (
                  <img
                    src={map.image}
                    alt={map.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((prev) => ({ ...prev, [map.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-[#1a2029]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />
                <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
                  <span className="font-display font-extrabold text-xl text-white tracking-wider drop-shadow">
                    {map.name.toUpperCase()}
                  </span>
                  {selected && (
                    <span className="w-5 h-5 bg-[#e5a00d] text-[#0b0d10] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
