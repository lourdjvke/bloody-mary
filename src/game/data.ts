import {
  AttachmentDef,
  BRClassId,
  ComputedWeaponSpec,
  FriendEntry,
  GameModeDef,
  GrenadeDef,
  GunsmithConfig,
  MapDef,
  MissionItem,
  OperatorAbilityDef,
  OperatorCamo,
  OperatorCustomization,
  OperatorDef,
  OperatorFaceMask,
  OperatorHeadgear,
  PerkDef,
  WeaponCategory,
  WeaponDef,
  WeaponSkinDef,
} from './types';

export const DEFAULT_OPERATOR_CUSTOMIZATION: OperatorCustomization = {
  headgear: 'default',
  camo: 'default',
  faceMask: 'balaclava',
  accentColor: 0xd92638,
  visorColor: 0x38bdf8,
};

export const HEADGEAR_OPTIONS: Array<{ id: OperatorHeadgear; label: string }> = [
  { id: 'default', label: 'Operator Default' },
  { id: 'nvg', label: 'Dual NVG' },
  { id: 'visor', label: 'Tac Visor' },
  { id: 'hood', label: 'Stealth Hood' },
  { id: 'gas', label: 'CBRN Mask' },
  { id: 'heavy', label: 'Juggernaut' },
  { id: 'beret', label: 'Field Beret' },
  { id: 'bare', label: 'No Helmet' },
];

export const CAMO_OPTIONS: Array<{ id: OperatorCamo; label: string; armor: number; uniform: number; rig: number; swatch: string }> = [
  { id: 'default', label: 'Default', armor: 0x242830, uniform: 0x323741, rig: 0x16191e, swatch: 'linear-gradient(135deg,#242830 50%,#323741 50%)' },
  { id: 'obsidian', label: 'Obsidian', armor: 0x131518, uniform: 0x1d2026, rig: 0x0d0e11, swatch: '#181a1f' },
  { id: 'woodland', label: 'Woodland', armor: 0x3d4834, uniform: 0x4f5b42, rig: 0x2a3124, swatch: 'linear-gradient(135deg,#3d4834 50%,#5f6a4d 50%)' },
  { id: 'desert', label: 'Desert', armor: 0x7e6d53, uniform: 0x978467, rig: 0x4e4332, swatch: 'linear-gradient(135deg,#7e6d53 50%,#a89472 50%)' },
  { id: 'urban', label: 'Urban', armor: 0x4c545e, uniform: 0x626c78, rig: 0x2e343b, swatch: 'linear-gradient(135deg,#4c545e 50%,#778290 50%)' },
  { id: 'crimson', label: 'Blood Mary', armor: 0x3d1419, uniform: 0x261a1d, rig: 0x1a0d10, swatch: 'linear-gradient(135deg,#7c141f 50%,#1f181a 50%)' },
  { id: 'arctic', label: 'Arctic', armor: 0xbac4cf, uniform: 0xd1d9e2, rig: 0x5c6670, swatch: 'linear-gradient(135deg,#cbd5e1 50%,#64748b 50%)' },
];

export const FACEMASK_OPTIONS: Array<{ id: OperatorFaceMask; label: string }> = [
  { id: 'balaclava', label: 'Balaclava' },
  { id: 'skull', label: 'Skull Ghost' },
  { id: 'shemagh', label: 'Shemagh' },
  { id: 'open', label: 'Open Face' },
];

export const ACCENT_SWATCHES: Array<{ label: string; color: number; css: string }> = [
  { label: 'Crimson', color: 0xd92638, css: '#d92638' },
  { label: 'Amber', color: 0xe5a00d, css: '#e5a00d' },
  { label: 'Steel', color: 0x38bdf8, css: '#38bdf8' },
  { label: 'Olive', color: 0x65a30d, css: '#65a30d' },
  { label: 'Silver', color: 0xcbd5e1, css: '#cbd5e1' },
  { label: 'Blood', color: 0x7f1d1d, css: '#7f1d1d' },
];

export const VISOR_SWATCHES: Array<{ label: string; color: number; css: string }> = [
  { label: 'Cyan', color: 0x38bdf8, css: '#38bdf8' },
  { label: 'Red', color: 0xd92638, css: '#d92638' },
  { label: 'Gold', color: 0xe5a00d, css: '#e5a00d' },
  { label: 'Emerald', color: 0x10b981, css: '#10b981' },
  { label: 'Smoke', color: 0x101820, css: '#1e293b' },
];

export const HERO_ARTWORK_URL = '/src/assets/images/bloody_mary_hero_1797800696475.jpg';

