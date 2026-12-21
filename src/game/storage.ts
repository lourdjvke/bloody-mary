import { DEFAULT_GUNSMITH, DEFAULT_OPERATOR_CUSTOMIZATION, INITIAL_MISSIONS, OPERATORS, WEAPONS, WEAPON_SKINS } from './data';
import { GameSettings, HudSettings, SaveData } from './types';

const STORAGE_KEY = 'bloody_mary_save_v1';

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  leftHanded: false,
  opacity: 0.88,
  buttonScale: 1.0,
  positions: {
    joystick: { x: 14, y: 74, scale: 1 },
    fire: { x: 86, y: 69, scale: 1.1 },
    ads: { x: 75, y: 62, scale: 0.95 },
    jump: { x: 92, y: 51, scale: 0.9 },
    crouch: { x: 82, y: 84, scale: 0.9 },
    prone: { x: 71, y: 86, scale: 0.82 },
    reload: { x: 73, y: 47, scale: 0.9 },
    grenade: { x: 64, y: 76, scale: 0.92 },
    melee: { x: 63, y: 61, scale: 0.88 },
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  shadows: true,
  viewDistance: 1.0,
  targetFps: 60,
  motionBlur: false,
  antiAliasing: true,
  sensitivity: 1.0,
  adsSensitivity: 0.65,
  gyroEnabled: false,
  masterVolume: 0.8,
  sfxVolume: 0.9,
  musicVolume: 0.35,
  muted: false,
  autoReload: true,
  showFps: false,
  defaultPerspective: 'fpp',
  hud: DEFAULT_HUD_SETTINGS,
};

export function createDefaultSave(): SaveData {
  const gunsmith: SaveData['gunsmith'] = {};
  for (const w of WEAPONS) {
    gunsmith[w.id] = {
      ...DEFAULT_GUNSMITH,
      optic: w.category === 'SNIPER' ? 'optic_sniper' : w.category === 'MARKSMAN' ? 'optic_acog' : w.slot === 'secondary' || w.slot === 'melee' ? 'optic_none' : 'optic_reddot',
      skin: 'crimson_ops',
    };
  }
  return {
    profile: {
      name: 'VANGUARD-01',
      level: 1,
      xp: 0,
      credits: 2400,
      rankPoints: 120,
      totalKills: 0,
      totalDeaths: 0,
      totalAssists: 0,
      totalHeadshots: 0,
      totalWins: 0,
      totalMatches: 0,
      totalGrenadeKills: 0,
      totalCaptures: 0,
      dailyStreak: 0,
      lastDailyClaimDate: '',
      favoriteWeaponId: 'bm47_ravager',
    },
    selectedOperatorId: OPERATORS[0].id,
    operatorCustomization: { ...DEFAULT_OPERATOR_CUSTOMIZATION },
    unlockedOperators: OPERATORS.filter((o) => o.unlockCost === 0).map((o) => o.id),
    unlockedWeapons: WEAPONS.filter((w) => w.unlockCost === 0).map((w) => w.id),
    unlockedSkins: WEAPON_SKINS.filter((s) => s.unlockCost === 0).map((s) => s.id),
    loadout: {
      primaryId: 'bm47_ravager',
      secondaryId: 'm9b_sidearm',
      meleeId: 'karambit',
      lethalId: 'frag',
      tacticalId: 'flash',
      abilityId: 'adrenaline',
      perk1: 'lightweight',
      perk2: 'quick_hands',
      perk3: 'tactician',
    },
    gunsmith,
    settings: structuredClone(DEFAULT_SETTINGS),
    missions: INITIAL_MISSIONS.map((m) => ({ ...m })),
    matchHistory: [],
    notifications: [
      { id: 'n1', title: 'Welcome to BLOODY MARY', body: 'Your Vanguard loadout and Gunsmith workbench are ready for deployment.', time: 'Just now', read: false },
      { id: 'n2', title: 'Daily Reward Ready', body: 'Claim Day 1 supply drop credits inside Daily Rewards.', time: 'Today', read: false },
    ],
    matchConfig: {
      mode: 'tdm',
      map: 'ironworks',
      isRanked: false,
      scoreLimit: 30,
      botDifficulty: 'veteran',
      brTeamSize: 'solo',
      brPerspective: 'tpp',
      brClass: 'vanguard',
    },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = createDefaultSave();
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      loadout: { ...base.loadout, ...(parsed.loadout || {}) },
      gunsmith: { ...base.gunsmith, ...(parsed.gunsmith || {}) },
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
        hud: {
          ...base.settings.hud,
          ...(parsed.settings?.hud || {}),
          positions: {
            ...base.settings.hud.positions,
            ...(parsed.settings?.hud?.positions || {}),
          },
        },
      },
      matchConfig: { ...base.matchConfig, ...(parsed.matchConfig || {}) },
      operatorCustomization: {
        ...DEFAULT_OPERATOR_CUSTOMIZATION,
        ...(parsed.operatorCustomization || {}),
      },
      missions: Array.isArray(parsed.missions) && parsed.missions.length > 0 ? parsed.missions : base.missions,
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : base.notifications,
      unlockedOperators: Array.isArray(parsed.unlockedOperators) ? parsed.unlockedOperators : base.unlockedOperators,
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons) ? Array.from(new Set([...parsed.unlockedWeapons, ...base.unlockedWeapons])) : base.unlockedWeapons,
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? parsed.unlockedSkins : base.unlockedSkins,
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    const raw = JSON.stringify(data);
    window.localStorage.setItem(STORAGE_KEY, raw);
    void import('./mach').then(({ nativeStorageSet }) => nativeStorageSet(STORAGE_KEY, raw));
  } catch {
    // ignore quota errors
  }
}

export async function hydrateFromNativeStorage(): Promise<SaveData | null> {
  try {
    const { nativeStorageGet, isMachApk } = await import('./mach');
    if (!isMachApk()) return null;
    const raw = await nativeStorageGet(STORAGE_KEY);
    if (!raw) return null;
    window.localStorage.setItem(STORAGE_KEY, raw);
    return loadSaveData();
  } catch {
    return null;
  }
}

export function xpForLevel(level: number): number {
  return 500 + (level - 1) * 250;
}
