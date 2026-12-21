import { MapId, GameModeId } from './types';

export interface WifiPeer {
  id: string;
  ip: string;
  port: number;
  name: string;
  mode?: GameModeId;
  map?: MapId;
  teamMode?: 'coop' | 'versus';
  lastSeen: number;
}

export interface LanPlayerState {
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  stance: 'stand' | 'crouch' | 'prone';
  hp: number;
  weaponId: string;
  firing: boolean;
  inVehicle: boolean;
  vehicleType?: string | null;
  teamMode: 'coop' | 'versus';
}

export interface LanPacket {
  type: string;
  fromIp?: string;
  payload: Record<string, unknown>;
}

type MachWindow = {
  isMachApk?: () => boolean;
  isWeb?: () => boolean;
  env?: { isMachApk?: () => boolean };
  display?: {
    enterFullscreen?: (opts?: { drawUnderStatusBar?: boolean; orientation?: string }) => void;
    setDrawUnderStatusBar?: (enabled: boolean) => void;
    setOrientation?: (orientation: string) => void;
  };
  system?: {
    dismissSplash?: () => void;
  };
  haptics?: {
    impact?: (style?: 'light' | 'medium' | 'heavy') => void;
    notify?: (kind?: 'success' | 'warning' | 'error') => void;
    vibrate?: (ms?: number) => void;
  };
  storage?: {
    set?: (key: string, value: unknown) => Promise<void> | void;
    get?: (key: string) => Promise<unknown> | unknown;
  };
  microphone?: {
    requestPermission?: () => Promise<{ granted?: boolean }>;
    checkPermission?: () => Promise<{ granted?: boolean }>;
  };
  wifi?: {
    requestPermission?: () => Promise<{ granted?: boolean }>;
    getStatus?: () => Promise<{ wifiEnabled?: boolean; connected?: boolean; permissionsGranted?: boolean }>;
    startDiscovery?: (opts: { port: number; name: string; meta?: Record<string, unknown> }) => Promise<void> | void;
    stopDiscovery?: () => Promise<void> | void;
    getPeers?: () => Promise<Array<Record<string, unknown>>> | Array<Record<string, unknown>>;
    startServer?: (port: number) => Promise<void> | void;
    stopServer?: () => Promise<void> | void;
    onPeer?: (fn: (peer: Record<string, unknown>) => void) => void;
    sendBroadcast?: (port: number, payload: unknown) => void;
    sendToPeer?: (ip: string, port: number, payload: unknown) => void;
    openWifiSettings?: () => void;
    openHotspotSettings?: () => void;
  };
  sync?: {
    createSession?: (opts: {
      id: string;
      port?: number;
      role?: 'host' | 'peer';
      peerIp?: string;
      channel?: string;
      echoGuardMs?: number;
    }) => Promise<unknown> | unknown;
    endSession?: () => Promise<void> | void;
    sendState?: (statePatch: Record<string, unknown>, opts?: { channel?: string; targetIp?: string; force?: boolean }) => void;
    onState?: (fn: (ev: { fromIp?: string; seq?: number; transitMs?: number; state?: Record<string, unknown> }) => void) => void;
    sendPacket?: (type: string, payload: Record<string, unknown>, targetIp?: string) => void;
    onPacket?: (fn: (ev: { type?: string; fromIp?: string; payload?: Record<string, unknown> }) => void) => void;
  };
};

const LAN_PORT = 47921;
const LAN_CHANNEL = 'bloody-mary-v1';

function getMach(): MachWindow | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Mach?: MachWindow };
  return w.Mach || null;
}

export function isMachApk(): boolean {
  const m = getMach();
  if (!m) return false;
  try {
    return Boolean(m.isMachApk?.() || m.env?.isMachApk?.());
  } catch {
    return false;
  }
}

export function enterImmersiveLandscape(): void {
  const m = getMach();
  if (!m || !isMachApk()) return;
  try {
    m.display?.enterFullscreen?.({
      drawUnderStatusBar: true,
      orientation: 'sensorLandscape',
    });
    m.display?.setDrawUnderStatusBar?.(true);
    m.display?.setOrientation?.('sensorLandscape');
  } catch {
    // ignore outside native APK
  }
}

export function dismissNativeSplash(): void {
  const m = getMach();
  if (!m) return;
  try {
    m.system?.dismissSplash?.();
  } catch {
    // ignore
  }
}