export const OPERATORS: OperatorDef[] = [
  {
    id: 'valkyrie',
    name: 'Elena Voss',
    callsign: 'Valkyrie',
    faction: 'Crimson Vanguard',
    rarity: 'Legendary',
    description: 'Former maritime recon commander leading strike insertions across contested ports and industrial yards.',
    outfit: 'Mk.IV Obsidian Plate Carrier',
    equipment: 'Dual-tube NVG · Crimson Comm Rig',
    abilityId: 'adrenaline',
    unlockCost: 0,
    female: true,
    colors: {
      armor: 0x1e2228,
      uniform: 0x2c323b,
      accent: 0xc92234,
      helmet: 0x191d22,
      visor: 0x101820,
      skin: 0xc89a78,
      rig: 0x14171c,
    },
    gearStyle: 'nvg',
  },
  {
    id: 'reaper',
    name: 'Marcus Vale',
    callsign: 'Reaper',
    faction: 'Nightwatch',
    rarity: 'Elite',
    description: 'Zero-signature urban breacher known for silent room clears and night-side flanking maneuvers.',
    outfit: 'Shadow Weave Combat Suit',
    equipment: 'Ballistic Hood · Suppressed Optic',
    abilityId: 'ghost_step',
    unlockCost: 0,
    colors: {
      armor: 0x17191d,
      uniform: 0x20242b,
      accent: 0x8f202c,
      helmet: 0x15181c,
      visor: 0xd92638,
      skin: 0xb98a68,
      rig: 0x111317,
    },
    gearStyle: 'hood',
  },
  {
    id: 'kestrel',
    name: 'Dante Reyes',
    callsign: 'Kestrel',
    faction: 'Iron Syndicate',
    rarity: 'Tactical',
    description: 'High-altitude marksman specializing in long-range overwatch across forest bases and rooftops.',
    outfit: 'Ranger Field Shell',
    equipment: 'Tactical Visor · Rangefinder Harness',
    abilityId: 'recon_pulse',
    unlockCost: 0,
    colors: {
      armor: 0x3b4032,
      uniform: 0x4b5140,
      accent: 0xc98a22,
      helmet: 0x32362a,
      visor: 0x38bdf8,
      skin: 0xa87654,
      rig: 0x282b22,
    },
    gearStyle: 'visor',
  },
  {
    id: 'ashfall',
    name: 'Sora Takahashi',
    callsign: 'Ashfall',
    faction: 'Crimson Vanguard',
    rarity: 'Elite',
    description: 'Demolitions and hazardous zone specialist equipped for dense smoke and close-quarters assault.',
    outfit: 'CBRN Reinforced Rig',
    equipment: 'Dual-Filter Respirator · Breaching Pack',
    abilityId: 'armor_surge',
    unlockCost: 1200,
    female: true,
    colors: {
      armor: 0x2b2d30,
      uniform: 0x3c3734,
      accent: 0xd92638,
      helmet: 0x222529,
      visor: 0xe5a00d,
      skin: 0xd2a988,
      rig: 0x191a1c,
    },
    gearStyle: 'gas',
  },
  {
    id: 'bastion',
    name: 'Viktor Novak',
    callsign: 'Bastion',
    faction: 'Iron Syndicate',
    rarity: 'Tactical',
    description: 'Heavy weapons anchor built to hold Domination flags and break entrenched defensive positions.',
    outfit: 'Juggernaut Ceramic Vest',
    equipment: 'Heavy Pauldrons · Ammo Feed Belt',
    abilityId: 'armor_surge',
    unlockCost: 1600,
    colors: {
      armor: 0x4d463c,
      uniform: 0x38342e,
      accent: 0x9e3030,
      helmet: 0x3f3a32,
      visor: 0x1f2937,
      skin: 0xc59a7a,
      rig: 0x292520,
    },
    gearStyle: 'heavy',
  },
  {
    id: 'mantis',
    name: 'Nadia Haddad',
    callsign: 'Mantis',
    faction: 'Nightwatch',
    rarity: 'Standard',
    description: 'Rapid-response squad leader trained in agile SMG pushes and field revivals under fire.',
    outfit: 'Desert Ops Jacket',
    equipment: 'Field Beret · Radio Headset',
    abilityId: 'adrenaline',
    unlockCost: 900,
    female: true,
    colors: {
      armor: 0x5c5141,
      uniform: 0x6f6351,
      accent: 0xb92232,
      helmet: 0x6e1a24,
      visor: 0x1b1e23,
      skin: 0x9e6c4c,
      rig: 0x332d25,
    },
    gearStyle: 'beret',
  },
];

export const WEAPON_CATEGORIES: Array<{ id: WeaponCategory; label: string }> = [
  { id: 'AR', label: 'Assault' },
  { id: 'SMG', label: 'SMG' },
  { id: 'LMG', label: 'LMG' },
  { id: 'SNIPER', label: 'Sniper' },
  { id: 'MARKSMAN', label: 'Marksman' },
  { id: 'SHOTGUN', label: 'Shotgun' },
  { id: 'PISTOL', label: 'Pistol' },
  { id: 'MELEE', label: 'Melee' },
];

