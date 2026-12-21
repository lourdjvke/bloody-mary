export type ScreenId =
  | 'loading'
  | 'lobby'
  | 'multiplayer'
  | 'battleroyale'
  | 'operators'
  | 'loadout'
  | 'gunsmith'
  | 'playing'
  | 'results';

export type DrawerId =
  | null
  | 'inventory'
  | 'missions'
  | 'daily'
  | 'profile'
  | 'friends'
  | 'notifications'
  | 'settings'
  | 'hud_editor';

export type WeaponCategory =
  | 'AR'
  | 'SMG'
  | 'LMG'
  | 'SNIPER'
  | 'MARKSMAN'
  | 'SHOTGUN'
  | 'PISTOL'
  | 'MELEE';

export type AttachmentSlot = 'optic' | 'barrel' | 'muzzle' | 'grip' | 'stock' | 'magazine';

export type GrenadeType = 'frag' | 'flash' | 'smoke' | 'stun';

export type GameModeId =
  | 'tdm'
  | 'frontline'
  | 'domination'
  | 'hardpoint'
  | 'snd'
  | 'ffa'
  | 'br'
  | 'training';

export type MapId = 'ironworks' | 'red_harbor' | 'blackwood' | 'citadel';

export type PerspectiveMode = 'fpp' | 'tpp';

export type BRTeamSize = 'solo' | 'duo' | 'squad';

export type BRClassId = 'vanguard' | 'recon' | 'medic' | 'ghost';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'very_high';

export type OperatorRarity = 'Standard' | 'Tactical' | 'Elite' | 'Legendary';

export type VehicleType = 'bike' | 'mrap' | 'tank';

export type OperatorHeadgear = 'default' | 'nvg' | 'visor' | 'hood' | 'gas' | 'heavy' | 'beret' | 'bare';
export type OperatorCamo = 'default' | 'obsidian' | 'woodland' | 'desert' | 'urban' | 'crimson' | 'arctic';
export type OperatorFaceMask = 'balaclava' | 'skull' | 'shemagh' | 'open';

export interface OperatorCustomization {
  headgear: OperatorHeadgear;
  camo: OperatorCamo;
  faceMask: OperatorFaceMask;
  accentColor: number;
  visorColor: number;
}

export interface OperatorDef {
  id: string;
  name: string;
  callsign: string;
  faction: 'Crimson Vanguard' | 'Nightwatch' | 'Iron Syndicate';
  rarity: OperatorRarity;
  description: string;
  outfit: string;
  equipment: string;
  abilityId: string;
  unlockCost: number;
  female?: boolean;
  colors: {
    armor: number;
    uniform: number;
    accent: number;
    helmet: number;
    visor: number;
    skin: number;
    rig: number;
  };
  gearStyle: 'nvg' | 'visor' | 'hood' | 'gas' | 'heavy' | 'beret';
}

export interface WeaponStats {
  damage: number;
  fireRate: number; // RPM
  accuracy: number; // 0-100
  mobility: number; // 0-100
  range: number; // 0-100
  control: number; // 0-100
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  description: string;
  isAuto: boolean;
  slot: 'primary' | 'secondary' | 'melee';
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  adsTime: number; // seconds
  adsFov: number;
  hipSpread: number;
  adsSpread: number;
  recoilVert: number;
  recoilHoriz: number;
  headshotMult: number;
  pellets?: number;
  burstCount?: number;
  stats: WeaponStats;
  unlockCost: number;
  bodyStyle: 'ar' | 'bullpup' | 'smg' | 'lmg' | 'minigun' | 'sniper' | 'marksman' | 'shotgun' | 'double_barrel' | 'pistol' | 'revolver' | 'knife' | 'blade' | 'axe';
  baseColor: number;
  accentColor: number;
}

export interface AttachmentDef {
  id: string;
  name: string;
  slot: AttachmentSlot;
  description: string;
  compatibleWith?: WeaponCategory[];
  statMods: Partial<WeaponStats>;
  adsFovOverride?: number;
  magDelta?: number;
  recoilMult?: number;
  spreadMult?: number;
  reloadMult?: number;
  adsTimeMult?: number;
  suppressed?: boolean;
  scopeType?: 'reddot' | 'holo' | 'acog' | 'sniper';
  meshVariant: 'none' | 'reddot' | 'holo' | 'acog' | 'sniper' | 'short' | 'long' | 'fluted' | 'comp' | 'suppressor' | 'flash' | 'vertical' | 'angled' | 'laser' | 'tac_stock' | 'skeleton' | 'heavy_stock' | 'ext_mag' | 'drum_mag';
}