export function triggerHaptic(kind: 'light' | 'medium' | 'heavy' | 'kill' | 'hit'): void {
  const m = getMach();
  try {
    if (m?.haptics) {
      if (kind === 'kill') {
        m.haptics.notify?.('success');
      } else if (kind === 'hit') {
        m.haptics.impact?.('light');
      } else {
        m.haptics.impact?.(kind);
      }
      return;
    }
    if (navigator.vibrate) {
      navigator.vibrate(kind === 'heavy' ? 45 : kind === 'kill' ? 35 : kind === 'medium' ? 22 : 12);
    }
  } catch {
    // ignore
  }
}

export async function nativeStorageSet(key: string, value: string): Promise<void> {
  const m = getMach();
  if (!m?.storage?.set || !isMachApk()) return;
  try {
    await m.storage.set(key, value);
  } catch {
    // ignore
  }
}

export async function nativeStorageGet(key: string): Promise<string | null> {
  const m = getMach();
  if (!m?.storage?.get || !isMachApk()) return null;
  try {
    const res = await m.storage.get(key);
    if (typeof res === 'string') return res;
    if (res && typeof res === 'object' && 'value' in res && typeof (res as { value: unknown }).value === 'string') {
      return (res as { value: string }).value;
    }
    return res ? JSON.stringify(res) : null;
  } catch {
    return null;
  }
}

class MachLanSquadManager {
  public peers: WifiPeer[] = [];
  public connectedPeer: WifiPeer | null = null;
  public teamMode: 'coop' | 'versus' = 'versus';
  public role: 'host' | 'peer' | null = null;
  public discovering = false;
  public wifiStatusText = 'Ready';
  public lastRemoteState: LanPlayerState | null = null;
  public remoteLatencyMs = 0;

  private peerListeners = new Set<(peers: WifiPeer[]) => void>();
  private packetListeners = new Set<(pkt: LanPacket) => void>();
  private stateListeners = new Set<(state: LanPlayerState, transitMs: number) => void>();
  private initialized = false;
  private localName = 'VANGUARD-01';
  private localRecorder: MediaRecorder | null = null;
  private voiceChunks: Blob[] = [];
  private lastStateSent = 0;

  public onPeersChange(fn: (peers: WifiPeer[]) => void): () => void {
    this.peerListeners.add(fn);
    return () => this.peerListeners.delete(fn);
  }

  public onPacket(fn: (pkt: LanPacket) => void): () => void {
    this.packetListeners.add(fn);
    return () => this.packetListeners.delete(fn);
  }