export const WEAPONS: WeaponDef[] = [
  {
    id: 'bm47_ravager',
    name: 'BM-47 Ravager',
    category: 'AR',
    description: 'Balanced modular rifle with controllable vertical kick and dependable mid-range stopping power.',
    isAuto: true,
    slot: 'primary',
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.9,
    adsTime: 0.22,
    adsFov: 56,
    hipSpread: 0.032,
    adsSpread: 0.0055,
    recoilVert: 0.015,
    recoilHoriz: 0.006,
    headshotMult: 2.1,
    stats: { damage: 46, fireRate: 640, accuracy: 66, mobility: 64, range: 64, control: 62 },
    unlockCost: 0,
    bodyStyle: 'ar',
    baseColor: 0x262a31,
    accentColor: 0xb91c2d,
  },
  {
    id: 'vx9_sovereign',
    name: 'VX-9 Sovereign',
    category: 'AR',
    description: 'High-velocity bullpup assault platform offering tighter ADS grouping and brisk movement speed.',
    isAuto: true,
    slot: 'primary',
    magSize: 28,
    reserveMax: 140,
    reloadTime: 1.75,
    adsTime: 0.19,
    adsFov: 54,
    hipSpread: 0.028,
    adsSpread: 0.004,
    recoilVert: 0.012,
    recoilHoriz: 0.005,
    headshotMult: 2.0,
    stats: { damage: 42, fireRate: 710, accuracy: 74, mobility: 70, range: 60, control: 70 },
    unlockCost: 0,
    bodyStyle: 'bullpup',
    baseColor: 0x353b42,
    accentColor: 0xd9a13b,
  },
  {
    id: 'krig12_ember',
    name: 'Krig-12 Ember',
    category: 'AR',
    description: 'Heavy-caliber battle carbine built to punch through armored targets on open sightlines.',
    isAuto: true,
    slot: 'primary',
    magSize: 24,
    reserveMax: 120,
    reloadTime: 2.15,
    adsTime: 0.26,
    adsFov: 52,
    hipSpread: 0.036,
    adsSpread: 0.0045,
    recoilVert: 0.021,
    recoilHoriz: 0.008,
    headshotMult: 2.25,
    stats: { damage: 56, fireRate: 530, accuracy: 70, mobility: 56, range: 74, control: 55 },
    unlockCost: 850,
    bodyStyle: 'ar',
    baseColor: 0x454137,
    accentColor: 0xd92638,
  },
  {
    id: 'viper9x',
    name: 'Viper-9X',
    category: 'SMG',
    description: 'Blistering close-quarters submachine gun tuned for aggressive flankers and tight interiors.',
    isAuto: true,
    slot: 'primary',
    magSize: 34,
    reserveMax: 170,
    reloadTime: 1.5,
    adsTime: 0.14,
    adsFov: 60,
    hipSpread: 0.025,
    adsSpread: 0.008,
    recoilVert: 0.011,
    recoilHoriz: 0.009,
    headshotMult: 1.8,
    stats: { damage: 34, fireRate: 880, accuracy: 56, mobility: 88, range: 40, control: 64 },
    unlockCost: 0,
    bodyStyle: 'smg',
    baseColor: 0x1e2228,
    accentColor: 0xe5a00d,
  },
  {
    id: 'sable_smg',
    name: 'Sable SMG',
    category: 'SMG',
    description: 'Compact tactical SMG pairing steady recoil with snappy sprint-to-fire readiness.',
    isAuto: true,
    slot: 'primary',
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.45,
    adsTime: 0.15,
    adsFov: 59,
    hipSpread: 0.026,
    adsSpread: 0.0065,
    recoilVert: 0.01,
    recoilHoriz: 0.006,
    headshotMult: 1.85,
    stats: { damage: 36, fireRate: 800, accuracy: 64, mobility: 84, range: 46, control: 72 },
    unlockCost: 600,
    bodyStyle: 'smg',
    baseColor: 0x33373d,
    accentColor: 0x38bdf8,
  },
  {
    id: 'm240_bastion',
    name: 'M240 Bastion',
    category: 'LMG',
    description: 'Belt-fed suppression platform engineered for sustained lane denial and objective defense.',
    isAuto: true,
    slot: 'primary',
    magSize: 75,
    reserveMax: 225,
    reloadTime: 2.9,
    adsTime: 0.34,
    adsFov: 58,
    hipSpread: 0.044,
    adsSpread: 0.007,
    recoilVert: 0.017,
    recoilHoriz: 0.009,
    headshotMult: 1.9,
    stats: { damage: 44, fireRate: 620, accuracy: 60, mobility: 42, range: 70, control: 58 },
    unlockCost: 0,
    bodyStyle: 'lmg',
    baseColor: 0x3a3e38,
    accentColor: 0xd92638,
  },
  {
    id: 'longshot50',
    name: 'Longshot-50',
    category: 'SNIPER',
    description: 'Bolt-action anti-materiel sniper delivering decisive one-shot upper-torso and head eliminations.',
    isAuto: false,
    slot: 'primary',
    magSize: 6,
    reserveMax: 30,
    reloadTime: 2.6,
    adsTime: 0.32,
    adsFov: 24,
    hipSpread: 0.085,
    adsSpread: 0.0008,
    recoilVert: 0.055,
    recoilHoriz: 0.012,
    headshotMult: 2.6,
    stats: { damage: 98, fireRate: 58, accuracy: 96, mobility: 40, range: 98, control: 48 },
    unlockCost: 0,
    bodyStyle: 'sniper',
    baseColor: 0x26282a,
    accentColor: 0xb91c2d,
  },
  {
    id: 'sentinel14',
    name: 'Sentinel-14',
    category: 'MARKSMAN',
    description: 'Semi-automatic precision rifle striking the sweet spot between rapid follow-up shots and range.',
    isAuto: false,
    slot: 'primary',
    magSize: 12,
    reserveMax: 60,
    reloadTime: 2.0,
    adsTime: 0.24,
    adsFov: 40,
    hipSpread: 0.052,
    adsSpread: 0.0018,
    recoilVert: 0.028,
    recoilHoriz: 0.007,
    headshotMult: 2.35,
    stats: { damage: 72, fireRate: 210, accuracy: 86, mobility: 62, range: 82, control: 68 },
    unlockCost: 750,
    bodyStyle: 'marksman',
    baseColor: 0x4d4940,
    accentColor: 0xe5a00d,
  },
  {
    id: 'breacher8',
    name: 'Breacher-8',
    category: 'SHOTGUN',
    description: 'Pump-action tactical shotgun firing an 8-pellet spread devastating inside corridors.',
    isAuto: false,
    slot: 'primary',
    magSize: 8,
    reserveMax: 40,
    reloadTime: 2.2,
    adsTime: 0.22,
    adsFov: 62,
    hipSpread: 0.068,
    adsSpread: 0.044,
    recoilVert: 0.045,
    recoilHoriz: 0.015,
    headshotMult: 1.5,
    pellets: 8,
    stats: { damage: 90, fireRate: 92, accuracy: 38, mobility: 72, range: 22, control: 46 },
    unlockCost: 0,
    bodyStyle: 'shotgun',
    baseColor: 0x2c2f34,
    accentColor: 0xd92638,
  },
  {
    id: 'm9b_sidearm',
    name: 'Sidearm M9B',
    category: 'PISTOL',
    description: 'Crisp semi-automatic service pistol with instantaneous draw speed for backup engagements.',
    isAuto: false,
    slot: 'secondary',
    magSize: 15,
    reserveMax: 75,
    reloadTime: 1.25,
    adsTime: 0.12,
    adsFov: 62,
    hipSpread: 0.028,
    adsSpread: 0.006,
    recoilVert: 0.015,
    recoilHoriz: 0.005,
    headshotMult: 2.0,
    stats: { damage: 38, fireRate: 410, accuracy: 62, mobility: 94, range: 34, control: 76 },
    unlockCost: 0,
    bodyStyle: 'pistol',
    baseColor: 0x22262c,
    accentColor: 0x9ca3af,
  },
  {
    id: 'gorgon45',
    name: 'Gorgon .45',
    category: 'PISTOL',
    description: 'Heavy-frame tactical handgun trading magazine size for punishing close-range hits.',
    isAuto: false,
    slot: 'secondary',
    magSize: 9,
    reserveMax: 54,
    reloadTime: 1.4,
    adsTime: 0.14,
    adsFov: 60,
    hipSpread: 0.032,
    adsSpread: 0.0055,
    recoilVert: 0.024,
    recoilHoriz: 0.007,
    headshotMult: 2.2,
    stats: { damage: 54, fireRate: 280, accuracy: 66, mobility: 88, range: 42, control: 60 },
    unlockCost: 500,
    bodyStyle: 'pistol',
    baseColor: 0x44403c,
    accentColor: 0xd92638,
  },
  {
    id: 'karambit',
    name: 'Tactical Karambit',
    category: 'MELEE',
    description: 'Curved matte-carbon blade engineered for swift close-quarters takedowns and sprint mobility.',
    isAuto: false,
    slot: 'melee',
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0.4,
    adsTime: 0.1,
    adsFov: 70,
    hipSpread: 0,
    adsSpread: 0,
    recoilVert: 0,
    recoilHoriz: 0,
    headshotMult: 1.5,
    stats: { damage: 100, fireRate: 110, accuracy: 100, mobility: 100, range: 8, control: 95 },
    unlockCost: 0,
    bodyStyle: 'knife',
    baseColor: 0x1a1d21,
    accentColor: 0xd92638,
  },
  {
    id: 'trench_blade',
    name: 'Crimson Trench',
    category: 'MELEE',
    description: 'Heavy double-edged combat dagger finished with a high-contrast crimson spine.',
    isAuto: false,
    slot: 'melee',
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0.45,
    adsTime: 0.1,
    adsFov: 70,
    hipSpread: 0,
    adsSpread: 0,
    recoilVert: 0,
    recoilHoriz: 0,
    headshotMult: 1.5,
    stats: { damage: 100, fireRate: 96, accuracy: 100, mobility: 96, range: 11, control: 90 },
    unlockCost: 700,
    bodyStyle: 'blade',
    baseColor: 0x2d3036,
    accentColor: 0xe11d48,
  },
  {
    id: 'm134_hellfire',
    name: 'M134 Hellfire',
    category: 'LMG',
    description: 'Six-barrel rotary chain-gun shredding squads at 1200 RPM with devastating suppression.',
    isAuto: true,
    slot: 'primary',
    magSize: 120,
    reserveMax: 360,
    reloadTime: 3.4,
    adsTime: 0.36,
    adsFov: 60,
    hipSpread: 0.052,
    adsSpread: 0.018,
    recoilVert: 0.012,
    recoilHoriz: 0.01,
    headshotMult: 1.75,
    stats: { damage: 34, fireRate: 1180, accuracy: 54, mobility: 32, range: 64, control: 52 },
    unlockCost: 0,
    bodyStyle: 'minigun',
    baseColor: 0x1e2126,
    accentColor: 0xd92638,
  },
  {
    id: 'pkp_butcher',
    name: 'PKP Butcher',
    category: 'LMG',
    description: 'Heavy 7.62mm belt-fed machine gun built for brutal armor-shredding fire.',
    isAuto: true,
    slot: 'primary',
    magSize: 100,
    reserveMax: 300,
    reloadTime: 3.1,
    adsTime: 0.35,
    adsFov: 56,
    hipSpread: 0.046,
    adsSpread: 0.008,
    recoilVert: 0.02,
    recoilHoriz: 0.009,
    headshotMult: 2.0,
    stats: { damage: 52, fireRate: 580, accuracy: 62, mobility: 38, range: 76, control: 50 },
    unlockCost: 450,
    bodyStyle: 'lmg',
    baseColor: 0x3b3530,
    accentColor: 0xe5a00d,
  },
  {
    id: 'mk18_reaper',
    name: 'MK-18 Reaper',
    category: 'AR',
    description: 'Surgical 3-round burst tactical carbine engineered for lethal upper-chest precision.',
    isAuto: false,
    slot: 'primary',
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.8,
    adsTime: 0.18,
    adsFov: 52,
    hipSpread: 0.026,
    adsSpread: 0.0032,
    recoilVert: 0.011,
    recoilHoriz: 0.004,
    headshotMult: 2.25,
    burstCount: 3,
    stats: { damage: 44, fireRate: 460, accuracy: 82, mobility: 72, range: 68, control: 78 },
    unlockCost: 0,
    bodyStyle: 'ar',
    baseColor: 0x20242c,
    accentColor: 0xd92638,
  },
  {
    id: 'widowmaker_db',
    name: 'Widowmaker DB',
    category: 'SHOTGUN',
    description: 'Sawed-off double-barrel scattergun unleashing 12 brutal pellets for maximum carnage.',
    isAuto: false,
    slot: 'primary',
    magSize: 2,
    reserveMax: 28,
    reloadTime: 1.65,
    adsTime: 0.16,
    adsFov: 64,
    hipSpread: 0.095,
    adsSpread: 0.068,
    recoilVert: 0.068,
    recoilHoriz: 0.02,
    headshotMult: 1.6,
    pellets: 12,
    stats: { damage: 100, fireRate: 145, accuracy: 30, mobility: 82, range: 16, control: 36 },
    unlockCost: 0,
    bodyStyle: 'double_barrel',
    baseColor: 0x2b2420,
    accentColor: 0xd92638,
  },
  {
    id: 'bloodhound_44',
    name: 'Bloodhound .44',
    category: 'PISTOL',
    description: 'Heavy magnum revolver delivering thunderous stopping power and instant headshot kills.',
    isAuto: false,
    slot: 'secondary',
    magSize: 6,
    reserveMax: 36,
    reloadTime: 1.85,
    adsTime: 0.16,
    adsFov: 58,
    hipSpread: 0.036,
    adsSpread: 0.004,
    recoilVert: 0.048,
    recoilHoriz: 0.01,
    headshotMult: 2.5,
    stats: { damage: 78, fireRate: 165, accuracy: 76, mobility: 84, range: 58, control: 44 },
    unlockCost: 0,
    bodyStyle: 'revolver',
    baseColor: 0x737982,
    accentColor: 0x7f1d1d,
  },
  {
    id: 'crimson_hatchet',
    name: 'Crimson Hatchet',
    category: 'MELEE',
    description: 'Forged breaching axe tipped in deep crimson steel for devastating close-range cleaves.',
    isAuto: false,
    slot: 'melee',
    magSize: 1,
    reserveMax: 0,
    reloadTime: 0.52,
    adsTime: 0.1,
    adsFov: 70,
    hipSpread: 0,
    adsSpread: 0,
    recoilVert: 0,
    recoilHoriz: 0,
    headshotMult: 1.6,
    stats: { damage: 100, fireRate: 84, accuracy: 100, mobility: 94, range: 13, control: 88 },
    unlockCost: 0,
    bodyStyle: 'axe',
    baseColor: 0x24272c,
    accentColor: 0xd92638,
  },
];

