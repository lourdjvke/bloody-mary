import React from 'react';
import {
  Bell,
  Calendar,
  Package,
  Settings,
  Shield,
  Target,
  User,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
} from 'lucide-react';
import { getRankLabel } from '../game/data';
import { machLan } from '../game/mach';
import { DrawerId, SaveData, ScreenId } from '../game/types';

interface LobbyScreenProps {
  save: SaveData;
  onNavigate: (screen: ScreenId) => void;
  onOpenDrawer: (drawer: DrawerId) => void;
  onOpenWifi: () => void;
  onQuickPlay: (mode?: SaveData['matchConfig']['mode'], ranked?: boolean) => void;
  onToggleMute: () => void;
  onChangeAnim: (anim: 'idle' | 'aim' | 'reload' | 'inspect') => void;
  currentAnim: 'idle' | 'aim' | 'reload' | 'inspect';
}

const MODE_RANKED_IMG = '/src/assets/images/mode_ranked_1797829576766.jpg';
const MODE_MP_IMG = '/src/assets/images/mode_mp_1797829591152.jpg';
const MODE_BR_IMG = '/src/assets/images/mode_br_1797829577742.jpg';

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  save,
  onNavigate,
  onOpenDrawer,
  onOpenWifi,
  onQuickPlay,
  onToggleMute,
}) => {
  const unreadCount = save.notifications.filter((n) => !n.read).length;
  const unclaimedMissions = save.missions.filter((m) => !m.claimed && m.progress >= m.target).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyAvailable = save.profile.lastDailyClaimDate !== todayStr;
  const lanActive = Boolean(machLan.connectedPeer);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between px-3 py-2.5 sm:px-5 sm:py-3.5 safe-pad">
      {/* Top Minimal Bar (mirrors COD Mobile layout) */}
      <header className="pointer-events-auto flex items-center justify-between gap-2">
        {/* Player Badge */}
        <button
          onClick={() => onOpenDrawer('profile')}
          className="flex items-center gap-2 bg-[#0c1016]/78 hover:bg-[#161d27]/90 border border-white/15 pl-1 pr-3 py-1 cursor-pointer transition-colors"
        >
          <div className="w-8 h-8 bg-[#d92638] flex items-center justify-center font-display font-extrabold text-base text-white">
            {save.profile.level}
          </div>
          <div className="text-left leading-none">
            <div className="text-xs font-bold text-white tracking-wide whitespace-nowrap">
              {save.profile.name}
            </div>
            <div className="text-[10px] font-mono-num text-[#e5a00d] mt-0.5">
              {getRankLabel(save.profile.rankPoints).toUpperCase()}
            </div>
          </div>
        </button>

        {/* Credits + Utility Icons */}
        <div className="flex items-center gap-1.5">
          <div className="h-8 px-2.5 bg-[#0c1016]/78 border border-white/15 flex items-center gap-1.5 font-mono-num text-xs font-bold text-[#e5a00d]">
            <span className="text-[9px] bg-[#e5a00d] text-[#0b0d10] px-1 font-sans font-black">C</span>
            {save.profile.credits.toLocaleString()}
          </div>

          <button
            onClick={onOpenWifi}
            title="Wi-Fi Squad"
            className={`h-8 px-2.5 border flex items-center gap-1.5 text-[10px] font-bold tracking-wider cursor-pointer ${
              lanActive
                ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-300'
                : 'bg-[#0c1016]/78 hover:bg-[#1a2230] border-white/15 text-[#e2e8f0]'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lanActive ? 'PAIRED' : 'WIFI'}</span>
          </button>

          <button
            onClick={() => onOpenDrawer('friends')}
            className="h-8 w-8 bg-[#0c1016]/78 hover:bg-[#1a2230] border border-white/15 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onOpenDrawer('notifications')}
            className="relative h-8 w-8 bg-[#0c1016]/78 hover:bg-[#1a2230] border border-white/15 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-[#d92638] rounded-full" />}
          </button>
          <button
            onClick={onToggleMute}
            className="h-8 w-8 bg-[#0c1016]/78 hover:bg-[#1a2230] border border-white/15 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            {save.settings.muted ? <VolumeX className="w-3.5 h-3.5 text-[#d92638]" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onOpenDrawer('settings')}
            className="h-8 w-8 bg-[#0c1016]/78 hover:bg-[#1a2230] border border-white/15 text-[#e2e8f0] flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Center Stage: Left compact icon tiles | Open Center 3D Hero | Right Image-Backed Mode Cards */}
      <div className="flex-1 flex items-center justify-between gap-2 my-2 min-h-0">
        {/* Left Compact Quick Tiles */}
        <div className="pointer-events-auto flex flex-col gap-2 w-24 sm:w-28">
          <button
            onClick={() => onOpenDrawer('daily')}
            className="relative flex items-center gap-2 px-2.5 py-2 bg-[#0c1016]/78 hover:bg-[#1b222e] border border-white/15 text-left cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#e5a00d] shrink-0" />
            <span className="text-[11px] font-display font-bold tracking-wider text-white">DAILY</span>
            {dailyAvailable && <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-[#e5a00d] rounded-full" />}
          </button>
          <button
            onClick={() => onOpenDrawer('missions')}
            className="relative flex items-center gap-2 px-2.5 py-2 bg-[#0c1016]/78 hover:bg-[#1b222e] border border-white/15 text-left cursor-pointer"
          >
            <Target className="w-4 h-4 text-[#d92638] shrink-0" />
            <span className="text-[11px] font-display font-bold tracking-wider text-white">TASKS</span>
            {unclaimedMissions > 0 && (
              <span className="ml-auto px-1 bg-[#d92638] text-[9px] font-mono-num text-white">{unclaimedMissions}</span>
            )}
          </button>
          <button
            onClick={() => onOpenDrawer('inventory')}
            className="flex items-center gap-2 px-2.5 py-2 bg-[#0c1016]/78 hover:bg-[#1b222e] border border-white/15 text-left cursor-pointer"
          >
            <Package className="w-4 h-4 text-[#cbd5e1] shrink-0" />
            <span className="text-[11px] font-display font-bold tracking-wider text-white">ARMORY</span>
          </button>
          <button
            onClick={() => onQuickPlay('training', false)}
            className="flex items-center gap-2 px-2.5 py-2 bg-[#0c1016]/78 hover:bg-[#1b222e] border border-white/15 text-left cursor-pointer"
          >
            <Target className="w-4 h-4 text-[#38bdf8] shrink-0" />
            <span className="text-[11px] font-display font-bold tracking-wider text-white">RANGE</span>
          </button>
        </div>

        {/* Right Image-Backed Mode Cards (COD Mobile style) */}
        <div className="pointer-events-auto flex flex-col gap-2 w-40 sm:w-52">
          <button
            onClick={() => onQuickPlay('tdm', true)}
            className="group relative h-12 sm:h-14 overflow-hidden border border-white/25 hover:border-[#e5a00d] cursor-pointer text-left"
          >
            <img src={MODE_RANKED_IMG} alt="Ranked" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d10]/85 via-[#0b0d10]/35 to-transparent" />
            <div className="relative h-full px-3 flex items-center justify-between">
              <span className="font-display font-extrabold text-base sm:text-lg tracking-wider text-white drop-shadow">RANKED</span>
              <span className="text-[9px] font-mono-num font-bold bg-[#e5a00d] text-[#0b0d10] px-1.5 py-0.5">4V4</span>
            </div>
          </button>

          <button
            onClick={() => onNavigate('multiplayer')}
            className="group relative h-12 sm:h-14 overflow-hidden border border-white/25 hover:border-[#d92638] cursor-pointer text-left"
          >
            <img src={MODE_MP_IMG} alt="Multiplayer" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d10]/85 via-[#0b0d10]/35 to-transparent" />
            <div className="relative h-full px-3 flex items-center justify-between">
              <span className="font-display font-extrabold text-base sm:text-lg tracking-wider text-white drop-shadow">MULTIPLAYER</span>
            </div>
          </button>

          <button
            onClick={() => onNavigate('battleroyale')}
            className="group relative h-12 sm:h-14 overflow-hidden border border-white/25 hover:border-[#e5a00d] cursor-pointer text-left"
          >
            <img src={MODE_BR_IMG} alt="Battle Royale" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d10]/85 via-[#0b0d10]/35 to-transparent" />
            <div className="relative h-full px-3 flex items-center justify-between">
              <span className="font-display font-extrabold text-base sm:text-lg tracking-wider text-white drop-shadow">BATTLE ROYALE</span>
            </div>
          </button>
        </div>
      </div>

      {/* Bottom COD Mobile Nav Bar + Dominant PLAY */}
      <footer className="pointer-events-auto flex items-end justify-between gap-2">
        <nav className="flex items-stretch gap-1.5">
          {[
            { id: 'loadout' as ScreenId, label: 'LOADOUT', icon: Shield },
            { id: 'operators' as ScreenId, label: 'OPERATORS', icon: User },
            { id: 'gunsmith' as ScreenId, label: 'GUNSMITH', icon: Wrench },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 bg-[#0c1016]/85 hover:bg-[#1c2430] border border-white/15 hover:border-[#d92638] cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#e5a00d]" />
                <span className="font-display font-bold text-xs sm:text-sm tracking-wider text-white">
                  {item.label}
                </span>
              </button>
            );
          })}
          <button
            onClick={onOpenWifi}
            className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 border cursor-pointer ${
              lanActive
                ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
                : 'bg-[#0c1016]/85 hover:bg-[#1c2430] border-white/15 text-white'
            }`}
          >
            <Wifi className={`w-4 h-4 ${lanActive ? 'text-emerald-300' : 'text-[#38bdf8]'}`} />
            <span className="font-display font-bold text-xs sm:text-sm tracking-wider">SQUAD</span>
          </button>
        </nav>

        <button
          onClick={() => onQuickPlay()}
          className="chamfer-btn px-8 sm:px-12 py-2.5 sm:py-3 bg-[#e5a00d] hover:bg-[#f5b422] active:scale-[0.97] text-[#0b0d10] font-display font-black text-2xl sm:text-3xl tracking-widest shadow-lg cursor-pointer whitespace-nowrap"
        >
          PLAY
        </button>
      </footer>
    </div>
  );
};
