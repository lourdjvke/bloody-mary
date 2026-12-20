import React from 'react';
import { getMapById, getRankLabel } from '../game/data';
import { MatchResultPayload } from '../game/types';

interface MatchResultsScreenProps {
  result: MatchResultPayload;
  newRankPoints: number;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export const MatchResultsScreen: React.FC<MatchResultsScreenProps> = ({
  result,
  newRankPoints,
  onPlayAgain,
  onReturnLobby,
}) => {
  const map = getMapById(result.map);

  return (
    <div className="absolute inset-0 z-30 bg-[#0b0d10] flex flex-col justify-between overflow-y-auto p-5 md:p-8">
      <div className="max-w-4xl w-full mx-auto space-y-6">
        {/* Outcome banner */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/12 pb-5">
          <div>
            <div className="text-xs text-[#98a2b3]">
              {result.mode.toUpperCase()} · {map.name} {result.isRanked ? '· Ranked' : ''}
            </div>
            <h1
              className={`font-display font-extrabold leading-none tracking-wide mt-1 ${
                result.victory ? 'text-[#e5a00d]' : 'text-[#d92638]'
              }`}
              style={{ fontSize: 'clamp(2.8rem, 6vw, 4.5rem)' }}
            >
              {result.mode === 'br'
                ? result.victory
                  ? 'VICTORY ROYALE'
                  : `RANK #${result.placement || 12}`
                : result.victory
                  ? 'VICTORY'
                  : 'DEFEAT'}
            </h1>
          </div>

          {result.mode !== 'br' && (
            <div className="flex items-center gap-4 bg-[#13171d] border border-white/12 px-5 py-3">
              <div className="text-center">
                <div className="text-[10px] text-[#38bdf8]">Alpha</div>
                <div className="font-mono-num text-3xl font-bold text-white leading-none">{result.alphaScore}</div>
              </div>
              <span className="text-white/25 text-2xl">—</span>
              <div className="text-center">
                <div className="text-[10px] text-[#d92638]">Bravo</div>
                <div className="font-mono-num text-3xl font-bold text-white leading-none">{result.bravoScore}</div>
              </div>
            </div>
          )}
        </header>

        {/* Personal stats & rewards */}
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Eliminations', val: result.kills, color: 'text-white' },
            { label: 'Deaths', val: result.deaths, color: 'text-[#cbd5e1]' },
            { label: 'Headshots', val: result.headshots, color: 'text-[#e5a00d]' },
            { label: 'XP Earned', val: `+${result.xpEarned}`, color: 'text-emerald-400' },
            { label: 'Credits', val: `+${result.creditsEarned}`, color: 'text-[#e5a00d]' },
          ].map((item) => (
            <div key={item.label} className="bg-[#13171d] border border-white/10 p-3.5 text-center">
              <div className={`font-mono-num text-2xl font-bold ${item.color}`}>{item.val}</div>
              <div className="text-[11px] text-[#98a2b3] mt-0.5">{item.label}</div>
            </div>
          ))}
        </section>

        <div className="bg-[#13171d] border border-white/10 px-4 py-3 flex items-center justify-between text-sm">
          <span className="text-[#98a2b3]">Rank Progression</span>
          <span className="font-semibold text-white">
            {getRankLabel(newRankPoints)}{' '}
            <span className={`font-mono-num ml-1.5 ${result.rankDelta >= 0 ? 'text-emerald-400' : 'text-[#ef4444]'}`}>
              {result.rankDelta >= 0 ? `+${result.rankDelta}` : result.rankDelta} RP
            </span>
          </span>
        </div>

        {/* Scoreboard */}
        <div className="bg-[#13171d] border border-white/12 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/10 text-xs font-semibold text-[#cbd5e1]">
            Final Scoreboard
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
                {result.scoreboard.map((row) => (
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

        {/* Actions */}
        <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 pb-4">
          <button
            onClick={onReturnLobby}
            className="px-6 py-3 bg-[#1b212a] hover:bg-[#252d3a] border border-white/12 text-white font-display font-bold text-xl tracking-wide cursor-pointer"
          >
            Return to Lobby
          </button>
          <button
            onClick={onPlayAgain}
            className="chamfer-btn px-8 py-3 bg-[#d92638] hover:bg-[#ef3346] text-white font-display font-bold text-xl tracking-wider cursor-pointer"
          >
            Play Again
          </button>
        </footer>
      </div>
    </div>
  );
};