export const ATTACHMENTS: AttachmentDef[] = [
  // Optics
  { id: 'optic_none', name: 'Iron Sights', slot: 'optic', description: 'Standard open sights with rapid ADS speed.', statMods: {}, meshVariant: 'none' },
  { id: 'optic_reddot', name: 'Reflex Red Dot', slot: 'optic', description: 'Wide-window illuminated dot sight for fast target tracking.', statMods: { accuracy: 4, range: 2 }, adsFovOverride: 54, spreadMult: 0.9, scopeType: 'reddot', meshVariant: 'reddot' },
  { id: 'optic_holo', name: 'EOTech Halo', slot: 'optic', description: 'Rugged holographic frame offering clear peripheral vision.', statMods: { accuracy: 6, control: 2 }, adsFovOverride: 50, spreadMult: 0.85, scopeType: 'holo', meshVariant: 'holo' },
  { id: 'optic_acog', name: 'VX-2x Prism', slot: 'optic', description: 'Fixed 2x tactical optic ideal for mid-range lanes.', statMods: { accuracy: 10, range: 8, mobility: -2 }, adsFovOverride: 38, spreadMult: 0.72, adsTimeMult: 1.08, scopeType: 'acog', meshVariant: 'acog' },
  { id: 'optic_sniper', name: 'MK-6x Variable', slot: 'optic', description: 'High-magnification ballistic reticle scope.', statMods: { accuracy: 14, range: 14, mobility: -5 }, adsFovOverride: 22, spreadMult: 0.55, adsTimeMult: 1.18, scopeType: 'sniper', meshVariant: 'sniper' },

  // Barrels
  { id: 'barrel_none', name: 'Factory Barrel', slot: 'barrel', description: 'Standard balanced barrel profile.', statMods: {}, meshVariant: 'none' },
  { id: 'barrel_short', name: 'CQB Short', slot: 'barrel', description: 'Boosts ADS and sprint mobility at the cost of range.', statMods: { mobility: 8, range: -6, control: -2 }, adsTimeMult: 0.88, recoilMult: 1.08, meshVariant: 'short' },
  { id: 'barrel_long', name: 'Heavy Marksman', slot: 'barrel', description: 'Extended rifled barrel for superior range and stability.', statMods: { range: 12, accuracy: 8, damage: 4, mobility: -6 }, recoilMult: 0.86, spreadMult: 0.84, adsTimeMult: 1.12, meshVariant: 'long' },
  { id: 'barrel_fluted', name: 'Fluted Match', slot: 'barrel', description: 'Precision-cut barrel improving velocity with minimal weight.', statMods: { range: 6, accuracy: 6, mobility: 2 }, spreadMult: 0.9, meshVariant: 'fluted' },

  // Muzzles
  { id: 'muzzle_none', name: 'Standard Crown', slot: 'muzzle', description: 'Unmodified barrel muzzle.', statMods: {}, meshVariant: 'none' },
  { id: 'muzzle_comp', name: 'V-Port Compensator', slot: 'muzzle', description: 'Redirects gas upward to sharply cut vertical recoil.', statMods: { control: 10, accuracy: 4, mobility: -2 }, recoilMult: 0.78, meshVariant: 'comp' },
  { id: 'muzzle_suppressor', name: 'Phantom Suppressor', slot: 'muzzle', description: 'Silences shot signature and hides muzzle flash.', statMods: { accuracy: 4, control: 4, range: -4, mobility: -3 }, suppressed: true, recoilMult: 0.9, meshVariant: 'suppressor' },
  { id: 'muzzle_flash', name: 'Tri-Prong Hider', slot: 'muzzle', description: 'Stabilizes muzzle climb during sustained bursts.', statMods: { control: 6, range: 3 }, recoilMult: 0.88, meshVariant: 'flash' },

  // Grips
  { id: 'grip_none', name: 'Bare Rail', slot: 'grip', description: 'Open lower handguard.', statMods: {}, meshVariant: 'none' },
  { id: 'grip_vertical', name: 'Ranger Vertical', slot: 'grip', description: 'Firm vertical purchase minimizing sustained recoil.', statMods: { control: 9, accuracy: 3, mobility: -2 }, recoilMult: 0.84, meshVariant: 'vertical' },
  { id: 'grip_angled', name: 'Angled Foregrip', slot: 'grip', description: 'Natural wrist angle accelerating ADS transitions.', statMods: { mobility: 5, control: 4 }, adsTimeMult: 0.88, recoilMult: 0.94, meshVariant: 'angled' },
  { id: 'grip_laser', name: 'Crimson Laser', slot: 'grip', description: 'Underbarrel laser dramatically tightening hip-fire spread.', statMods: { accuracy: 8, mobility: 3 }, spreadMult: 0.76, meshVariant: 'laser' },

  // Stocks
  { id: 'stock_none', name: 'Standard Stock', slot: 'stock', description: 'Factory issued buttstock.', statMods: {}, meshVariant: 'none' },
  { id: 'stock_tac', name: 'Tactical Adjustable', slot: 'stock', description: 'Faster shoulder mount and crisp strafing agility.', statMods: { mobility: 7, control: 3 }, adsTimeMult: 0.9, meshVariant: 'tac_stock' },
  { id: 'stock_skeleton', name: 'Ultralight Skeleton', slot: 'stock', description: 'Stripped aluminum frame built for maximum speed.', statMods: { mobility: 12, control: -5 }, adsTimeMult: 0.84, recoilMult: 1.1, meshVariant: 'skeleton' },
  { id: 'stock_heavy', name: 'Weighted Cheekrest', slot: 'stock', description: 'Anchors sight picture under recoil and enemy flinch.', statMods: { control: 11, accuracy: 6, mobility: -7 }, recoilMult: 0.82, meshVariant: 'heavy_stock' },

  // Magazines
  { id: 'mag_none', name: 'Standard Mag', slot: 'magazine', description: 'Balanced capacity and reload timing.', statMods: {}, meshVariant: 'none' },
  { id: 'mag_ext', name: 'Extended Mag', slot: 'magazine', description: 'Extra rounds per reload for multi-target fights.', statMods: { mobility: -2, control: 2 }, magDelta: 10, reloadMult: 1.08, meshVariant: 'ext_mag' },
  { id: 'mag_drum', name: 'High-Cap Drum', slot: 'magazine', description: 'Massive reserve feed for prolonged suppression.', statMods: { mobility: -6, control: -3 }, magDelta: 25, reloadMult: 1.24, adsTimeMult: 1.08, meshVariant: 'drum_mag' },
];

