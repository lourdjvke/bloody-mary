import React from 'react';
import {
  Bell,
  Calendar,
  Crosshair,
  Package,
  Settings,
  Shield,
  Target,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getGameModeById, getMapById, getOperatorById, getRankLabel, getWeaponById } from '../game/data';
import { DrawerId, SaveData, ScreenId } from '../game/types';

interface LobbyScreenProps {
  save: SaveData;
  onNavigate: (screen: ScreenId) => void;
  onOpenDrawer: (drawer: DrawerId) => void;
  onQuickPlay: (mode?: SaveData['matchConfig']['mode'], ranked?: boolean) => void;
  onToggleMute: () => void;
  onChangeAnim: (anim: 'idle' | 'aim' | 'reload' | 'inspect') => void;
  currentAnim: 'idle' | 'aim' | 'reload' | 'inspect';
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  save,
  onNavigate,
  onOpenDrawer,
  onQuickPlay,
  onToggleMute,
  onChangeAnim,
  currentAnim,
}) => {
  const op = getOperatorById(save.selectedOperatorId);
  const mode = getGameModeById(save.matchConfig.mode);
  const map = getMapById(save.matchConfig.map);
  const primary = getWeaponById(save.loadout.primaryId);
  const unreadCount = save.notifications.filter((n) => !n.read).length;
  const unclaimedMissions = save.missions.filter((m) => !m.claimed && m.progress >= m.target).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyAvailable = save.profile.lastDailyClaimDate !== todayStr;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 md:p-6">
      {/* Top Bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-4">
        {/* Profile & Brand */}
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={() => onOpenDrawer('profile')}
            className="flex items-center gap-3 bg-[#13171d]/90 hover:bg-[#1b212a] border border-white/10 px-3 py-2 transition-colors cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 bg-[#d92638] flex items-center justify-center font-display font-bold text-lg text-white">
              {save.profile.level}
            </div>
            <div className="text-left hidden sm:block">
              <div className="text-sm font-semibold text-white leading-tight whitespace-nowrap">
                {save.profile.name}
              </div>
              <div className="text-[11px] text-[#98a2b3] leading-tight whitespace-nowrap">
                {getRankLabel(save.profile.rankPoints)} · <span className="font-mono-num text-[#e5a00d]">{save.profile.credits.toLocaleString()} CR</span>
              </div>
            </div>
          </button>

          <div className="hidden lg:block pl-3 border-l border-white/12">
            <div className="font-display font-extrabold text-xl tracking-wider text-white leading-none whitespace-nowrap">
              BLOODY MARY
            </div>
          </div>
        </div>

        {/* Utility Icons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => onOpenDrawer('missions')}
            title="Missions"
            className="relative h-10 px-3 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Target className="w-4 h-4" />
            <span className="hidden md:inline">Missions</span>
            {unclaimedMissions > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 bg-[#d92638] text-white font-mono-num text-[10px]">
                {unclaimedMissions}
              </span>
            )}
          </button>
          <button
            onClick={() => onOpenDrawer('daily')}
            title="Daily Rewards"
            className="relative h-10 px-3 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Calendar className="w-4 h-4" />
            <span className="hidden md:inline">Daily</span>
            {dailyAvailable && <span className="w-1.5 h-1.5 bg-[#e5a00d] rounded-full" />}
          </button>
          <button
            onClick={() => onOpenDrawer('friends')}
            title="Friends"
            className="h-10 w-10 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOpenDrawer('notifications')}
            title="Notifications"
            className="relative h-10 w-10 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#d92638] rounded-full" />
            )}
          </button>
          <button
            onClick={onToggleMute}
            title="Toggle Audio"
            className="h-10 w-10 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            {save.settings.muted ? <VolumeX className="w-4 h-4 text-[#d92638]" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => onOpenDrawer('settings')}
            title="Settings"
            className="h-10 w-10 bg-[#13171d]/90 hover:bg-[#1d2430] border border-white/10 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Middle Area — Left Armament Rail (Center stays open for 3D operator!) */}
      <div className="flex-1 flex items-center justify-between my-4 min-h-0">
        <nav className="pointer-events-auto flex flex-col gap-2 w-40 sm:w-44">
          {[
            { id: 'operators' as ScreenId, label: 'Operators', icon: User, sub: op.callsign },
            { id: 'loadout' as ScreenId, label: 'Loadout', icon: Shield, sub: primary.name },
            { id: 'gunsmith' as ScreenId, label: 'Gunsmith', icon: Wrench, sub: 'Customize 3D' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="group flex items-center gap-3 px-3.5 py-2.5 bg-[#13171d]/88 hover:bg-[#1d232e] border border-white/10 hover:border-[#d92638]/70 transition-colors cursor-pointer text-left"
              >
                <Icon className="w-4 h-4 text-[#d92638] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white leading-tight whitespace-nowrap">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-[#98a2b3] truncate">{item.sub}</div>
                </div>
              </button>
            );
          })}
          <button
            onClick={() => onOpenDrawer('inventory')}
            className="flex items-center gap-3 px-3.5 py-2.5 bg-[#13171d]/88 hover:bg-[#1d232e] border border-white/10 hover:border-white/25 transition-colors cursor-pointer text-left"
          >
            <Package className="w-4 h-4 text-[#98a2b3] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white leading-tight whitespace-nowrap">Inventory</div>
              <div className="text-[11px] text-[#98a2b3] truncate">{save.unlockedWeapons.length} weapons</div>
            </div>
          </button>
        </nav>

        {/* Right subtle operator pose switchers */}
        <div className="pointer-events-auto hidden md:flex flex-col gap-1.5 items-end">
          <div className="text-[11px] text-[#98a2b3] mb-1">Drag center to rotate</div>
          {(['idle', 'aim', 'reload', 'inspect'] as const).map((pose) => (
            <button
              key={pose}
              onClick={() => onChangeAnim(pose)}
              className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer capitalize whitespace-nowrap ${
                currentAnim === pose
                  ? 'bg-[#d92638] border-[#d92638] text-white'
                  : 'bg-[#13171d]/85 border-white/10 text-[#cbd5e1] hover:bg-[#1f2631]'
              }`}
            >
              {pose}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Bar — Mode Entry Buttons & Primary PLAY */}
      <footer className="pointer-events-auto flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
        {/* Selected operator metadata */}
        <div className="hidden md:flex flex-col bg-[#13171d]/82 border border-white/10 px-4 py-2.5">
          <div className="font-display font-bold text-2xl text-white tracking-wide leading-tight">
            {op.callsign}
          </div>
          <div className="text-xs text-[#98a2b3]">
            {op.faction} · {op.rarity} · {op.name}
          </div>
        </div>

        {/* Mode selector strip + dominant PLAY button */}
        <div className="flex flex-wrap md:flex-nowrap items-stretch justify-end gap-2">
          <button
            onClick={() => onNavigate('multiplayer')}
            className="flex-1 md:flex-none px-4 py-3 bg-[#13171d]/92 hover:bg-[#1c232d] border border-white/12 hover:border-white/30 text-left transition-colors cursor-pointer min-w-[130px]"
          >
            <div className="flex items-center gap-1.5 text-xs text-[#98a2b3]">
              <Crosshair className="w-3.5 h-3.5 text-[#d92638]" />
              <span>Multiplayer</span>
            </div>
            <div className="font-display font-bold text-lg text-white leading-tight whitespace-nowrap">
              {mode.shortName} · {map.name}
            </div>
          </button>

          <button
            onClick={() => onNavigate('battleroyale')}
            className="flex-1 md:flex-none px-4 py-3 bg-[#13171d]/92 hover:bg-[#1c232d] border border-white/12 hover:border-white/30 text-left transition-colors cursor-pointer min-w-[130px]"
          >
            <div className="flex items-center gap-1.5 text-xs text-[#98a2b3]">
              <Shield className="w-3.5 h-3.5 text-[#e5a00d]" />
              <span>Battle Royale</span>
            </div>
            <div className="font-display font-bold text-lg text-white leading-tight whitespace-nowrap">
              {save.matchConfig.brTeamSize.toUpperCase()} · {save.matchConfig.brPerspective.toUpperCase()}
            </div>
          </button>

          <button
            onClick={() => onQuickPlay('tdm', true)}
            className="px-4 py-3 bg-[#13171d]/92 hover:bg-[#1c232d] border border-white/12 hover:border-[#e5a00d]/60 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5 text-xs text-[#e5a00d]">
              <Trophy className="w-3.5 h-3.5" />
              <span>Ranked</span>
            </div>
            <div className="font-display font-bold text-lg text-white leading-tight whitespace-nowrap">
              {getRankLabel(save.profile.rankPoints)}
            </div>
          </button>

          <button
            onClick={() => onQuickPlay('training', false)}
            className="px-4 py-3 bg-[#13171d]/92 hover:bg-[#1c232d] border border-white/12 hover:border-white/30 text-left transition-colors cursor-pointer"
          >
            <div className="text-xs text-[#98a2b3]">Practice</div>
            <div className="font-display font-bold text-lg text-white leading-tight whitespace-nowrap">
              Training
            </div>
          </button>

          <button
            onClick={() => onQuickPlay()}
            className="chamfer-btn px-10 py-3 bg-[#d92638] hover:bg-[#ef3346] active:scale-[0.98] text-white font-display font-extrabold text-3xl tracking-wider transition-all cursor-pointer whitespace-nowrap min-w-[144px]"
          >
            PLAY
          </button>
        </div>
      </footer>
    </div>
  );
};
