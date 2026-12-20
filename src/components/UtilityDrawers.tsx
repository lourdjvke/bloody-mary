import React, { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  DAILY_REWARDS,
  getMapById,
  getRankLabel,
  getWeaponById,
  INITIAL_FRIENDS,
  OPERATORS,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/data';
import { DEFAULT_HUD_SETTINGS, xpForLevel } from '../game/storage';
import { DrawerId, FriendEntry, GameSettings, GraphicsPreset, SaveData } from '../game/types';

interface UtilityDrawersProps {
  drawer: DrawerId;
  save: SaveData;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onUpdateHud: (patch: Partial<GameSettings['hud']>) => void;
  onClaimMission: (missionId: string) => void;
  onClaimDaily: () => void;
  onUpdateName: (name: string) => void;
  onMarkNotificationsRead: () => void;
  onOpenHudEditor: () => void;
}

export const UtilityDrawers: React.FC<UtilityDrawersProps> = ({
  drawer,
  save,
  onClose,
  onUpdateSettings,
  onUpdateHud,
  onClaimMission,
  onClaimDaily,
  onUpdateName,
  onMarkNotificationsRead,
  onOpenHudEditor,
}) => {
  const [friends, setFriends] = useState<FriendEntry[]>(INITIAL_FRIENDS);
  const [nameInput, setNameInput] = useState(save.profile.name);
  const [settingsTab, setSettingsTab] = useState<'graphics' | 'controls' | 'audio'>('graphics');
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  if (!drawer) return null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyAvailable = save.profile.lastDailyClaimDate !== todayStr;
  const nextDailyDay = (save.profile.dailyStreak % 7) + 1;
  const kd = (save.profile.totalKills / Math.max(1, save.profile.totalDeaths)).toFixed(2);
  const winRate = save.profile.totalMatches > 0 ? Math.round((save.profile.totalWins / save.profile.totalMatches) * 100) : 0;
  const xpNeeded = xpForLevel(save.profile.level);

  const titles: Record<Exclude<DrawerId, null>, string> = {
    inventory: 'Inventory',
    missions: 'Missions',
    daily: 'Daily Rewards',
    profile: 'Player Profile',
    friends: 'Squad & Friends',
    notifications: 'Notifications',
    settings: 'Settings',
    hud_editor: 'HUD Layout Editor',
  };

  if (drawer === 'hud_editor') {
    const items = Object.entries(save.settings.hud.positions);
    return (
      <div
        className="absolute inset-0 z-50 bg-[#0b0d10]/96 flex flex-col"
        onPointerMove={(e) => {
          if (!draggingKey) return;
          const x = Math.max(6, Math.min(94, (e.clientX / window.innerWidth) * 100));
          const y = Math.max(14, Math.min(92, (e.clientY / window.innerHeight) * 100));
          onUpdateHud({
            positions: {
              ...save.settings.hud.positions,
              [draggingKey]: { ...save.settings.hud.positions[draggingKey], x, y },
            },
          });
        }}
        onPointerUp={() => setDraggingKey(null)}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3 bg-[#13171d] border-b border-white/10">
          <div className="text-sm font-semibold text-white">Drag controls to reposition</div>
          <div className="flex items-center gap-3">
            <label className="hidden sm:flex items-center gap-2 text-xs text-[#cbd5e1]">
              Scale
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={save.settings.hud.buttonScale}
                onChange={(e) => onUpdateHud({ buttonScale: Number(e.target.value) })}
                className="tactical-slider w-24"
              />
            </label>
            <label className="hidden sm:flex items-center gap-2 text-xs text-[#cbd5e1]">
              Opacity
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.05}
                value={save.settings.hud.opacity}
                onChange={(e) => onUpdateHud({ opacity: Number(e.target.value) })}
                className="tactical-slider w-24"
              />
            </label>
            <button
              onClick={() => onUpdateHud(structuredClone(DEFAULT_HUD_SETTINGS))}
              className="px-3 py-1.5 text-xs bg-[#1e2530] text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold bg-[#d92638] text-white cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
        <div className="relative flex-1 overflow-hidden">
          {items.map(([key, pos]) => (
            <div
              key={key}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingKey(key);
              }}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: `translate(-50%, -50%) scale(${pos.scale * save.settings.hud.buttonScale})`,
                opacity: save.settings.hud.opacity,
              }}
              className={`absolute flex items-center justify-center rounded-full border-2 cursor-move select-none uppercase text-[11px] font-bold tracking-wide ${
                key === 'joystick' ? 'w-28 h-28' : key === 'fire' ? 'w-20 h-20 bg-[#d92638]/40' : 'w-14 h-14'
              } ${draggingKey === key ? 'border-[#e5a00d] text-[#e5a00d]' : 'border-white/55 text-white bg-[#13171d]/80'}`}
            >
              {key}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-50 bg-[#0b0d10]/82 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[86vh] bg-[#13171d] border border-white/14 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <h2 className="font-display font-bold text-2xl text-white tracking-wide">{titles[drawer]}</h2>
          <button
            onClick={onClose}
            className="w-9 h-9 bg-[#1b212a] hover:bg-[#28313f] flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {drawer === 'inventory' && (
            <div className="space-y-5">
              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Owned Weapons ({save.unlockedWeapons.length}/{WEAPONS.length})</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {save.unlockedWeapons.map((id) => {
                    const w = getWeaponById(id);
                    return (
                      <div key={id} className="p-3 bg-[#0f1318] border border-white/10">
                        <div className="font-display font-bold text-lg text-white leading-tight">{w.name}</div>
                        <div className="text-[11px] text-[#98a2b3]">{w.category} · {w.slot}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Operators ({save.unlockedOperators.length}/{OPERATORS.length})</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {save.unlockedOperators.map((id) => {
                    const o = OPERATORS.find((x) => x.id === id);
                    if (!o) return null;
                    return (
                      <div key={id} className="p-3 bg-[#0f1318] border border-white/10">
                        <div className="font-display font-bold text-lg text-white leading-tight">{o.callsign}</div>
                        <div className="text-[11px] text-[#98a2b3]">{o.faction}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Weapon Skins ({save.unlockedSkins.length}/{WEAPON_SKINS.length})</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {save.unlockedSkins.map((id) => {
                    const s = WEAPON_SKINS.find((x) => x.id === id);
                    if (!s) return null;
                    return (
                      <div key={id} className="p-2.5 bg-[#0f1318] border border-white/10 flex items-center gap-2.5">
                        <div className="w-7 h-7 border border-white/20 shrink-0" style={{ background: s.swatchCss }} />
                        <div className="text-xs font-medium text-white truncate">{s.name}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {drawer === 'missions' && (
            <div className="space-y-2.5">
              {save.missions.map((m) => {
                const done = m.progress >= m.target;
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                return (
                  <div key={m.id} className="p-4 bg-[#0f1318] border border-white/10 flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-white">{m.title}</div>
                      <div className="text-xs text-[#98a2b3] mt-0.5">{m.description}</div>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="flex-1 h-1.5 bg-white/10 overflow-hidden">
                          <div className="h-full bg-[#d92638]" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="font-mono-num text-[11px] text-[#cbd5e1]">{Math.min(m.progress, m.target)}/{m.target}</span>
                      </div>
                      <div className="text-[11px] text-[#e5a00d] mt-1.5 font-mono-num">
                        +{m.rewardCredits} CR · +{m.rewardXp} XP
                      </div>
                    </div>
                    <button
                      onClick={() => onClaimMission(m.id)}
                      disabled={!done || m.claimed}
                      className={`px-4 py-2 text-xs font-semibold shrink-0 ${
                        m.claimed
                          ? 'bg-white/5 text-[#6b7280] cursor-default'
                          : done
                            ? 'bg-[#d92638] hover:bg-[#ef3346] text-white cursor-pointer'
                            : 'bg-white/10 text-[#98a2b3] cursor-not-allowed'
                      }`}
                    >
                      {m.claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {drawer === 'daily' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DAILY_REWARDS.map((r) => {
                  const claimed = r.day <= (save.profile.dailyStreak % 7) && !dailyAvailable
                    ? true
                    : r.day < nextDailyDay;
                  const isToday = r.day === nextDailyDay && dailyAvailable;
                  return (
                    <div
                      key={r.day}
                      className={`p-3 border text-center ${
                        isToday
                          ? 'bg-[#2a1419] border-[#d92638]'
                          : claimed
                            ? 'bg-[#0c0f13] border-white/6 opacity-60'
                            : 'bg-[#0f1318] border-white/10'
                      }`}
                    >
                      <div className="text-[11px] text-[#98a2b3]">Day {r.day}</div>
                      <div className="font-display font-bold text-lg text-white mt-1">{r.label}</div>
                      <div className="text-[10px] text-[#e5a00d] mt-1 font-mono-num">+{r.xp} XP</div>
                      {claimed && <div className="mt-1.5 text-[10px] text-emerald-400 flex justify-center items-center gap-1"><Check className="w-3 h-3" /> Claimed</div>}
                    </div>
                  );
                })}
              </div>
              <button
                onClick={onClaimDaily}
                disabled={!dailyAvailable}
                className={`w-full py-3 font-display font-bold text-xl tracking-wider ${
                  dailyAvailable
                    ? 'bg-[#d92638] hover:bg-[#ef3346] text-white cursor-pointer'
                    : 'bg-white/10 text-[#98a2b3] cursor-not-allowed'
                }`}
              >
                {dailyAvailable ? `Claim Day ${nextDailyDay} Supply Drop` : 'Already Claimed Today'}
              </button>
            </div>
          )}

          {drawer === 'profile' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0f1318] border border-white/10 p-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#d92638] flex items-center justify-center font-display font-extrabold text-2xl text-white">
                    {save.profile.level}
                  </div>
                  <div>
                    <div className="text-xs text-[#98a2b3]">{getRankLabel(save.profile.rankPoints)} · {save.profile.rankPoints} RP</div>
                    <div className="w-44 h-1.5 bg-white/10 mt-1.5 overflow-hidden">
                      <div className="h-full bg-[#e5a00d]" style={{ width: `${Math.min(100, (save.profile.xp / xpNeeded) * 100)}%` }} />
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    value={nameInput}
                    maxLength={16}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="bg-[#171c24] border border-white/12 px-3 py-1.5 text-sm text-white w-36"
                  />
                  <button
                    onClick={() => onUpdateName(nameInput.trim() || 'VANGUARD-01')}
                    className="px-3 py-1.5 bg-[#d92638] text-xs font-semibold text-white cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                {[
                  { label: 'Eliminations', val: save.profile.totalKills },
                  { label: 'K/D Ratio', val: kd },
                  { label: 'Win Rate', val: `${winRate}%` },
                  { label: 'Headshots', val: save.profile.totalHeadshots },
                ].map((s) => (
                  <div key={s.label} className="p-3 bg-[#0f1318] border border-white/10">
                    <div className="font-mono-num text-xl font-bold text-white">{s.val}</div>
                    <div className="text-[11px] text-[#98a2b3] mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              <div>
                <div className="text-xs text-[#98a2b3] mb-2">Recent Matches</div>
                {save.matchHistory.length === 0 ? (
                  <div className="text-xs text-[#6b7280] py-4 text-center bg-[#0f1318] border border-white/8">
                    No completed matches yet. Deploy to record stats.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {save.matchHistory.slice(0, 6).map((h) => (
                      <div key={h.id} className="px-3.5 py-2.5 bg-[#0f1318] border border-white/8 flex items-center justify-between text-xs">
                        <div>
                          <span className={`font-semibold mr-2 ${h.victory ? 'text-emerald-400' : 'text-[#ef4444]'}`}>
                            {h.victory ? 'VICTORY' : 'DEFEAT'}
                          </span>
                          <span className="text-white">{h.mode.toUpperCase()} · {getMapById(h.map).name}</span>
                        </div>
                        <span className="font-mono-num text-[#cbd5e1]">{h.kills}/{h.deaths} · +{h.xpEarned} XP</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {drawer === 'friends' && (
            <div className="space-y-2">
              {friends.map((f) => (
                <div key={f.id} className="p-3.5 bg-[#0f1318] border border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-white">{f.name}</div>
                    <div className="text-[11px] text-[#98a2b3]">Lvl {f.level} · {f.rank} · {f.status}</div>
                  </div>
                  <button
                    disabled={f.status === 'Offline' || f.invited}
                    onClick={() => setFriends((prev) => prev.map((x) => (x.id === f.id ? { ...x, invited: true } : x)))}
                    className={`px-3 py-1.5 text-xs font-semibold ${
                      f.invited
                        ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/30'
                        : f.status === 'Offline'
                          ? 'bg-white/5 text-[#6b7280]'
                          : 'bg-[#d92638] hover:bg-[#ef3346] text-white cursor-pointer'
                    }`}
                  >
                    {f.invited ? 'Invited' : 'Invite'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {drawer === 'notifications' && (
            <div className="space-y-2.5">
              <div className="flex justify-end">
                <button
                  onClick={onMarkNotificationsRead}
                  className="text-xs text-[#e5a00d] hover:underline cursor-pointer"
                >
                  Mark all as read
                </button>
              </div>
              {save.notifications.map((n) => (
                <div key={n.id} className="p-3.5 bg-[#0f1318] border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{n.title}</span>
                    <span className="text-[11px] text-[#98a2b3]">{n.time}</span>
                  </div>
                  <p className="text-xs text-[#98a2b3] mt-1">{n.body}</p>
                </div>
              ))}
            </div>
          )}

          {drawer === 'settings' && (
            <div className="space-y-4">
              <div className="flex gap-1 bg-[#0b0d10] p-1">
                {(['graphics', 'controls', 'audio'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setSettingsTab(t)}
                    className={`flex-1 py-2 text-xs font-semibold capitalize cursor-pointer ${
                      settingsTab === t ? 'bg-[#d92638] text-white' : 'text-[#98a2b3] hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {settingsTab === 'graphics' && (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-[#98a2b3] mb-2">Graphics Preset</div>
                    <div className="grid grid-cols-4 gap-2">
                      {(['low', 'medium', 'high', 'very_high'] as GraphicsPreset[]).map((g) => (
                        <button
                          key={g}
                          onClick={() => onUpdateSettings({ graphics: g })}
                          className={`py-2 text-xs font-medium capitalize border cursor-pointer ${
                            save.settings.graphics === g ? 'bg-[#2a1419] border-[#d92638] text-white' : 'bg-[#0f1318] border-white/10 text-[#98a2b3]'
                          }`}
                        >
                          {g.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#cbd5e1]">Frame Rate Target</span>
                    <div className="flex gap-1">
                      {([30, 60] as const).map((fps) => (
                        <button
                          key={fps}
                          onClick={() => onUpdateSettings({ targetFps: fps })}
                          className={`px-3 py-1.5 text-xs font-mono-num border cursor-pointer ${
                            save.settings.targetFps === fps ? 'bg-[#d92638] border-[#d92638] text-white' : 'bg-[#0f1318] border-white/10 text-[#98a2b3]'
                          }`}
                        >
                          {fps} FPS
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#cbd5e1]">View Distance</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.1}
                      value={save.settings.viewDistance}
                      onChange={(e) => onUpdateSettings({ viewDistance: Number(e.target.value) })}
                      className="tactical-slider w-40"
                    />
                  </div>
                  {[
                    { label: 'Dynamic Shadows', key: 'shadows' as const },
                    { label: 'Anti-Aliasing', key: 'antiAliasing' as const },
                    { label: 'Show FPS Counter', key: 'showFps' as const },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center justify-between cursor-pointer">
                      <span className="text-xs text-[#cbd5e1]">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={save.settings[item.key]}
                        onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                        className="accent-[#d92638] w-4 h-4"
                      />
                    </label>
                  ))}
                </div>
              )}

              {settingsTab === 'controls' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#cbd5e1]">Look Sensitivity ({save.settings.sensitivity.toFixed(1)})</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.4}
                      step={0.1}
                      value={save.settings.sensitivity}
                      onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
                      className="tactical-slider w-40"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#cbd5e1]">ADS Sensitivity ({save.settings.adsSensitivity.toFixed(2)})</span>
                    <input
                      type="range"
                      min={0.2}
                      max={1.6}
                      step={0.05}
                      value={save.settings.adsSensitivity}
                      onChange={(e) => onUpdateSettings({ adsSensitivity: Number(e.target.value) })}
                      className="tactical-slider w-40"
                    />
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-[#cbd5e1]">Gyroscope Aiming (Mobile)</span>
                    <input
                      type="checkbox"
                      checked={save.settings.gyroEnabled}
                      onChange={(e) => onUpdateSettings({ gyroEnabled: e.target.checked })}
                      className="accent-[#d92638] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-[#cbd5e1]">Auto-Reload on Empty</span>
                    <input
                      type="checkbox"
                      checked={save.settings.autoReload}
                      onChange={(e) => onUpdateSettings({ autoReload: e.target.checked })}
                      className="accent-[#d92638] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-[#cbd5e1]">Left-Handed HUD Flip</span>
                    <input
                      type="checkbox"
                      checked={save.settings.hud.leftHanded}
                      onChange={(e) => onUpdateHud({ leftHanded: e.target.checked })}
                      className="accent-[#d92638] w-4 h-4"
                    />
                  </label>
                  <div className="pt-2 border-t border-white/10">
                    <button
                      onClick={onOpenHudEditor}
                      className="w-full py-2.5 bg-[#1e2530] hover:bg-[#2a3342] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      Customize Mobile HUD Layout
                    </button>
                  </div>
                  <div className="text-[11px] text-[#98a2b3] leading-relaxed bg-[#0f1318] p-3 border border-white/8">
                    Desktop: WASD move · Drag or L to lock mouse · Left-click fire · Right-click ADS · R reload · G hold/throw grenade · Space jump · C crouch/slide · Z prone · E interact/vehicle · Q ability · V toggle FPP/TPP · 1/2/3 switch weapon.
                  </div>
                </div>
              )}

              {settingsTab === 'audio' && (
                <div className="space-y-4">
                  {[
                    { label: 'Master Volume', key: 'masterVolume' as const },
                    { label: 'SFX & Combat', key: 'sfxVolume' as const },
                    { label: 'Lobby Soundtrack', key: 'musicVolume' as const },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between">
                      <span className="text-xs text-[#cbd5e1]">
                        {item.label} ({Math.round(save.settings[item.key] * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={save.settings[item.key]}
                        onChange={(e) => onUpdateSettings({ [item.key]: Number(e.target.value) })}
                        className="tactical-slider w-40"
                      />
                    </div>
                  ))}
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-xs text-[#cbd5e1]">Mute All Audio</span>
                    <input
                      type="checkbox"
                      checked={save.settings.muted}
                      onChange={(e) => onUpdateSettings({ muted: e.target.checked })}
                      className="accent-[#d92638] w-4 h-4"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