export const WEAPON_SKINS: WeaponSkinDef[] = [
  { id: 'carbon', name: 'Matte Carbon', rarity: 'Standard', bodyColor: 0x22262c, accentColor: 0x9ca3af, metalness: 0.55, roughness: 0.45, swatchCss: '#2b3038', unlockCost: 0 },
  { id: 'crimson_ops', name: 'Crimson Ops', rarity: 'Elite', bodyColor: 0x1c1d21, accentColor: 0xd92638, metalness: 0.65, roughness: 0.32, swatchCss: 'linear-gradient(135deg,#1c1d21 50%,#d92638 50%)', unlockCost: 0 },
  { id: 'desert_tan', name: 'Desert Tan', rarity: 'Standard', bodyColor: 0x8b7657, accentColor: 0x4b4032, metalness: 0.3, roughness: 0.65, swatchCss: '#8b7657', unlockCost: 0 },
  { id: 'olive_tac', name: 'Olive Tactical', rarity: 'Tactical', bodyColor: 0x454f3d, accentColor: 0x22261e, metalness: 0.35, roughness: 0.58, swatchCss: '#454f3d', unlockCost: 350 },
  { id: 'arctic_ghost', name: 'Arctic Ghost', rarity: 'Elite', bodyColor: 0xcbd5e1, accentColor: 0x334155, metalness: 0.45, roughness: 0.42, swatchCss: 'linear-gradient(135deg,#cbd5e1 55%,#334155 55%)', unlockCost: 650 },
  { id: 'gold_engraved', name: 'Sovereign Gold', rarity: 'Legendary', bodyColor: 0xc99c35, accentColor: 0x1b1c20, metalness: 0.92, roughness: 0.22, swatchCss: 'linear-gradient(135deg,#e5b84b 55%,#1f2024 55%)', unlockCost: 1500 },
];

