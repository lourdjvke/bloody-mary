import React, { useEffect, useState } from 'react';
import { Radio, RefreshCw, Shield, Smartphone, Swords, Unplug, Users, Wifi, X } from 'lucide-react';
import { isMachApk, machLan, WifiPeer } from '../game/mach';
import { GameModeId, MapId } from '../game/types';

interface WifiSquadModalProps {
  open: boolean;
  playerName: string;
  mode: GameModeId;
  map: MapId;
  onClose: () => void;
  onPaired?: (peer: WifiPeer, teamMode: 'coop' | 'versus') => void;
}

export const WifiSquadModal: React.FC<WifiSquadModalProps> = ({
  open,
  playerName,
  mode,
  map,
  onClose,
  onPaired,
}) => {
  const [peers, setPeers] = useState<WifiPeer[]>(machLan.peers);
  const [status, setStatus] = useState<string>(machLan.wifiStatusText);
  const [hint, setHint] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [connected, setConnected] = useState<WifiPeer | null>(machLan.connectedPeer);
  const [teamMode, setTeamMode] = useState<'coop' | 'versus'>(machLan.teamMode);
  const inApk = isMachApk();

  useEffect(() => {
    if (!open) return;
    setPeers([...machLan.peers]);
    setConnected(machLan.connectedPeer);
    const unsub = machLan.onPeersChange((list) => setPeers(list));
    return () => unsub();
  }, [open]);

  if (!open) return null;

  const handleScan = async () => {
    setScanning(true);
    setHint('');
    const res = await machLan.startDiscovery(playerName, mode, map);
    setStatus(machLan.wifiStatusText);
    if (!res.ok && res.reason) setHint(res.reason);
    setTimeout(() => setScanning(false), 700);
  };

  const handlePair = async (peer: WifiPeer, selectedMode: 'coop' | 'versus') => {
    setTeamMode(selectedMode);
    await machLan.connectToPeer(peer, selectedMode, 'host');
    setConnected(peer);
    setStatus(machLan.wifiStatusText);
    onPaired?.(peer, selectedMode);
  };

  const handleDisconnect = async () => {
    await machLan.disconnect();
    setConnected(null);
    setStatus('Offline');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-[#0f1318] border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#151a22] border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-4 h-4 text-[#e5a00d]" />
            <span className="font-display font-bold text-xl tracking-wider text-white">
              WIFI SQUAD
            </span>
            <span className="text-[10px] font-mono-num uppercase px-1.5 py-0.5 bg-white/8 text-[#cbd5e1]">
              {status}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Team Mode Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setTeamMode('coop')}
              className={`py-2.5 px-3 border flex items-center justify-center gap-2 text-xs font-bold tracking-wider cursor-pointer ${
                teamMode === 'coop'
                  ? 'bg-[#0e2a3b] border-[#38bdf8] text-[#e0f2fe]'
                  : 'bg-[#151a22] border-white/10 text-[#94a3b8]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              CO-OP
            </button>
            <button
              onClick={() => setTeamMode('versus')}
              className={`py-2.5 px-3 border flex items-center justify-center gap-2 text-xs font-bold tracking-wider cursor-pointer ${
                teamMode === 'versus'
                  ? 'bg-[#331318] border-[#d92638] text-white'
                  : 'bg-[#151a22] border-white/10 text-[#94a3b8]'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              1V1
            </button>
          </div>

          {/* Connected peer banner */}
          {connected ? (
            <div className="flex items-center justify-between bg-[#10241b] border border-emerald-500/40 px-3 py-2.5">
              <div>
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  {connected.name}
                </div>
                <div className="text-[10px] font-mono-num text-emerald-200/80">
                  {connected.ip} · {teamMode === 'coop' ? 'CO-OP' : '1V1'} · {machLan.remoteLatencyMs}ms
                </div>
              </div>
              <button
                onClick={handleDisconnect}
                className="px-2.5 py-1.5 bg-red-900/60 hover:bg-red-800 border border-red-400/30 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
              >
                <Unplug className="w-3 h-3" />
                DROP
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={handleScan}
                className="flex-1 py-2.5 bg-[#e5a00d] hover:bg-[#f2b124] text-[#0b0d10] font-display font-bold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
                {scanning ? 'SCANNING' : 'SCAN LAN'}
              </button>
              {inApk && (
                <>
                  <button
                    onClick={() => machLan.openWifiSettings()}
                    className="px-3 py-2.5 bg-[#19202a] border border-white/10 text-[10px] font-bold text-[#e2e8f0] cursor-pointer"
                  >
                    WIFI
                  </button>
                  <button
                    onClick={() => machLan.openHotspotSettings()}
                    className="px-3 py-2.5 bg-[#19202a] border border-white/10 text-[10px] font-bold text-[#e2e8f0] cursor-pointer"
                  >
                    HOTSPOT
                  </button>
                </>
              )}
            </div>
          )}

          {/* Honest runtime note */}
          {!inApk && (
            <div className="flex items-start gap-2.5 bg-[#181c24] border border-white/10 px-3 py-2.5 text-[11px] text-[#cbd5e1]">
              <Smartphone className="w-4 h-4 text-[#e5a00d] shrink-0 mt-0.5" />
              <span>Same-Wi-Fi &amp; hotspot sync requires the Android APK.</span>
            </div>
          )}
          {hint && inApk && (
            <div className="text-[11px] text-amber-300 bg-amber-950/35 border border-amber-500/30 px-3 py-2">
              {hint}
            </div>
          )}

          {/* Discovered peers list */}
          <div className="max-h-40 overflow-y-auto space-y-1.5">
            {peers.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-[#64748b] flex flex-col items-center gap-1.5">
                <Users className="w-5 h-5 opacity-40" />
                <span>NO DEVICES</span>
              </div>
            ) : (
              peers.map((p) => (
                <div
                  key={p.ip}
                  className="flex items-center justify-between bg-[#151a22] border border-white/10 px-3 py-2"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{p.name}</div>
                    <div className="text-[10px] font-mono-num text-[#94a3b8]">{p.ip}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handlePair(p, 'coop')}
                      className="px-2.5 py-1 bg-[#0e2a3b] hover:bg-[#143d57] border border-[#38bdf8]/40 text-[10px] font-bold text-[#e0f2fe] cursor-pointer"
                    >
                      CO-OP
                    </button>
                    <button
                      onClick={() => handlePair(p, 'versus')}
                      className="px-2.5 py-1 bg-[#d92638] hover:bg-[#ef3346] text-[10px] font-bold text-white cursor-pointer"
                    >
                      1V1
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