export interface WeaponSkinDef {
  id: string;
  name: string;
  rarity: OperatorRarity;
  bodyColor: number;
  accentColor: number;
  metalness: number;
  roughness: number;
  swatchCss: string;
  unlockCost: number;
}

export interface GunsmithConfig {
  optic: string;
  barrel: string;
  muzzle: string;
  grip: string;
  stock: string;
  magazine: string;
  skin: string;
}

export interface ComputedWeaponSpec {
  def: WeaponDef;
  config: GunsmithConfig;
  stats: WeaponStats;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  adsTime: number;
  adsFov: number;
  hipSpread: number;
  adsSpread: number;
  recoilVert: number;
  recoilHoriz: number;
  suppressed: boolean;
  scopeType: 'iron' | 'reddot' | 'holo' | 'acog' | 'sniper';
}

export interface GrenadeDef {
  id: GrenadeType;
  name: string;
  code: string;
  category: 'lethal' | 'tactical';
  description: string;
  fuseTime: number;
  radius: number;
  maxCount: number;
  damage: number;
  color: number;
}

export interface PerkDef {
  id: string;
  name: string;
  slot: 1 | 2 | 3;
  description: string;
}

export interface OperatorAbilityDef {
  id: string;
  name: string;
  cooldown: number;
  duration: number;
  description: string;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  biome: string;
  description: string;
  image: string;
  sizeLabel: string;
  modes: GameModeId[];
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortName: string;
  description: string;
  scoreLimit: number;
  durationSec: number;
  teamBased: boolean;
  supportsRespawn: boolean;
  botCount: number;
}

export interface LoadoutData {
  primaryId: string;
  secondaryId: string;
  meleeId: string;
  lethalId: GrenadeType;
  tacticalId: GrenadeType;
  abilityId: string;
  perk1: string;
  perk2: string;
  perk3: string;
}

export interface MatchConfig {
  mode: GameModeId;
  map: MapId;
  isRanked: boolean;
  scoreLimit: number;
  botDifficulty: 'recruit' | 'veteran' | 'elite';
  brTeamSize: BRTeamSize;
  brPerspective: PerspectiveMode;
  brClass: BRClassId;
  squadSize?: '4v4' | '1v4';
}

export interface HudLayoutItem {
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  scale: number; // 0.6 - 1.5
}

export interface HudSettings {
  leftHanded: boolean;
  opacity: number; // 0.35 - 1.0
  buttonScale: number; // 0.75 - 1.35
  positions: Record<string, HudLayoutItem>;
}

export interface GameSettings {
  graphics: GraphicsPreset;
  shadows: boolean;
  viewDistance: number; // 0.6 - 1.4
  targetFps: 30 | 60;
  motionBlur: boolean;
  antiAliasing: boolean;
  sensitivity: number; // 0.3 - 2.5
  adsSensitivity: number; // 0.2 - 1.8
  gyroEnabled: boolean;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  autoReload: boolean;
  showFps: boolean;
  defaultPerspective: PerspectiveMode;
  hud: HudSettings;
}

export interface MissionItem {
  id: string;
  title: string;
  description: string;
  metric: 'kills' | 'headshots' | 'matches' | 'grenades' | 'wins' | 'captures';
  target: number;
  progress: number;
  rewardCredits: number;
  rewardXp: number;
  claimed: boolean;
}

export interface MatchRecord {
  id: string;
  date: string;
  mode: GameModeId;
  map: MapId;
  victory: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  xpEarned: number;
}