export const DEFAULT_GUNSMITH: GunsmithConfig = {
  optic: 'optic_reddot',
  barrel: 'barrel_none',
  muzzle: 'muzzle_none',
  grip: 'grip_none',
  stock: 'stock_none',
  magazine: 'mag_none',
  skin: 'crimson_ops',
};

export const GRENADES: GrenadeDef[] = [
  { id: 'frag', name: 'M67-R Frag', code: 'FRAG', category: 'lethal', description: 'High-explosive fragmentation grenade with steep blast radius and shrapnel falloff.', fuseTime: 2.6, radius: 9.0, maxCount: 2, damage: 135, color: 0x49543e },
  { id: 'flash', name: 'M84-F Flash', code: 'FLASH', category: 'tactical', description: 'Blinding magnesium flashbang disrupting sightlines and audio.', fuseTime: 1.8, radius: 13.0, maxCount: 2, damage: 10, color: 0x9aa3ad },
  { id: 'smoke', name: 'M18-S Smoke', code: 'SMOKE', category: 'tactical', description: 'Deploys a persistent volumetric smoke screen blocking enemy line of sight.', fuseTime: 1.6, radius: 8.5, maxCount: 2, damage: 0, color: 0x6b7280 },
  { id: 'stun', name: 'M90-C Stun', code: 'STUN', category: 'tactical', description: 'Concussion device slowing enemy movement and disorienting aim.', fuseTime: 1.9, radius: 10.5, maxCount: 2, damage: 18, color: 0x3b4859 },
];

export const PERKS: PerkDef[] = [
  { id: 'lightweight', name: 'Lightweight', slot: 1, description: 'Increases sprint speed by 12% and cuts fall damage.' },
  { id: 'flak_jacket', name: 'Flak Armor', slot: 1, description: 'Reduces incoming explosive grenade damage by 40%.' },
  { id: 'fast_recover', name: 'Field Medic', slot: 1, description: 'Health begins regenerating 35% sooner after cover.' },
  { id: 'quick_hands', name: 'Sleight of Hand', slot: 2, description: 'Reload and weapon swap speeds are 22% faster.' },
  { id: 'toughness', name: 'Iron Nerves', slot: 2, description: 'Reduces aim flinch when taking incoming hits.' },
  { id: 'scavenger', name: 'Scavenger', slot: 2, description: 'Eliminations restore reserve ammo automatically.' },
  { id: 'dead_silence', name: 'Dead Silence', slot: 3, description: 'Muffles footstep audio while walking and sprinting.' },
  { id: 'tactician', name: 'Tactician', slot: 3, description: 'Deploy with +1 additional lethal and tactical grenade.' },
  { id: 'hardline', name: 'Hardline', slot: 3, description: 'Boosts match score earned per elimination by 25%.' },
];

export const OPERATOR_ABILITIES: OperatorAbilityDef[] = [
  { id: 'adrenaline', name: 'Adrenaline Rush', cooldown: 28, duration: 7, description: 'Boosts movement speed, reload pace, and immediately heals +40 HP.' },
  { id: 'armor_surge', name: 'Kinetic Plate', cooldown: 32, duration: 9, description: 'Deploys ballistic over-shield granting +60 tactical armor.' },
  { id: 'recon_pulse', name: 'Radar Sweep', cooldown: 26, duration: 6, description: 'Reveals nearby hostile positions across the minimap.' },
  { id: 'ghost_step', name: 'Shadow Cloak', cooldown: 30, duration: 6, description: 'Reduces enemy bot detection accuracy and silences movement.' },
];

export const BR_CLASSES: Array<{ id: BRClassId; name: string; perk: string }> = [
  { id: 'vanguard', name: 'Vanguard', perk: '+25 starting armor plates' },
  { id: 'recon', name: 'Recon', perk: 'Extended radar sweep radius' },
  { id: 'medic', name: 'Medic', perk: 'Starts with +2 medkits & faster heal' },
  { id: 'ghost', name: 'Ghost', perk: 'Quieter drop & stealth crouch speed' },
];