  public onRemoteState(fn: (state: LanPlayerState, transitMs: number) => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  private emitPeers(): void {
    const snap = [...this.peers];
    this.peerListeners.forEach((fn) => fn(snap));
  }

  public async startDiscovery(playerName: string, mode: GameModeId, map: MapId): Promise<{ ok: boolean; reason?: string }> {
    this.localName = playerName;
    const m = getMach();
    if (!m?.wifi || !isMachApk()) {
      this.wifiStatusText = 'APK Wi-Fi Only';
      return { ok: false, reason: 'Open the Android APK on the same Wi-Fi or hotspot to pair devices.' };
    }

    try {
      await m.wifi.requestPermission?.();
      const st = await m.wifi.getStatus?.();
      if (st && st.wifiEnabled === false) {
        this.wifiStatusText = 'Wi-Fi Off';
        return { ok: false, reason: 'Turn on Wi-Fi or Mobile Hotspot to discover nearby players.' };
      }

      if (!this.initialized) {
        this.initialized = true;
        m.wifi.onPeer?.((raw) => {
          const ip = String(raw.ip || raw.address || raw.host || '');
          if (!ip) return;
          const peer: WifiPeer = {
            id: String(raw.id || ip),
            ip,
            port: Number(raw.port || LAN_PORT),
            name: String(raw.name || 'OPERATOR'),
            teamMode: (raw.meta as Record<string, unknown> | undefined)?.teamMode === 'coop' ? 'coop' : 'versus',
            mode: (raw.meta as Record<string, unknown> | undefined)?.mode as GameModeId | undefined,
            map: (raw.meta as Record<string, unknown> | undefined)?.map as MapId | undefined,
            lastSeen: Date.now(),
          };
          const idx = this.peers.findIndex((p) => p.ip === peer.ip);
          if (idx >= 0) this.peers[idx] = peer;
          else this.peers.push(peer);
          this.emitPeers();
        });

        m.sync?.onState?.((ev) => {
          if (!ev.state) return;
          const stData = ev.state as unknown as LanPlayerState;
          this.lastRemoteState = stData;
          this.remoteLatencyMs = Math.max(0, Math.round(ev.transitMs || 0));
          this.stateListeners.forEach((fn) => fn(stData, this.remoteLatencyMs));
        });

        m.sync?.onPacket?.((ev) => {
          if (!ev.type) return;
          if (ev.type === 'voice' && ev.payload && typeof ev.payload.audioBase64 === 'string') {
            this.playVoiceBase64(ev.payload.audioBase64, String(ev.payload.mimeType || 'audio/webm'));
          }
          this.packetListeners.forEach((fn) =>
            fn({
              type: ev.type!,
              fromIp: ev.fromIp,
              payload: ev.payload || {},
            })
          );
        });
      }

      await m.wifi.startServer?.(LAN_PORT);
      await m.wifi.startDiscovery?.({
        port: LAN_PORT,
        name: playerName,
        meta: { app: 'bloody-mary', mode, map, teamMode: this.teamMode },
      });
      this.discovering = true;
      this.wifiStatusText = 'Scanning LAN...';
      // Poll once immediately
      const found = await m.wifi.getPeers?.();
      if (Array.isArray(found)) {
        for (const raw of found) {
          const ip = String(raw.ip || raw.address || raw.host || '');
          if (!ip) continue;
          if (!this.peers.some((p) => p.ip === ip)) {
            this.peers.push({
              id: String(raw.id || ip),
              ip,
              port: Number(raw.port || LAN_PORT),
              name: String(raw.name || 'OPERATOR'),
              lastSeen: Date.now(),
            });
          }
        }
        this.emitPeers();
      }
      return { ok: true };
    } catch {
      this.wifiStatusText = 'Wi-Fi Error';
      return { ok: false, reason: 'Could not start Wi-Fi LAN discovery.' };
    }
  }

  public async connectToPeer(peer: WifiPeer, teamMode: 'coop' | 'versus', role: 'host' | 'peer' = 'host'): Promise<boolean> {
    const m = getMach();
    this.teamMode = teamMode;
    this.connectedPeer = peer;
    this.role = role;
    this.wifiStatusText = `Paired: ${peer.name}`;
    if (!m?.sync?.createSession) return false;
    try {
      await m.sync.createSession({
        id: `${LAN_CHANNEL}-${peer.ip}`,
        port: LAN_PORT,
        role,
        peerIp: peer.ip,
        channel: LAN_CHANNEL,
        echoGuardMs: 80,
      });
      m.sync.sendPacket?.(
        'match_invite',
        { from: this.localName, teamMode },
        peer.ip
      );
      return true;
    } catch {
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    const m = getMach();
    this.connectedPeer = null;
    this.role = null;
    this.lastRemoteState = null;
    this.discovering = false;
    this.wifiStatusText = 'Offline';
    try {
      await m?.sync?.endSession?.();
      await m?.wifi?.stopDiscovery?.();
    } catch {
      // ignore
    }
  }

  public openWifiSettings(): void {
    getMach()?.wifi?.openWifiSettings?.();
  }

  public openHotspotSettings(): void {
    getMach()?.wifi?.openHotspotSettings?.();
  }

  public sendPlayerState(state: LanPlayerState): void {
    if (!this.connectedPeer) return;
    const now = performance.now();
    if (now - this.lastStateSent < 55) return; // ~18 Hz smooth LAN sync
    this.lastStateSent = now;
    try {
      getMach()?.sync?.sendState?.(state as unknown as Record<string, unknown>, {
        channel: LAN_CHANNEL,
        targetIp: this.connectedPeer.ip,
      });
    } catch {
      // ignore transient packet drop
    }
  }

  public sendEvent(type: string, payload: Record<string, unknown>): void {
    if (!this.connectedPeer) return;
    try {
      getMach()?.sync?.sendPacket?.(type, payload, this.connectedPeer.ip);
    } catch {
      // ignore
    }
  }

  public async startPushToTalk(): Promise<boolean> {
    if (!this.connectedPeer) return false;
    try {
      const m = getMach();
      if (m?.microphone?.requestPermission) {
        await m.microphone.requestPermission();
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.voiceChunks = [];
      const rec = new MediaRecorder(stream, { audioBitsPerSecond: 16000 });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.voiceChunks.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(this.voiceChunks, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          if (b64 && b64.length < 280000) {
            this.sendEvent('voice', { audioBase64: b64, mimeType: blob.type });
          }
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
      this.localRecorder = rec;
      return true;
    } catch {
      return false;
    }
  }

  public stopPushToTalk(): void {
    try {
      if (this.localRecorder && this.localRecorder.state !== 'inactive') {
        this.localRecorder.stop();
      }
    } catch {
      // ignore
    }
    this.localRecorder = null;
  }

  private playVoiceBase64(b64: string, mimeType: string): void {
    try {
      const audio = new Audio(`data:${mimeType};base64,${b64}`);
      audio.volume = 0.9;
      void audio.play();
    } catch {
      // ignore autoplay block
    }
  }
}

export const machLan = new MachLanSquadManager();
