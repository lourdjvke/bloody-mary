import React, { useState } from 'react';
import { ArrowLeft, Check, Play, Shield, Users } from 'lucide-react';
import { BR_CLASSES, GAME_MODES, getMapById, MAPS } from '../game/data';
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
  const activeMap = getMapById(matchConfig.map);

  return (
    <div className="absolute inset-0 z-20 bg-[#0b0d10] flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-4 px-5 md:px-8 py-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="h-10 px-3 bg-[#171c24] hover:bg-[#222935] border border-white/10 text-sm text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Lobby
          </button>
          <h1 className="font-display font-bold text-3xl text-white tracking-wide">
            {isBR ? 'Battle Royale' : 'Multiplayer Modes'}
          </h1>
        </div>

        <button
          onClick={() => onDeploy(isBR ? { mode: 'br' } : undefined)}
          className="chamfer-btn px-7 py-2.5 bg-[#d92638] hover:bg-[#ef3346] text-white font-display font-bold text-xl tracking-wider flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-white" />
          Deploy
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Mode or BR Configuration */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {!isBR ? (
            <>
              <div>
                <h2 className="text-xs text-[#98a2b3] font-medium mb-3">Select Game Mode</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {mpModes.map((m) => {
                    const active = matchConfig.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => onUpdateConfig({ mode: m.id as GameModeId, scoreLimit: m.scoreLimit })}
                        className={`p-3.5 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2a1419] border-[#d92638] text-white'
                            : 'bg-[#13171d] border-white/10 text-[#cbd5e1] hover:bg-[#1a2029]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-display font-bold text-xl leading-none">{m.name}</span>
                          {active && <Check className="w-4 h-4 text-[#d92638]" />}
                        </div>
                        <p className="text-xs text-[#98a2b3] leading-relaxed">{m.description}</p>
                        <div className="mt-2 text-[11px] font-mono-num text-[#cbd5e1]">
                          Target {m.scoreLimit} · {Math.round(m.durationSec / 60)}m · {m.botCount + 1} Ops
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Match Config */}
              <div className="bg-[#13171d] border border-white/10 p-4 space-y-4">
                <div className="text-sm font-semibold text-white">Match Configuration</div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-[#98a2b3]">Queue Type</span>
                  <div className="flex gap-1 bg-[#0b0d10] p-1">
                    {[
                      { label: 'Public', val: false },
                      { label: 'Ranked', val: true },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => onUpdateConfig({ isRanked: opt.val })}
                        className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                          matchConfig.isRanked === opt.val ? 'bg-[#d92638] text-white' : 'text-[#98a2b3] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-[#98a2b3]">Bot Difficulty</span>
                  <div className="flex gap-1 bg-[#0b0d10] p-1">
                    {(['recruit', 'veteran', 'elite'] as const).map((diff) => (
                      <button
                        key={diff}
                        onClick={() => onUpdateConfig({ botDifficulty: diff })}
                        className={`px-3 py-1.5 text-xs font-medium capitalize cursor-pointer transition-colors ${
                          matchConfig.botDifficulty === diff ? 'bg-[#d92638] text-white' : 'text-[#98a2b3] hover:text-white'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-[#13171d] border border-white/10 p-4 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users className="w-4 h-4 text-[#e5a00d]" />
                  Team Size
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['solo', 'duo', 'squad'] as BRTeamSize[]).map((sz) => (
                    <button
                      key={sz}
                      onClick={() => onUpdateConfig({ brTeamSize: sz, mode: 'br' })}
                      className={`py-3 border text-sm font-semibold uppercase tracking-wide cursor-pointer ${
                        matchConfig.brTeamSize === sz
                          ? 'bg-[#2a1419] border-[#d92638] text-white'
                          : 'bg-[#0f1318] border-white/10 text-[#98a2b3] hover:text-white'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="text-xs text-[#98a2b3] mb-2">Camera Perspective</div>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'tpp', label: 'Third-Person (TPP)' },
                      { id: 'fpp', label: 'First-Person (FPP)' },
                    ] as Array<{ id: PerspectiveMode; label: string }>).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onUpdateConfig({ brPerspective: p.id, mode: 'br' })}
                        className={`py-2.5 px-3 border text-xs font-medium cursor-pointer ${
                          matchConfig.brPerspective === p.id
                            ? 'bg-[#2a1419] border-[#d92638] text-white'
                            : 'bg-[#0f1318] border-white/10 text-[#98a2b3] hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-[#13171d] border border-white/10 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Shield className="w-4 h-4 text-[#d92638]" />
                  Operator Class
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BR_CLASSES.map((cls) => (
                    <button
                      key={cls.id}
                      onClick={() => onUpdateConfig({ brClass: cls.id as BRClassId, mode: 'br' })}
                      className={`p-3 border text-left cursor-pointer ${
                        matchConfig.brClass === cls.id
                          ? 'bg-[#2a1419] border-[#d92638] text-white'
                          : 'bg-[#0f1318] border-white/10 text-[#cbd5e1] hover:bg-[#192029]'
                      }`}
                    >
                      <div className="font-semibold text-sm">{cls.name}</div>
                      <div className="text-[11px] text-[#98a2b3] mt-0.5">{cls.perk}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Map Selection Grid with generated concept artwork */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <h2 className="text-xs text-[#98a2b3] font-medium">
            Combat Zone · Selected: <span className="text-white">{activeMap.name}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MAPS.map((map) => {
              const selected = matchConfig.map === map.id;
              return (
                <button
                  key={map.id}
                  onClick={() => onUpdateConfig({ map: map.id as MapId })}
                  className={`group relative aspect-[16/9] overflow-hidden border text-left cursor-pointer transition-all ${
                    selected ? 'border-[#d92638] ring-1 ring-[#d92638]' : 'border-white/12 hover:border-white/35'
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
                    <div className="w-full h-full bg-gradient-to-br from-[#1f2631] to-[#11151b]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d10]/95 via-[#0b0d10]/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-2xl text-white leading-none">{map.name}</span>
                      {selected && (
                        <span className="px-2 py-0.5 bg-[#d92638] text-[10px] font-semibold text-white uppercase">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#cbd5e1] mt-1">
                      {map.subtitle} · {map.biome} · {map.sizeLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="bg-[#13171d] border border-white/10 p-4 mt-1">
            <div className="text-sm font-semibold text-white">{activeMap.name} — {activeMap.subtitle}</div>
            <p className="text-xs text-[#98a2b3] mt-1 leading-relaxed">{activeMap.description}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