export const MAPS: MapDef[] = [
  {
    id: 'ironworks',
    name: 'Ironworks',
    subtitle: 'Industrial Military Complex',
    biome: 'Golden Dusk',
    description: 'Twin steel warehouses, elevated catwalks, stacked shipping containers, and a central loading yard.',
    image: '/src/assets/images/map_ironworks_1797800695444.jpg',
    sizeLabel: 'Medium · 120m',
    modes: ['tdm', 'frontline', 'domination', 'hardpoint', 'snd', 'ffa', 'br', 'training'],
    skyColor: 0x3b4452,
    fogColor: 0x7b6a58,
    fogDensity: 0.0085,
    sunColor: 0xffd093,
    sunIntensity: 2.3,
    hemiSky: 0x9ab3cf,
    hemiGround: 0x5c4738,
    hemiIntensity: 1.05,
  },
  {
    id: 'red_harbor',
    name: 'Red Harbor',
    subtitle: 'Coastal Military Dockyard',
    biome: 'Overcast Dawn',
    description: 'Concrete piers flanked by docked patrol craft, steel gantries, cargo stacks, and warehouse bays.',
    image: '/src/assets/images/map_red_harbor_1797800695374.jpg',
    sizeLabel: 'Medium · 130m',
    modes: ['tdm', 'frontline', 'domination', 'hardpoint', 'snd', 'ffa', 'br'],
    skyColor: 0x627386,
    fogColor: 0x7c8d9e,
    fogDensity: 0.0078,
    sunColor: 0xe6f0fa,
    sunIntensity: 1.9,
    hemiSky: 0xb7cde0,
    hemiGround: 0x45515c,
    hemiIntensity: 1.2,
  },
  {
    id: 'blackwood',
    name: 'Blackwood',
    subtitle: 'Abandoned Forest Base',
    biome: 'Misty Morning',
    description: 'Guard towers, timber barracks, sandbag bunkers, and dense pine tree concealment lines.',
    image: '/src/assets/images/map_blackwood_1797800695094.jpg',
    sizeLabel: 'Large · 140m',
    modes: ['tdm', 'frontline', 'domination', 'hardpoint', 'snd', 'ffa', 'br', 'training'],
    skyColor: 0x8ea09c,
    fogColor: 0x9aa8a1,
    fogDensity: 0.0105,
    sunColor: 0xf4f0dd,
    sunIntensity: 1.85,
    hemiSky: 0xc9d6d0,
    hemiGround: 0x3b4432,
    hemiIntensity: 1.25,
  },
  {
    id: 'citadel',
    name: 'Citadel',
    subtitle: 'Urban Combat Zone',
    biome: 'Amber Sunset',
    description: 'Brutalist mid-rise interiors, open courtyard plaza, armored barricades, and rooftop flank angles.',
    image: '/src/assets/images/map_citadel_1797800697847.jpg',
    sizeLabel: 'Medium · 125m',
    modes: ['tdm', 'frontline', 'domination', 'hardpoint', 'snd', 'ffa', 'br'],
    skyColor: 0xc99364,
    fogColor: 0xc4956a,
    fogDensity: 0.0075,
    sunColor: 0xffc378,
    sunIntensity: 2.5,
    hemiSky: 0xffe1b5,
    hemiGround: 0x5d4b3c,
    hemiIntensity: 1.1,
  },
];

export const GAME_MODES: GameModeDef[] = [
  { id: 'tdm', name: 'Team Deathmatch', shortName: 'TDM', description: 'Two 5-operator squads clash with rotating spawns. First team to target kills wins.', scoreLimit: 30, durationSec: 300, teamBased: true, supportsRespawn: true, botCount: 9 },
  { id: 'frontline', name: 'Frontline', shortName: 'FRONTLINE', description: 'Classic squad firefights launching from protected team starting zones.', scoreLimit: 30, durationSec: 300, teamBased: true, supportsRespawn: true, botCount: 9 },
  { id: 'domination', name: 'Domination', shortName: 'DOM', description: 'Capture and hold flags A, B, and C to rack up team control points.', scoreLimit: 100, durationSec: 360, teamBased: true, supportsRespawn: true, botCount: 9 },
  { id: 'hardpoint', name: 'Hardpoint', shortName: 'HARDPOINT', description: 'Fight over a rotating tactical zone that shifts across the map every 35 seconds.', scoreLimit: 90, durationSec: 360, teamBased: true, supportsRespawn: true, botCount: 9 },
  { id: 'snd', name: 'Search & Destroy', shortName: 'S&D', description: 'Single life per round. Attackers plant the charge at A or B; defenders disarm or eliminate.', scoreLimit: 4, durationSec: 120, teamBased: true, supportsRespawn: false, botCount: 7 },
  { id: 'ffa', name: 'Free for All', shortName: 'FFA', description: 'Every operator for themselves. Rack up eliminations fastest to claim first place.', scoreLimit: 15, durationSec: 240, teamBased: false, supportsRespawn: true, botCount: 7 },
  { id: 'br', name: 'Battle Royale', shortName: 'BR', description: 'Parachute drop, loot tiered crates, drive armor, outlast the shrinking crimson gas zone.', scoreLimit: 1, durationSec: 420, teamBased: false, supportsRespawn: false, botCount: 11 },
  { id: 'training', name: 'Training Range', shortName: 'TRAINING', description: 'Test weapons, Gunsmith attachments, recoil patterns, grenades, doors, and vehicles freely.', scoreLimit: 999, durationSec: 999, teamBased: true, supportsRespawn: true, botCount: 4 },
];

export const INITIAL_MISSIONS: MissionItem[] = [
  { id: 'm_kills', title: 'First Blood', description: 'Score 10 eliminations in any match mode.', metric: 'kills', target: 10, progress: 0, rewardCredits: 450, rewardXp: 300, claimed: false },
  { id: 'm_headshots', title: 'Surgical Precision', description: 'Land 4 headshots across Multiplayer or BR.', metric: 'headshots', target: 4, progress: 0, rewardCredits: 600, rewardXp: 420, claimed: false },
  { id: 'm_matches', title: 'Deployment Ready', description: 'Complete 2 matches.', metric: 'matches', target: 2, progress: 0, rewardCredits: 350, rewardXp: 250, claimed: false },
  { id: 'm_grenades', title: 'Blast Radius', description: 'Eliminate 2 enemies with fragmentation grenades.', metric: 'grenades', target: 2, progress: 0, rewardCredits: 500, rewardXp: 360, claimed: false },
  { id: 'm_wins', title: 'Hold The Line', description: 'Win 1 match in any competitive mode.', metric: 'wins', target: 1, progress: 0, rewardCredits: 700, rewardXp: 500, claimed: false },
];

