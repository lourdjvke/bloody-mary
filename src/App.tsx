import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GunsmithScreen } from './components/GunsmithScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { LoadoutScreen } from './components/LoadoutScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { MatchResultsScreen } from './components/MatchResultsScreen';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { OperatorSelectScreen, PreviewPose } from './components/OperatorSelectScreen';
import { UtilityDrawers } from './components/UtilityDrawers';
import { WifiSquadModal } from './components/WifiSquadModal';
import { tacticalAudio } from './game/audio';
import { DAILY_REWARDS, DEFAULT_GUNSMITH } from './game/data';
import { CombatEngine } from './game/engine/CombatEngine';
import { ShowcaseViewport } from './game/engine/ShowcaseViewport';
import { enterImmersiveLandscape } from './game/mach';
import { hydrateFromNativeStorage, loadSaveData, persistSaveData, xpForLevel } from './game/storage';
import {
  DrawerId,
  GameSettings,
  GunsmithConfig,
  HudSnapshot,
  LoadoutData,
  MatchConfig,
  MatchResultPayload,
  OperatorCustomization,
  OperatorDef,
  SaveData,
  ScreenId,
  WeaponDef,
  WeaponSkinDef,
} from './game/types';

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenId>('loading');
  const [drawer, setDrawer] = useState<DrawerId>(null);
  const [wifiOpen, setWifiOpen] = useState(false);
  const [gunsmithWeaponId, setGunsmithWeaponId] = useState<string>(save.loadout.primaryId);
  const [lobbyAnim, setLobbyAnim] = useState<PreviewPose>('idle');
  const [matchResult, setMatchResult] = useState<MatchResultPayload | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeMatchConfig, setActiveMatchConfig] = useState<MatchConfig | null>(null);

  const combatMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  // Enter fullscreen immersive landscape & hydrate persistent native storage on Mach APK boot
  useEffect(() => {
    enterImmersiveLandscape();
    void hydrateFromNativeStorage().then((hydrated) => {
      if (hydrated) setSave(hydrated);
    });
  }, []);

  // Persist save changes
  useEffect(() => {
    persistSaveData(save);
  }, [save]);

  // Sync audio volumes
  useEffect(() => {
    tacticalAudio.setVolumes(
      save.settings.masterVolume,
      save.settings.sfxVolume,
      save.settings.musicVolume,
      save.settings.muted
    );
  }, [save.settings.masterVolume, save.settings.sfxVolume, save.settings.musicVolume, save.settings.muted]);

  // Manage ambient lobby music
  useEffect(() => {
    if (screen === 'playing' || screen === 'loading') {
      tacticalAudio.stopLobbyMusic();
    } else {
      tacticalAudio.startLobbyMusic();
    }
  }, [screen]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => tacticalAudio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Mount & destroy CombatEngine when playing
  useEffect(() => {
    if (screen !== 'playing' || !activeMatchConfig || !combatMountRef.current) return;

    const currentSave = saveRef.current;
    const engine = new CombatEngine(
      combatMountRef.current,
      {
        operatorId: currentSave.selectedOperatorId,
        operatorCustomization: currentSave.operatorCustomization,
        loadout: currentSave.loadout,
        gunsmith: currentSave.gunsmith,
        matchConfig: activeMatchConfig,
        settings: currentSave.settings,
        playerName: currentSave.profile.name,
      },
      (snapshot) => setHud(snapshot),
      (result) => {
        const grenKills = engine.getGrenadeKills();
        const caps = engine.getCaptures();
        setMatchResult(result);
        setSave((prev) => {
          let newXp = prev.profile.xp + result.xpEarned;
          let newLevel = prev.profile.level;
          while (newXp >= xpForLevel(newLevel)) {
            newXp -= xpForLevel(newLevel);
            newLevel += 1;
          }
          const updatedMissions = prev.missions.map((m) => {
            if (m.claimed) return m;
            let inc = 0;
            if (m.metric === 'kills') inc = result.kills;
            else if (m.metric === 'headshots') inc = result.headshots;
            else if (m.metric === 'matches') inc = 1;
            else if (m.metric === 'grenades') inc = grenKills;
            else if (m.metric === 'wins') inc = result.victory ? 1 : 0;
            else if (m.metric === 'captures') inc = caps;
            return { ...m, progress: Math.min(m.target, m.progress + inc) };
          });
          return {
            ...prev,
            profile: {
              ...prev.profile,
              level: newLevel,
              xp: newXp,
              credits: prev.profile.credits + result.creditsEarned,
              rankPoints: Math.max(0, prev.profile.rankPoints + result.rankDelta),
              totalKills: prev.profile.totalKills + result.kills,
              totalDeaths: prev.profile.totalDeaths + result.deaths,
              totalAssists: prev.profile.totalAssists + result.assists,
              totalHeadshots: prev.profile.totalHeadshots + result.headshots,
              totalWins: prev.profile.totalWins + (result.victory ? 1 : 0),
              totalMatches: prev.profile.totalMatches + 1,
              totalGrenadeKills: prev.profile.totalGrenadeKills + grenKills,
              totalCaptures: prev.profile.totalCaptures + caps,
            },
            missions: updatedMissions,
            matchHistory: [
              {
                id: `${Date.now()}`,
                date: new Date().toLocaleDateString(),
                mode: result.mode,
                map: result.map,
                victory: result.victory,
                kills: result.kills,
                deaths: result.deaths,
                assists: result.assists,
                score: result.score,
                xpEarned: result.xpEarned,
              },
              ...prev.matchHistory.slice(0, 19),
            ],
          };
        });
        setScreen('results');
      }
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
      setHud(null);
    };
  }, [screen, activeMatchConfig]);

  const navigate = useCallback((next: ScreenId) => {
    tacticalAudio.playUiClick();
    setDrawer(null);
    setScreen(next);
  }, []);

  const launchMatch = useCallback((override?: Partial<MatchConfig>) => {
    tacticalAudio.unlock();
    tacticalAudio.playUiClick();
    const cfg: MatchConfig = { ...saveRef.current.matchConfig, ...(override || {}) };
    setActiveMatchConfig(cfg);
    setDrawer(null);
    setScreen('playing');
  }, []);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSave((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const updateHudSettings = (patch: Partial<GameSettings['hud']>) => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, hud: { ...prev.settings.hud, ...patch } },
    }));
  };

  const updateLoadout = (patch: Partial<LoadoutData>) => {
    tacticalAudio.playUiClick();
    setSave((prev) => ({ ...prev, loadout: { ...prev.loadout, ...patch } }));
  };

  const updateGunsmith = (weaponId: string, config: GunsmithConfig) => {
    tacticalAudio.playUiClick();
    setSave((prev) => ({
      ...prev,
      gunsmith: { ...prev.gunsmith, [weaponId]: config },
    }));
  };

  const updateOperatorCustomization = (patch: Partial<OperatorCustomization>) => {
    tacticalAudio.playUiClick();
    setSave((prev) => ({
      ...prev,
      operatorCustomization: { ...prev.operatorCustomization, ...patch },
    }));
  };

  const unlockOperator = (op: OperatorDef) => {
    setSave((prev) => {
      if (prev.profile.credits < op.unlockCost || prev.unlockedOperators.includes(op.id)) return prev;
      return {
        ...prev,
        profile: { ...prev.profile, credits: prev.profile.credits - op.unlockCost },
        unlockedOperators: [...prev.unlockedOperators, op.id],
        selectedOperatorId: op.id,
      };
    });
    tacticalAudio.playPickup();
  };

  const unlockWeapon = (w: WeaponDef) => {
    setSave((prev) => {
      if (prev.profile.credits < w.unlockCost || prev.unlockedWeapons.includes(w.id)) return prev;
      return {
        ...prev,
        profile: { ...prev.profile, credits: prev.profile.credits - w.unlockCost },
        unlockedWeapons: [...prev.unlockedWeapons, w.id],
      };
    });
    tacticalAudio.playPickup();
  };

  const unlockSkin = (skin: WeaponSkinDef) => {
    setSave((prev) => {
      if (prev.profile.credits < skin.unlockCost || prev.unlockedSkins.includes(skin.id)) return prev;
      const curCfg = prev.gunsmith[gunsmithWeaponId] || { ...DEFAULT_GUNSMITH };
      return {
        ...prev,
        profile: { ...prev.profile, credits: prev.profile.credits - skin.unlockCost },
        unlockedSkins: [...prev.unlockedSkins, skin.id],
        gunsmith: { ...prev.gunsmith, [gunsmithWeaponId]: { ...curCfg, skin: skin.id } },
      };
    });
    tacticalAudio.playPickup();
  };

  const claimMission = (missionId: string) => {
    setSave((prev) => {
      const m = prev.missions.find((x) => x.id === missionId);
      if (!m || m.claimed || m.progress < m.target) return prev;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          credits: prev.profile.credits + m.rewardCredits,
          xp: prev.profile.xp + m.rewardXp,
        },
        missions: prev.missions.map((x) => (x.id === missionId ? { ...x, claimed: true } : x)),
      };
    });
    tacticalAudio.playPickup();
  };

  const claimDaily = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setSave((prev) => {
      if (prev.profile.lastDailyClaimDate === todayStr) return prev;
      const dayIdx = prev.profile.dailyStreak % 7;
      const reward = DAILY_REWARDS[dayIdx];
      const nextSkins = reward.skinId && !prev.unlockedSkins.includes(reward.skinId)
        ? [...prev.unlockedSkins, reward.skinId]
        : prev.unlockedSkins;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          credits: prev.profile.credits + reward.credits,
          xp: prev.profile.xp + reward.xp,
          dailyStreak: prev.profile.dailyStreak + 1,
          lastDailyClaimDate: todayStr,
        },
        unlockedSkins: nextSkins,
      };
    });
    tacticalAudio.playVictory();
  };

  const showShowcase = screen === 'lobby' || screen === 'operators' || screen === 'gunsmith';
  const showcaseMode = screen === 'gunsmith' ? 'weapon' : 'operator';
  const showcaseWeaponId = screen === 'gunsmith' ? gunsmithWeaponId : save.loadout.primaryId;
  const isLobbyBackdrop = screen === 'lobby';

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0d10]">
      {/* COD-style rooftop skyline backdrop behind transparent 3D hero operator in Lobby */}
      {isLobbyBackdrop && (
        <div className="absolute inset-0 z-0">
          <img
            src="/src/assets/images/lobby_skyline_1797829589797.jpg"
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d10]/65 via-transparent to-[#0b0d10]/45" />
        </div>
      )}

      {/* Persistent 3D Showcase Canvas for Lobby, Operators, Gunsmith */}
      {showShowcase && (
        <div className="absolute inset-0 z-0">
          <ShowcaseViewport
            mode={showcaseMode}
            operatorId={save.selectedOperatorId}
            operatorCustomization={save.operatorCustomization}
            weaponId={showcaseWeaponId}
            gunsmith={save.gunsmith[showcaseWeaponId] || DEFAULT_GUNSMITH}
            animState={lobbyAnim}
            transparent={isLobbyBackdrop}
          />
        </div>
      )}

      {/* Active 3D Combat Canvas */}
      {screen === 'playing' && (
        <div ref={combatMountRef} className="absolute inset-0 z-0" />
      )}

      {/* Screens */}
      {screen === 'loading' && (
        <LoadingScreen onComplete={() => navigate('lobby')} />
      )}

      {screen === 'lobby' && (
        <LobbyScreen
          save={save}
          onNavigate={navigate}
          onOpenDrawer={(d) => {
            tacticalAudio.playUiClick();
            setDrawer(d);
          }}
          onOpenWifi={() => {
            tacticalAudio.playUiClick();
            setWifiOpen(true);
          }}
          onQuickPlay={(mode, ranked) =>
            launchMatch(mode ? { mode, isRanked: Boolean(ranked) } : undefined)
          }
          onToggleMute={() => updateSettings({ muted: !save.settings.muted })}
          onChangeAnim={(a) => {
            tacticalAudio.playUiClick();
            setLobbyAnim(a);
          }}
          currentAnim={lobbyAnim === 'crouch' || lobbyAnim === 'jump' ? 'idle' : lobbyAnim}
        />
      )}

      {(screen === 'multiplayer' || screen === 'battleroyale') && (
        <ModeSelectScreen
          variant={screen}
          matchConfig={save.matchConfig}
          onUpdateConfig={(patch) =>
            setSave((prev) => ({ ...prev, matchConfig: { ...prev.matchConfig, ...patch } }))
          }
          onBack={() => navigate('lobby')}
          onDeploy={launchMatch}
        />
      )}

      {screen === 'operators' && (
        <OperatorSelectScreen
          selectedOperatorId={save.selectedOperatorId}
          unlockedOperators={save.unlockedOperators}
          credits={save.profile.credits}
          customization={save.operatorCustomization}
          onUpdateCustomization={updateOperatorCustomization}
          onSelect={(id) => {
            tacticalAudio.playUiClick();
            setSave((prev) => ({ ...prev, selectedOperatorId: id }));
          }}
          onUnlock={unlockOperator}
          onBack={() => navigate('lobby')}
          onAnimChange={setLobbyAnim}
          currentAnim={lobbyAnim}
        />
      )}

      {screen === 'loadout' && (
        <LoadoutScreen
          loadout={save.loadout}
          gunsmithMap={save.gunsmith}
          unlockedWeapons={save.unlockedWeapons}
          credits={save.profile.credits}
          onUpdateLoadout={updateLoadout}
          onUnlockWeapon={unlockWeapon}
          onOpenGunsmith={(wId) => {
            setGunsmithWeaponId(wId);
            navigate('gunsmith');
          }}
          onBack={() => navigate('lobby')}
        />
      )}

      {screen === 'gunsmith' && (
        <GunsmithScreen
          weaponId={gunsmithWeaponId}
          gunsmithMap={save.gunsmith}
          unlockedWeapons={save.unlockedWeapons}
          unlockedSkins={save.unlockedSkins}
          credits={save.profile.credits}
          onSelectWeapon={setGunsmithWeaponId}
          onUpdateGunsmith={updateGunsmith}
          onUnlockSkin={unlockSkin}
          onEquipAsPrimary={(wId) => updateLoadout({ primaryId: wId })}
          onBack={() => navigate('lobby')}
        />
      )}

      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          engine={engineRef.current}
          settings={save.settings}
          onToggleMute={() => updateSettings({ muted: !save.settings.muted })}
          onOpenSettings={() => setDrawer('settings')}
          onExitMatch={() => navigate('lobby')}
        />
      )}

      {screen === 'results' && matchResult && (
        <MatchResultsScreen
          result={matchResult}
          newRankPoints={save.profile.rankPoints}
          onPlayAgain={() => launchMatch(activeMatchConfig || undefined)}
          onReturnLobby={() => navigate('lobby')}
        />
      )}

      {/* Utility Drawers & HUD Editor */}
      <UtilityDrawers
        drawer={drawer}
        save={save}
        onClose={() => setDrawer(null)}
        onUpdateSettings={updateSettings}
        onUpdateHud={updateHudSettings}
        onClaimMission={claimMission}
        onClaimDaily={claimDaily}
        onUpdateName={(name) => setSave((prev) => ({ ...prev, profile: { ...prev.profile, name } }))}
        onMarkNotificationsRead={() =>
          setSave((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
          }))
        }
        onOpenHudEditor={() => setDrawer('hud_editor')}
      />

      {/* Mach Wi-Fi LAN Squad Sync Modal */}
      <WifiSquadModal
        open={wifiOpen}
        playerName={save.profile.name}
        mode={save.matchConfig.mode}
        map={save.matchConfig.map}
        onClose={() => setWifiOpen(false)}
      />
    </main>
  );
}