export interface FriendEntry {
  id: string;
  name: string;
  rank: string;
  level: number;
  status: 'Online' | 'In Lobby' | 'In Match' | 'Offline';
  invited: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export interface PlayerProfile {
  name: string;
  level: number;
  xp: number;
  credits: number;
  rankPoints: number;
  totalKills: number;
  totalDeaths: number;
  totalAssists: number;
  totalHeadshots: number;
  totalWins: number;
  totalMatches: number;
  totalGrenadeKills: number;
  totalCaptures: number;
  dailyStreak: number;
  lastDailyClaimDate: string;
  favoriteWeaponId: string;
}

export interface SaveData {
  profile: PlayerProfile;
  selectedOperatorId: string;
  operatorCustomization: OperatorCustomization;
  unlockedOperators: string[];
  unlockedWeapons: string[];
  unlockedSkins: string[];
  loadout: LoadoutData;
  gunsmith: Record<string, GunsmithConfig>;
  settings: GameSettings;
  missions: MissionItem[];
  matchHistory: MatchRecord[];
  notifications: NotificationItem[];
  matchConfig: MatchConfig;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  killerTeam: 'alpha' | 'bravo' | 'neutral';
  timestamp: number;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  team: 'alpha' | 'bravo';
  isPlayer: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  alive: boolean;
  health: number;
}

export interface ObjectiveState {
  id: string;
  label: string;
  x: number;
  z: number;
  owner: 'alpha' | 'bravo' | 'neutral';
  progress: number; // -100 bravo .. +100 alpha
  contested: boolean;
  active: boolean;
  kind: 'flag' | 'hardpoint' | 'bomb_a' | 'bomb_b';
}

export interface MinimapBlip {
  x: number;
  z: number;
  team: 'alpha' | 'bravo' | 'pickup' | 'vehicle' | 'door';
  isPlayer?: boolean;
  yaw?: number;
  label?: string;
  vehicleType?: VehicleType;
}

export interface HudSnapshot {
  phase: 'plane' | 'freefall' | 'deploying' | 'active' | 'dead' | 'round_end' | 'ended';
  mode: GameModeId;
  map: MapId;
  perspective: PerspectiveMode;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  medkits: number;
  ammo: number;
  magSize: number;
  reserve: number;
  activeSlot: 'primary' | 'secondary' | 'melee';
  weaponId: string;
  primaryId: string;
  secondaryId: string;
  meleeId: string;
  weaponName: string;
  primaryName: string;
  secondaryName: string;
  meleeName: string;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  adsAmount: number;
  scopeType: 'iron' | 'reddot' | 'holo' | 'acog' | 'sniper';
  stance: 'stand' | 'crouch' | 'prone';
  isSprinting: boolean;
  isSliding: boolean;
  spreadPx: number;
  selectedGrenade: GrenadeType;
  grenadeCounts: Record<GrenadeType, number>;
  isCookingGrenade: boolean;
  grenadeFuseRatio: number;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  abilityActive: boolean;
  abilityName: string;
  alphaScore: number;
  bravoScore: number;
  scoreLimit: number;
  timeRemaining: number;
  roundNumber: number;
  roundStatusText: string;
  aliveCount: number;
  totalCombatants: number;
  safeZoneRadius: number;
  safeZoneTargetRadius: number;
  safeZoneCenterX: number;
  safeZoneCenterZ: number;
  inGasZone: boolean;
  altitude: number;
  parachuteOpen: boolean;
  planeProgress: number;
  bombPlanted: boolean;
  bombTimer: number;
  bombSiteLabel: string;
  inVehicle: boolean;
  vehicleType: VehicleType | null;
  vehicleName: string;
  vehicleSpeed: number;
  vehicleHealth: number;
  vehicleMaxHealth: number;
  vehicleAmmoCooldown: number;
  interactPrompt: string | null;
  hitMarker: 'none' | 'normal' | 'headshot' | 'kill';
  damageFlash: number;
  bloodScreenAlpha: number;
  bloodHitId: number;
  damageAngle: number | null;
  flashBlind: number;
  stunAmount: number;
  respawnTimer: number;
  killedBy: string;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  score: number;
  killFeed: KillFeedEntry[];
  scoreboard: ScoreboardEntry[];
  objectives: ObjectiveState[];
  teammates: Array<{ id: string; name: string; health: number; alive: boolean }>;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  mapHalfSize: number;
  minimapBlips: MinimapBlip[];
  mapWalls: Array<{ x: number; z: number; w: number; d: number }>;
  fps: number;
  victory: boolean | null;
  pointerLocked: boolean;
  statusBanner: string | null;
  lanConnected: boolean;
  lanPeerName: string;
  lanLatencyMs: number;
  lanMode: 'coop' | 'versus' | null;
  pttActive: boolean;
}

export interface MatchResultPayload {
  victory: boolean;
  mode: GameModeId;
  map: MapId;
  isRanked: boolean;
  alphaScore: number;
  bravoScore: number;
  placement?: number;
  kills: number;
  deaths: number;
  assists: number;
  headshots: number;
  score: number;
  xpEarned: number;
  creditsEarned: number;
  rankDelta: number;
  scoreboard: ScoreboardEntry[];
  unlockedMissions: string[];
}