export const DAILY_REWARDS = [
  { day: 1, label: '300 Credits', credits: 300, xp: 100 },
  { day: 2, label: '450 Credits', credits: 450, xp: 150 },
  { day: 3, label: '600 Credits', credits: 600, xp: 200 },
  { day: 4, label: 'Olive Skin + 250', credits: 250, xp: 220, skinId: 'olive_tac' },
  { day: 5, label: '800 Credits', credits: 800, xp: 280 },
  { day: 6, label: '1000 Credits', credits: 1000, xp: 340 },
  { day: 7, label: 'Sovereign Gold', credits: 1200, xp: 500, skinId: 'gold_engraved' },
];

export const INITIAL_FRIENDS: FriendEntry[] = [
  { id: 'f1', name: 'IRON_KAI', rank: 'Elite IV', level: 24, status: 'Online', invited: false },
  { id: 'f2', name: 'SableVex', rank: 'Pro II', level: 31, status: 'In Lobby', invited: false },
  { id: 'f3', name: 'R0gueWolf', rank: 'Veteran I', level: 18, status: 'In Match', invited: false },
  { id: 'f4', name: 'Mina_Ops', rank: 'Master I', level: 42, status: 'Online', invited: false },
  { id: 'f5', name: 'DuskBreaker', rank: 'Rookie III', level: 11, status: 'Offline', invited: false },
];

export const RANK_TIERS = [
  { name: 'Rookie I', min: 0 },
  { name: 'Rookie II', min: 200 },
  { name: 'Veteran I', min: 450 },
  { name: 'Veteran II', min: 750 },
  { name: 'Elite I', min: 1100 },
  { name: 'Elite II', min: 1500 },
  { name: 'Pro I', min: 2000 },
  { name: 'Master I', min: 2600 },
  { name: 'Grandmaster', min: 3400 },
  { name: 'Legendary', min: 4400 },
];

export function getRankLabel(points: number): string {
  let label = RANK_TIERS[0].name;
  for (const tier of RANK_TIERS) {
    if (points >= tier.min) label = tier.name;
  }
  return label;
}

export function getWeaponById(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export function getOperatorById(id: string): OperatorDef {
  return OPERATORS.find((o) => o.id === id) || OPERATORS[0];
}

export function getAttachmentById(id: string): AttachmentDef {
  return ATTACHMENTS.find((a) => a.id === id) || ATTACHMENTS[0];
}

export function getSkinById(id: string): WeaponSkinDef {
  return WEAPON_SKINS.find((s) => s.id === id) || WEAPON_SKINS[0];
}

export function getGrenadeById(id: string): GrenadeDef {
  return GRENADES.find((g) => g.id === id) || GRENADES[0];
}

export function getMapById(id: string): MapDef {
  return MAPS.find((m) => m.id === id) || MAPS[0];
}

export function getGameModeById(id: string): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) || GAME_MODES[0];
}

export function getAbilityById(id: string): OperatorAbilityDef {
  return OPERATOR_ABILITIES.find((a) => a.id === id) || OPERATOR_ABILITIES[0];
}

export function computeWeaponSpec(weaponId: string, config?: GunsmithConfig): ComputedWeaponSpec {
  const def = getWeaponById(weaponId);
  const cfg: GunsmithConfig = config || { ...DEFAULT_GUNSMITH };
  if (def.category === 'SNIPER' && cfg.optic === 'optic_reddot') {
    cfg.optic = 'optic_sniper';
  }
  const slots = [cfg.optic, cfg.barrel, cfg.muzzle, cfg.grip, cfg.stock, cfg.magazine];
  const stats = { ...def.stats };
  let magSize = def.magSize;
  let recoilMult = 1;
  let spreadMult = 1;
  let reloadMult = 1;
  let adsTimeMult = 1;
  let suppressed = false;
  let adsFov = def.adsFov;
  let scopeType: ComputedWeaponSpec['scopeType'] = def.category === 'SNIPER' ? 'sniper' : 'iron';

  for (const attId of slots) {
    const att = getAttachmentById(attId);
    if (!att) continue;
    if (att.statMods.damage) stats.damage += att.statMods.damage;
    if (att.statMods.fireRate) stats.fireRate += att.statMods.fireRate;
    if (att.statMods.accuracy) stats.accuracy += att.statMods.accuracy;
    if (att.statMods.mobility) stats.mobility += att.statMods.mobility;
    if (att.statMods.range) stats.range += att.statMods.range;
    if (att.statMods.control) stats.control += att.statMods.control;
    if (att.magDelta && def.slot !== 'melee') magSize = Math.max(4, magSize + att.magDelta);
    if (att.recoilMult) recoilMult *= att.recoilMult;
    if (att.spreadMult) spreadMult *= att.spreadMult;
    if (att.reloadMult) reloadMult *= att.reloadMult;
    if (att.adsTimeMult) adsTimeMult *= att.adsTimeMult;
    if (att.suppressed) suppressed = true;
    if (att.adsFovOverride) adsFov = Math.min(def.adsFov, att.adsFovOverride);
    if (att.scopeType) scopeType = att.scopeType;
  }

  stats.damage = Math.max(5, Math.min(100, stats.damage));
  stats.accuracy = Math.max(5, Math.min(100, stats.accuracy));
  stats.mobility = Math.max(15, Math.min(100, stats.mobility));
  stats.range = Math.max(5, Math.min(100, stats.range));
  stats.control = Math.max(10, Math.min(100, stats.control));

  return {
    def,
    config: cfg,
    stats,
    magSize,
    reserveMax: def.slot === 'melee' ? 0 : Math.max(def.reserveMax, magSize * 4),
    reloadTime: def.reloadTime * reloadMult,
    adsTime: Math.max(0.08, def.adsTime * adsTimeMult),
    adsFov,
    hipSpread: def.hipSpread * spreadMult,
    adsSpread: def.adsSpread * spreadMult,
    recoilVert: def.recoilVert * recoilMult,
    recoilHoriz: def.recoilHoriz * recoilMult,
    suppressed,
    scopeType: def.category === 'MELEE' ? 'iron' : scopeType,
  };
}
