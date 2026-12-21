import * as THREE from 'three';
import { tacticalAudio } from '../audio';
import {
  computeWeaponSpec,
  getAbilityById,
  getGameModeById,
  getGrenadeById,
  getMapById,
  getOperatorById,
  OPERATORS,
} from '../data';
import {
  ComputedWeaponSpec,
  GameSettings,
  GrenadeType,
  GunsmithConfig,
  HudSnapshot,
  KillFeedEntry,
  LoadoutData,
  MatchConfig,
  MatchResultPayload,
  ObjectiveState,
  OperatorCustomization,
  PerspectiveMode,
  ScoreboardEntry,
  VehicleType,
} from '../types';
import { buildCombatMap, BuiltMap } from './maps';
import {
  afterSoftwareDraw,
  applyStudioEnvironment,
  createMaterialLibrary,
  getBloodPoolTexture,
  getBloodSplatterTextures,
  getScorchTexture,
  getSmokeTexture,
  isSoftwareGl,
  MaterialLibrary,
} from './materials';
import {
  buildArmoredVehicle,
  buildBattleTank,
  buildBikeCockpit,
  buildCargoPlane,
  buildDirtBike,
  buildFirstPersonRig,
  buildGrenadeModel,
  buildOperatorModel,
  buildParachuteCanopy,
  buildVehicleBeacon,
  OperatorAnimState,
  OperatorRig,
  updateOperatorAnimation,
} from './models';
import { machLan, triggerHaptic } from '../mach';

export interface CombatLaunchOptions {
  operatorId: string;
  operatorCustomization?: OperatorCustomization;
  loadout: LoadoutData;
  gunsmith: Record<string, GunsmithConfig>;
  matchConfig: MatchConfig;
  settings: GameSettings;
  playerName: string;
}

interface BotEntity {
  id: string;
  name: string;
  team: 'alpha' | 'bravo';
  rig: OperatorRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  burstTimer: number;
  strafeDir: number;
  strafeTimer: number;
  waypoint: THREE.Vector3;
  hitFlashTimer: number;
  blindTimer: number;
  stunTimer: number;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  animState: OperatorAnimState;
  weaponDmg: number;
  weaponName: string;
  weaponCategory: ComputedWeaponSpec['def']['category'];
  female?: boolean;
  isMovingTarget?: boolean;
  targetBaseX?: number;
  targetPhase?: number;
}

interface LiveGrenade {
  type: GrenadeType;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  ownerId: string;
  ownerTeam: 'alpha' | 'bravo';
}

interface SmokeCloud {
  group: THREE.Group;
  pos: THREE.Vector3;
  radius: number;
  life: number;
  maxLife: number;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  grow: number;
}

interface BulletTracer {
  line: THREE.Line;
  life: number;
}

interface VehicleEntity {
  id: string;
  type: VehicleType;
  name: string;
  group: THREE.Group;
  wheels: THREE.Object3D[];
  beacon: THREE.Group;
  turret?: THREE.Group;
  barrel?: THREE.Group;
  muzzlePoint?: THREE.Object3D;
  cannonCooldown: number;
  barrelRecoil: number;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  rotY: number;
  spawnRotY: number;
  speed: number;
  maxSpeed: number;
  turnRate: number;
  radius: number;
  health: number;
  maxHealth: number;
  destroyed: boolean;
  respawnTimer: number;
  smokeAccum: number;
  steerVisual: number;
  hitMeshes: THREE.Object3D[];
  origColors: Map<THREE.MeshStandardMaterial, number>;
  occupiedByPlayer: boolean;
}

interface DebrisPiece {
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  bounced: boolean;
}

interface BloodPool {
  mesh: THREE.Mesh;
  targetScale: number;
  scale: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

// Reusable scratch math objects (zero GC churn inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const BOT_NAMES = [
  'Kilo-7', 'Vesper', 'Ghostline', 'Sledge', 'Nyx', 'Talon', 'Rook', 'Cipher', 'Warden', 'Vector', 'Bramble', 'Stryker',
];

export class CombatEngine {
  private container: HTMLElement;
  private options: CombatLaunchOptions;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchEnd: (result: MatchResultPayload) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private mats: MaterialLibrary;
  private map: BuiltMap;

  private playerRig: OperatorRig;
  private fpRig: ReturnType<typeof buildFirstPersonRig> | null = null;
  private bikeCockpit: ReturnType<typeof buildBikeCockpit> | null = null;
  private remoteRig: OperatorRig | null = null;
  private remoteTargetPos = new THREE.Vector3();
  private remoteYaw = 0;
  private remoteHealth = 100;
  private remotePttActive = false;
  private unsubLanState: (() => void) | null = null;
  private unsubLanPacket: (() => void) | null = null;
  private debris: DebrisPiece[] = [];
  private raycaster = new THREE.Raycaster();

  // Player state
  private perspective: PerspectiveMode;
  private phase: HudSnapshot['phase'] = 'active';
  private playerPos = new THREE.Vector3(0, 0, 38);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private grounded = true;
  private stance: 'stand' | 'crouch' | 'prone' = 'stand';
  private currentEyeHeight = 1.65;
  private isSprinting = false;
  private isSliding = false;
  private slideTimer = 0;
  private health = 100;
  private maxHealth = 100;
  private armor = 50;
  private maxArmor = 100;
  private medkits = 1;
  private respawnTimer = 0;
  private killedBy = '';
  private timeSinceHit = 10;
  private footstepAccum = 0;
  private altitude = 0;
  private parachuteOpen = false;
  private parachuteGroup: THREE.Group | null = null;
  private cargoPlane: { group: THREE.Group; propellers: THREE.Object3D[] } | null = null;
  private planeProgress = 0;
  private planeStart = new THREE.Vector3();
  private planeEnd = new THREE.Vector3();
  private inVehicle: VehicleEntity | null = null;
  private playerVoicePitch = 1.0;

  // Weapons & inventory
  private slots: Record<'primary' | 'secondary' | 'melee', { spec: ComputedWeaponSpec; ammo: number; reserve: number }>;
  private activeSlot: 'primary' | 'secondary' | 'melee' = 'primary';
  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstDelayTimer = 0;
  private semiLocked = false;
  private isReloading = false;
  private reloadTimer = 0;
  private isAds = false;
  private adsAmount = 0;
  private recoilKickZ = 0;
  private recoilPitchAccum = 0;
  private muzzleFlashTimer = 0;
  private meleeAnimTimer = 0;
  private weaponBobTime = 0;
  private switchAnim = 0;
  private minigunSpinSpeed = 0;

  // Grenades
  private grenadeCounts: Record<GrenadeType, number>;
  private selectedGrenade: GrenadeType;
  private isCookingGrenade = false;
  private grenadeCookTime = 0;
  private trajectoryLine: THREE.Line;

  // Ability
  private abilityCooldown = 0;
  private abilityActiveTimer = 0;

  // Match stats & scoring
  private kills = 0;
  private deaths = 0;
  private assists = 0;
  private headshots = 0;
  private grenadeKills = 0;
  private captures = 0;
  private score = 0;
  private alphaScore = 0;
  private bravoScore = 0;
  private scoreLimit = 30;
  private timeRemaining = 300;
  private roundNumber = 1;
  private roundStatusText = '';
  private bombPlanted = false;
  private bombTimer = 0;
  private bombSiteLabel = 'A';
  private hardpointIndex = 0;
  private hardpointTimer = 35;
  private safeZoneRadius = 90;
  private safeZoneTargetRadius = 46;
  private safeZoneCenterX = 0;
  private safeZoneCenterZ = 0;
  private safeZoneMesh: THREE.Mesh;
  private inGasZone = false;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;

  // Feedback
  private hitMarker: HudSnapshot['hitMarker'] = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private bloodScreenAlpha = 0;
  private bloodHitId = 0;
  private damageAngle: number | null = null;
  private flashBlind = 0;
  private stunAmount = 0;
  private shakeIntensity = 0;
  private killFeed: KillFeedEntry[] = [];
  private objectives: ObjectiveState[] = [];
  private vehicles: VehicleEntity[] = [];
  private bots: BotEntity[] = [];
  private grenades: LiveGrenade[] = [];
  private smokes: SmokeCloud[] = [];
  private particles: ParticleBurst[] = [];
  private tracers: BulletTracer[] = [];
  private bloodDecals: THREE.Mesh[] = [];
  private bloodPools: BloodPool[] = [];
  private casings: ShellCasing[] = [];
  private decalGeo = new THREE.PlaneGeometry(1, 1);
  private casingGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.048, 6).rotateZ(Math.PI / 2);
  private casingMat = new THREE.MeshStandardMaterial({ color: 0xd4a64a, metalness: 0.9, roughness: 0.25 });

  // Input state (simultaneous keyboard/mouse + mobile touch)
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private touchFiring = false;
  private mouseFiring = false;
  private touchAds = false;
  private pointerLocked = false;
  private activeDragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;

  // Loop
  private disposed = false;
  private paused = false;
  private frameId = 0;
  private timerId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private ro: ResizeObserver;
  private matchFinished = false;
  private gyroHandler: ((e: DeviceOrientationEvent) => void) | null = null;
  private lastGyroBeta: number | null = null;
  private lastGyroGamma: number | null = null;

  constructor(
    container: HTMLElement,
    options: CombatLaunchOptions,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchEnd: (result: MatchResultPayload) => void
  ) {
    this.container = container;
    this.options = options;
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;

    const mapDef = getMapById(options.matchConfig.map);
    const modeDef = getGameModeById(options.matchConfig.mode);
    this.scoreLimit = options.matchConfig.scoreLimit || modeDef.scoreLimit;
    this.timeRemaining = modeDef.durationSec;
    this.perspective = options.matchConfig.mode === 'br'
      ? options.matchConfig.brPerspective
      : options.settings.defaultPerspective;

    // Renderer setup respecting software WebGL & user graphics settings
    const lowMode = options.settings.graphics === 'low';
    const veryHigh = options.settings.graphics === 'very_high';
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && options.settings.antiAliasing && !lowMode,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      isSoftwareGl ? 1 : lowMode ? 1 : Math.min(window.devicePixelRatio, veryHigh ? 2 : 1.6)
    );
    this.renderer.shadowMap.enabled = !isSoftwareGl && options.settings.shadows && !lowMode;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & lighting
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(mapDef.skyColor);
    this.scene.fog = new THREE.FogExp2(mapDef.fogColor, mapDef.fogDensity / Math.max(0.6, options.settings.viewDistance));
    this.envTex = applyStudioEnvironment(this.renderer, this.scene);

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 340 * options.settings.viewDistance);
    this.scene.add(this.camera);

    const hemi = new THREE.HemisphereLight(mapDef.hemiSky, mapDef.hemiGround, mapDef.hemiIntensity);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(mapDef.sunColor, mapDef.sunIntensity);
    sun.position.set(48, 72, 34);
    sun.castShadow = this.renderer.shadowMap.enabled;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 65;
    sun.shadow.camera.bottom = -65;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x88b4e6, 0.55);
    rim.position.set(-40, 24, -40);
    this.scene.add(rim);

    // Build material library & combat map
    this.mats = createMaterialLibrary(this.renderer);
    this.map = buildCombatMap(options.matchConfig.map, this.mats);
    this.scene.add(this.map.group);

    // Battle Royale crimson safe-zone cylinder wall
    this.safeZoneRadius = this.map.halfSize * 1.18;
    this.safeZoneTargetRadius = Math.max(18, this.map.halfSize * 0.42);
    this.safeZoneMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 48, 48, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xd92638,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.safeZoneMesh.visible = options.matchConfig.mode === 'br';
    this.safeZoneMesh.position.y = 24;
    this.scene.add(this.safeZoneMesh);

    // Grenade parabolic trajectory preview line
    const trajGeo = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 28 }, () => new THREE.Vector3())
    );
    this.trajectoryLine = new THREE.Line(
      trajGeo,
      new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })
    );
    this.trajectoryLine.visible = false;
    this.trajectoryLine.frustumCulled = false;
    this.scene.add(this.trajectoryLine);

    // Loadout weapon specs
    const l = options.loadout;
    const g = options.gunsmith;
    const pSpec = computeWeaponSpec(l.primaryId, g[l.primaryId]);
    const sSpec = computeWeaponSpec(l.secondaryId, g[l.secondaryId]);
    const mSpec = computeWeaponSpec(l.meleeId, g[l.meleeId]);
    this.slots = {
      primary: { spec: pSpec, ammo: pSpec.magSize, reserve: pSpec.reserveMax },
      secondary: { spec: sSpec, ammo: sSpec.magSize, reserve: sSpec.reserveMax },
      melee: { spec: mSpec, ammo: 1, reserve: 0 },
    };

    // Grenades
    const bonusGrenade = l.perk3 === 'tactician' ? 1 : 0;
    this.grenadeCounts = {
      frag: l.lethalId === 'frag' ? 2 + bonusGrenade : 1,
      flash: l.tacticalId === 'flash' ? 2 + bonusGrenade : 1,
      smoke: l.tacticalId === 'smoke' ? 2 + bonusGrenade : 1,
      stun: l.tacticalId === 'stun' ? 2 + bonusGrenade : 1,
    };
    this.selectedGrenade = l.lethalId;

    // BR class perks
    if (options.matchConfig.mode === 'br') {
      if (options.matchConfig.brClass === 'vanguard') this.armor = 75;
      if (options.matchConfig.brClass === 'medic') this.medkits = 3;
    }

    // Player 3D rig (visible in TPP) with full customization
    const opDef = getOperatorById(options.operatorId);
    this.playerVoicePitch = opDef.female ? 1.42 : 1.0;
    this.playerRig = buildOperatorModel(opDef, pSpec, 'alpha', options.operatorCustomization);
    this.scene.add(this.playerRig.root);

    // Tactical parachute canopy mounted to player rig (shown during BR descent)
    this.parachuteGroup = buildParachuteCanopy();
    this.parachuteGroup.visible = false;
    this.playerRig.root.add(this.parachuteGroup);

    // C-130 Cargo Plane for Battle Royale cinematic drop
    if (options.matchConfig.mode === 'br') {
      this.cargoPlane = buildCargoPlane();
      this.planeStart.set(-this.map.halfSize * 1.15, 58, this.map.halfSize * 1.15);
      this.planeEnd.set(this.map.halfSize * 1.15, 58, -this.map.halfSize * 1.15);
      this.cargoPlane.group.position.copy(this.planeStart);
      this.cargoPlane.group.lookAt(this.planeEnd);
      this.cargoPlane.group.rotateY(Math.PI); // model nose is along -Z
      this.scene.add(this.cargoPlane.group);
    }

    // Spawn player
    this.spawnPlayer(true);
    this.rebuildFirstPersonRig();

    // Multiple visible destructible vehicles (Dirt Bike, Armored MRAP, Battle Tank) with overhead beacons
    const collectVehMeshes = (root: THREE.Object3D) => {
      const hitMeshes: THREE.Object3D[] = [];
      const origColors = new Map<THREE.MeshStandardMaterial, number>();
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.userData.surface = 'metal';
          hitMeshes.push(o);
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && m.color && !origColors.has(m)) {
            origColors.set(m, m.color.getHex());
          }
        }
      });
      return { hitMeshes, origColors };
    };

    for (let i = 0; i < this.map.vehicleSpawns.length; i++) {
      const sp = this.map.vehicleSpawns[i];
      const beacon = buildVehicleBeacon(sp.type === 'tank' ? 0xd92638 : 0xe5a00d);
      if (sp.type === 'bike') {
        const v = buildDirtBike(this.mats);
        const meta = collectVehMeshes(v.group);
        v.group.position.set(sp.x, 0, sp.z);
        v.group.rotation.y = sp.rotY;
        beacon.position.y = 2.6;
        v.group.add(beacon);
        this.scene.add(v.group);
        this.vehicles.push({
          id: `veh_${i}`,
          type: 'bike',
          name: 'DIRT BIKE',
          group: v.group,
          wheels: v.wheels,
          beacon,
          cannonCooldown: 0,
          barrelRecoil: 0,
          pos: new THREE.Vector3(sp.x, 0, sp.z),
          spawnPos: new THREE.Vector3(sp.x, 0, sp.z),
          rotY: sp.rotY,
          spawnRotY: sp.rotY,
          speed: 0,
          maxSpeed: 28,
          turnRate: 2.8,
          radius: 1.05,
          health: 160,
          maxHealth: 160,
          destroyed: false,
          respawnTimer: 0,
          smokeAccum: 0,
          steerVisual: 0,
          hitMeshes: meta.hitMeshes,
          origColors: meta.origColors,
          occupiedByPlayer: false,
        });
      } else if (sp.type === 'tank') {
        const v = buildBattleTank(this.mats);
        const meta = collectVehMeshes(v.group);
        v.group.position.set(sp.x, 0, sp.z);
        v.group.rotation.y = sp.rotY;
        beacon.position.y = 3.8;
        v.group.add(beacon);
        this.scene.add(v.group);
        this.vehicles.push({
          id: `veh_${i}`,
          type: 'tank',
          name: 'BATTLE TANK',
          group: v.group,
          wheels: v.wheels,
          beacon,
          turret: v.turret,
          barrel: v.barrel,
          muzzlePoint: v.muzzlePoint,
          cannonCooldown: 0,
          barrelRecoil: 0,
          pos: new THREE.Vector3(sp.x, 0, sp.z),
          spawnPos: new THREE.Vector3(sp.x, 0, sp.z),
          rotY: sp.rotY,
          spawnRotY: sp.rotY,
          speed: 0,
          maxSpeed: 12.5,
          turnRate: 1.35,
          radius: 2.4,
          health: 520,
          maxHealth: 520,
          destroyed: false,
          respawnTimer: 0,
          smokeAccum: 0,
          steerVisual: 0,
          hitMeshes: meta.hitMeshes,
          origColors: meta.origColors,
          occupiedByPlayer: false,
        });
      } else {
        const v = buildArmoredVehicle(this.mats);
        const meta = collectVehMeshes(v.group);
        v.group.position.set(sp.x, 0, sp.z);
        v.group.rotation.y = sp.rotY;
        beacon.position.y = 3.8;
        v.group.add(beacon);
        this.scene.add(v.group);
        this.vehicles.push({
          id: `veh_${i}`,
          type: 'mrap',
          name: 'ARMORED MRAP',
          group: v.group,
          wheels: v.wheels,
          beacon,
          cannonCooldown: 0,
          barrelRecoil: 0,
          pos: new THREE.Vector3(sp.x, 0, sp.z),
          spawnPos: new THREE.Vector3(sp.x, 0, sp.z),
          rotY: sp.rotY,
          spawnRotY: sp.rotY,
          speed: 0,
          maxSpeed: 20,
          turnRate: 1.9,
          radius: 1.95,
          health: 260,
          maxHealth: 260,
          destroyed: false,
          respawnTimer: 0,
          smokeAccum: 0,
          steerVisual: 0,
          hitMeshes: meta.hitMeshes,
          origColors: meta.origColors,
          occupiedByPlayer: false,
        });
      }
    }

    // Build first-person dirt bike cockpit (mounted to camera, hidden when on foot)
    this.bikeCockpit = buildBikeCockpit(opDef, options.operatorCustomization);
    this.bikeCockpit.group.visible = false;
    this.camera.add(this.bikeCockpit.group);

    // Subscribe to Mach Wi-Fi LAN peer sync events (Co-Op or 1v1 Versus)
    if (machLan.connectedPeer) {
      const peerTeam: 'alpha' | 'bravo' = machLan.teamMode === 'coop' ? 'alpha' : 'bravo';
      const remoteOp = OPERATORS[peerTeam === 'alpha' ? 2 : 3];
      this.remoteRig = buildOperatorModel(remoteOp, pSpec, peerTeam);
      this.remoteRig.root.visible = false;
      this.scene.add(this.remoteRig.root);

      this.unsubLanState = machLan.onRemoteState((st) => {
        this.remoteTargetPos.set(st.x, st.y, st.z);
        this.remoteYaw = st.yaw;
        this.remoteHealth = st.hp;
        if (this.remoteRig) {
          this.remoteRig.root.visible = true;
          this.remoteRig.root.position.lerp(this.remoteTargetPos, 0.45);
          this.remoteRig.root.rotation.y = st.yaw;
          updateOperatorAnimation(
            this.remoteRig,
            st.hp <= 0 ? 'dead' : st.stance === 'crouch' ? 'crouch' : st.stance === 'prone' ? 'prone' : st.inVehicle ? 'drive' : 'run',
            this.elapsed,
            0.5,
            0.05
          );
        }
      });

      this.unsubLanPacket = machLan.onPacket((pkt) => {
        if (pkt.type === 'shot' && pkt.payload) {
          const sx = Number(pkt.payload.x || 0);
          const sy = Number(pkt.payload.y || 1.4);
          const sz = Number(pkt.payload.z || 0);
          const tx = Number(pkt.payload.tx || 0);
          const ty = Number(pkt.payload.ty || 1.4);
          const tz = Number(pkt.payload.tz || 0);
          this.spawnTracer(new THREE.Vector3(sx, sy, sz), new THREE.Vector3(tx, ty, tz), machLan.teamMode === 'coop' ? 0x38bdf8 : 0xff4d6d);
          tacticalAudio.playGunshot('AR', false, 0.45);
        } else if (pkt.type === 'hit_player' && machLan.teamMode === 'versus') {
          const dmg = Number(pkt.payload.dmg || 16);
          this.damagePlayer(dmg, this.remoteTargetPos, machLan.connectedPeer?.name || 'LAN RIVAL', false);
        }
      });
    }

    // Objectives
    this.initObjectives();

    // Spawn Bots
    this.spawnBots();

    // Resize handling
    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    this.ro = new ResizeObserver(handleResize);
    this.ro.observe(container);
    handleResize();

    this.bindEvents();
    this.setStatusBanner(modeDef.name.toUpperCase(), 2.2);

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private initObjectives(): void {
    const mode = this.options.matchConfig.mode;
    this.objectives = this.map.objectives.map((o, idx) => {
      let kind: ObjectiveState['kind'] = 'flag';
      let active = false;
      if (mode === 'domination') {
        kind = 'flag';
        active = true;
      } else if (mode === 'hardpoint') {
        kind = 'hardpoint';
        active = idx === 0;
      } else if (mode === 'snd') {
        kind = idx === 0 ? 'bomb_a' : 'bomb_b';
        active = idx < 2;
      }
      o.mesh.visible = active;
      return {
        id: o.id,
        label: o.label,
        x: o.x,
        z: o.z,
        owner: 'neutral',
        progress: 0,
        contested: false,
        active,
        kind,
      };
    });
  }

  private spawnBots(): void {
    const mode = this.options.matchConfig.mode;
    const modeDef = getGameModeById(mode);
    const isTeam = modeDef.teamBased && mode !== 'training';
    const isOneVsFour = isTeam && this.options.matchConfig.squadSize === '1v4';
    // Default 4v4 squad combat: 3 allied bots + player vs 4 enemy bots (or 1v4 hunt)
    const allyCount = isTeam ? (isOneVsFour ? 0 : 3) : 0;
    const enemyCount = mode === 'training' ? 5 : isTeam ? 4 : modeDef.botCount;
    const totalBots = allyCount + enemyCount;
    const diffMult = this.options.matchConfig.botDifficulty === 'elite' ? 1.3 : this.options.matchConfig.botDifficulty === 'recruit' ? 0.65 : 1.0;

    for (let i = 0; i < totalBots; i++) {
      const isAlpha = isTeam && i < allyCount;
      const team: 'alpha' | 'bravo' = isAlpha ? 'alpha' : 'bravo';
      const opDef = OPERATORS[(i + 1) % OPERATORS.length];
      const wId = i % 4 === 0 ? 'viper9x' : i % 4 === 1 ? 'bm47_ravager' : i % 4 === 2 ? 'krig12_ember' : 'breacher8';
      const wSpec = computeWeaponSpec(wId);
      const rig = buildOperatorModel(opDef, wSpec, team);
      const spawnPool = team === 'alpha' ? this.map.alphaSpawns : this.map.bravoSpawns;
      const sp = mode === 'br' || mode === 'ffa'
        ? this.map.ffaSpawns[i % this.map.ffaSpawns.length]
        : spawnPool[i % spawnPool.length];
      const x = mode === 'training' ? -12 + i * 6 : sp.x + (Math.random() - 0.5) * 4;
      const z = mode === 'training' ? 6 - (i % 2) * 14 : sp.z + (Math.random() - 0.5) * 4;
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);

      const bot: BotEntity = {
        id: `bot_${i}`,
        name: mode === 'training' ? `Target-${i + 1}` : BOT_NAMES[i % BOT_NAMES.length],
        team,
        rig,
        pos: new THREE.Vector3(x, 0, z),
        vel: new THREE.Vector3(),
        yaw: team === 'bravo' ? Math.PI : 0,
        health: 100,
        maxHealth: 100,
        alive: true,
        respawnTimer: 0,
        fireCooldown: 0.6 + Math.random() * 0.8,
        burstTimer: 0,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1.5,
        waypoint: this.pickRandomWaypoint(),
        hitFlashTimer: 0,
        blindTimer: 0,
        stunTimer: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        score: 0,
        animState: 'idle',
        weaponDmg: (wSpec.def.stats.damage * 0.22) * diffMult,
        weaponName: wSpec.def.name,
        weaponCategory: wSpec.def.category,
        female: opDef.female,
        isMovingTarget: mode === 'training' && i % 2 === 1,
        targetBaseX: x,
        targetPhase: i * 1.3,
      };
      this.bots.push(bot);
    }
  }

  private pickRandomWaypoint(): THREE.Vector3 {
    const hs = this.map.halfSize - 8;
    return new THREE.Vector3((Math.random() - 0.5) * hs * 1.7, 0, (Math.random() - 0.5) * hs * 1.7);
  }

  private spawnPlayer(initial = false): void {
    const mode = this.options.matchConfig.mode;
    const spList = mode === 'ffa' || mode === 'br' ? this.map.ffaSpawns : this.map.alphaSpawns;
    const sp = spList[Math.floor(Math.random() * spList.length)];
    this.playerPos.set(sp.x, 0, sp.z);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.stance = 'stand';
    this.health = this.maxHealth;
    this.armor = mode === 'br' && this.options.matchConfig.brClass === 'vanguard' ? 75 : mode === 'br' ? 50 : 25;
    this.isReloading = false;
    this.inVehicle = null;
    this.flashBlind = 0;
    this.stunAmount = 0;
    this.damageFlash = 0;

    // Refill magazines on respawn
    this.slots.primary.ammo = this.slots.primary.spec.magSize;
    this.slots.primary.reserve = this.slots.primary.spec.reserveMax;
    this.slots.secondary.ammo = this.slots.secondary.spec.magSize;
    this.slots.secondary.reserve = this.slots.secondary.spec.reserveMax;

    if (initial && mode === 'br' && this.cargoPlane) {
      this.phase = 'plane';
      this.planeProgress = 0.1;
      this.altitude = 58;
      this.parachuteOpen = false;
      if (this.parachuteGroup) this.parachuteGroup.visible = false;
      this.playerPos.copy(this.planeStart).lerp(this.planeEnd, this.planeProgress);
      this.setStatusBanner('IN C-130 DROP PLANE — PRESS SPACE TO JUMP', 4.0);
      tacticalAudio.startPlaneRoar();
    } else {
      this.phase = 'active';
      this.altitude = 0;
      this.parachuteOpen = false;
      if (this.parachuteGroup) this.parachuteGroup.visible = false;
    }
  }

  private rebuildFirstPersonRig(): void {
    if (this.fpRig) {
      this.camera.remove(this.fpRig.root);
      this.fpRig = null;
    }
    const op = getOperatorById(this.options.operatorId);
    const cur = this.slots[this.activeSlot];
    this.fpRig = buildFirstPersonRig(op, cur.spec, this.options.operatorCustomization);
    this.fpRig.root.position.set(0.24, -0.22, -0.44);
    this.fpRig.root.visible = this.perspective === 'fpp' && !this.inVehicle;
    this.camera.add(this.fpRig.root);
    this.playerRig.setWeapon(cur.spec);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('pointerdown', this.handleCanvasPointerDown);
    dom.addEventListener('pointermove', this.handleCanvasPointerMove);
    dom.addEventListener('pointerup', this.handleCanvasPointerUp);
    dom.addEventListener('pointercancel', this.handleCanvasPointerUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);

    if (this.options.settings.gyroEnabled && typeof window.DeviceOrientationEvent !== 'undefined') {
      this.gyroHandler = (e: DeviceOrientationEvent) => {
        if (this.paused || this.phase !== 'active') return;
        if (e.beta === null || e.gamma === null) return;
        if (this.lastGyroBeta !== null && this.lastGyroGamma !== null) {
          const dBeta = e.beta - this.lastGyroBeta;
          const dGamma = e.gamma - this.lastGyroGamma;
          if (Math.abs(dBeta) < 8 && Math.abs(dGamma) < 8) {
            this.applyLookDelta(-dGamma * 0.004, dBeta * 0.004);
          }
        }
        this.lastGyroBeta = e.beta;
        this.lastGyroGamma = e.gamma;
      };
      window.addEventListener('deviceorientation', this.gyroHandler);
    }
  }

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();
  private handleContextLost = (e: Event) => e.preventDefault();

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private handleMouseDown = (e: MouseEvent) => {
    tacticalAudio.unlock();
    if (this.paused || this.phase !== 'active') return;
    if (e.button === 0) {
      this.mouseFiring = true;
      if (this.isCookingGrenade) {
        this.throwGrenade();
      }
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseFiring = false;
      this.semiLocked = false;
    } else if (e.button === 2) {
      this.isAds = false;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked || this.paused) return;
    this.applyLookDelta(e.movementX, e.movementY);
  };

  private handleCanvasPointerDown = (e: PointerEvent) => {
    if (this.pointerLocked || this.paused) return;
    this.activeDragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private handleCanvasPointerMove = (e: PointerEvent) => {
    if (this.pointerLocked || e.pointerId !== this.activeDragPointerId) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.applyLookDelta(dx * 1.45, dy * 1.45);
  };

  private handleCanvasPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.activeDragPointerId) {
      this.activeDragPointerId = null;
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (this.paused) return;
    switch (e.code) {
      case 'KeyR':
        this.triggerReload();
        break;
      case 'KeyC':
        this.toggleCrouch();
        break;
      case 'KeyZ':
        this.toggleProne();
        break;
      case 'Space':
        this.triggerJump();
        break;
      case 'Digit1':
        this.switchSlot('primary');
        break;
      case 'Digit2':
        this.switchSlot('secondary');
        break;
      case 'Digit3':
        this.switchSlot('melee');
        break;
      case 'KeyG':
        if (!this.isCookingGrenade) this.startGrenadeCook();
        break;
      case 'KeyE':
        this.triggerInteract();
        break;
      case 'KeyF':
        this.triggerMeleeQuick();
        break;
      case 'KeyQ':
        this.triggerAbility();
        break;
      case 'KeyV':
        this.togglePerspective();
        break;
      case 'KeyH':
        this.useMedkit();
        break;
      case 'KeyL':
        this.requestPointerLock();
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyG' && this.isCookingGrenade) {
      this.throwGrenade();
    }
  };

  // --- PUBLIC CONTROLS API (used by mobile HUD) ---

  public requestPointerLock(): void {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore inside restricted iframe
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.mouseFiring = false;
      this.touchFiring = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public applyLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'active' && this.phase !== 'deploying' && this.phase !== 'freefall' && this.phase !== 'plane') return;
    const baseSens = 0.0028 * this.options.settings.sensitivity;
    const mult = this.isAds ? this.options.settings.adsSensitivity : 1.0;
    const stunMult = this.stunAmount > 0 ? 0.42 : 1.0;
    this.playerYaw -= dx * baseSens * mult * stunMult;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * baseSens * mult * stunMult, -1.35, 1.35);
  }

  public setTouchFire(firing: boolean): void {
    tacticalAudio.unlock();
    this.touchFiring = firing;
    if (!firing) this.semiLocked = false;
  }

  public setTouchAds(ads: boolean): void {
    this.touchAds = ads;
    this.isAds = ads;
  }

  public setTouchSprint(sprint: boolean): void {
    this.touchSprint = sprint;
  }

  public togglePerspective(): void {
    this.perspective = this.perspective === 'fpp' ? 'tpp' : 'fpp';
    if (this.fpRig) this.fpRig.root.visible = this.perspective === 'fpp' && !this.inVehicle;
    tacticalAudio.playUiClick();
  }

  public toggleCrouch(): void {
    if (this.inVehicle) return;
    if (this.isSprinting && this.grounded && this.stance === 'stand') {
      // Tactical slide!
      this.isSliding = true;
      this.slideTimer = 0.55;
      this.stance = 'crouch';
      return;
    }
    this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
  }

  public toggleProne(): void {
    if (this.inVehicle) return;
    this.stance = this.stance === 'prone' ? 'stand' : 'prone';
  }

  public triggerJump(): void {
    if (this.phase === 'plane') {
      this.phase = 'freefall';
      this.altitude = this.playerPos.y;
      tacticalAudio.stopPlaneRoar();
      tacticalAudio.startWindRush();
      tacticalAudio.playGrunt('jump', this.playerVoicePitch, 0.9);
      this.setStatusBanner('FREEFALL — SPACE TO OPEN CHUTE', 2.2);
      return;
    }
    if (this.phase === 'freefall') {
      this.openParachute();
      return;
    }
    if (this.inVehicle || this.phase !== 'active') return;
    if (this.stance !== 'stand') {
      this.stance = 'stand';
      return;
    }
    if (this.grounded) {
      this.playerVel.y = 7.4;
      this.grounded = false;
      tacticalAudio.playGrunt('jump', this.playerVoicePitch, 0.55);
      // Check low vault obstacle ahead
      const fx = -Math.sin(this.playerYaw);
      const fz = -Math.cos(this.playerYaw);
      const checkX = this.playerPos.x + fx * 1.4;
      const checkZ = this.playerPos.z + fz * 1.4;
      for (const col of this.map.colliders) {
        if (col.vaultable && checkX >= col.minX && checkX <= col.maxX && checkZ >= col.minZ && checkZ <= col.maxZ) {
          this.playerVel.y = 8.6;
          this.playerPos.x += fx * 0.65;
          this.playerPos.z += fz * 0.65;
          this.setStatusBanner('VAULT', 0.55);
          break;
        }
      }
    }
  }

  private openParachute(): void {
    if (this.parachuteOpen) return;
    this.phase = 'deploying';
    this.parachuteOpen = true;
    if (this.parachuteGroup) this.parachuteGroup.visible = true;
    tacticalAudio.playParachuteOpen();
    this.setStatusBanner('PARACHUTE DEPLOYED', 1.4);
  }

  public switchSlot(slot: 'primary' | 'secondary' | 'melee'): void {
    if (slot === this.activeSlot) return;
    this.activeSlot = slot;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isAds = false;
    this.touchAds = false;
    this.switchAnim = 1.0;
    this.rebuildFirstPersonRig();
    tacticalAudio.playUiClick();
  }

  public triggerReload(): void {
    const cur = this.slots[this.activeSlot];
    if (cur.spec.def.slot === 'melee' || this.isReloading) return;
    if (cur.ammo >= cur.spec.magSize || cur.reserve <= 0) return;
    this.isReloading = true;
    const quickMult = this.options.loadout.perk2 === 'quick_hands' ? 0.78 : 1.0;
    const adrMult = this.abilityActiveTimer > 0 && this.options.loadout.abilityId === 'adrenaline' ? 0.78 : 1.0;
    this.reloadTimer = cur.spec.reloadTime * quickMult * adrMult;
    tacticalAudio.playReload(this.reloadTimer);
  }

  public selectGrenade(type: GrenadeType): void {
    this.selectedGrenade = type;
    tacticalAudio.playUiClick();
  }

  public startGrenadeCook(): void {
    if (this.phase !== 'active' || this.inVehicle) return;
    if (this.grenadeCounts[this.selectedGrenade] <= 0) {
      this.setStatusBanner('NO GRENADES', 0.8);
      return;
    }
    this.isCookingGrenade = true;
    this.grenadeCookTime = 0;
    tacticalAudio.playUiClick();
  }

  public cancelGrenadeCook(): void {
    this.isCookingGrenade = false;
    this.grenadeCookTime = 0;
    this.trajectoryLine.visible = false;
  }

  public throwGrenade(): void {
    if (!this.isCookingGrenade) return;
    const type = this.selectedGrenade;
    this.isCookingGrenade = false;
    this.trajectoryLine.visible = false;
    if (this.grenadeCounts[type] <= 0) return;

    this.grenadeCounts[type] -= 1;
    const def = getGrenadeById(type);
    const mesh = buildGrenadeModel(type);
    const startPos = new THREE.Vector3(
      this.playerPos.x,
      this.playerPos.y + this.currentEyeHeight - 0.15,
      this.playerPos.z
    );
    _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    const dir = new THREE.Vector3(0, 0.24, -1).applyEuler(_euler).normalize();
    startPos.addScaledVector(dir, 0.85);
    const throwSpeed = 19.5;
    const vel = dir.multiplyScalar(throwSpeed).addScaledVector(this.playerVel, 0.35);

    mesh.position.copy(startPos);
    this.scene.add(mesh);

    this.grenades.push({
      type,
      mesh,
      pos: startPos,
      vel,
      fuse: Math.max(0.35, def.fuseTime - this.grenadeCookTime),
      ownerId: 'player',
      ownerTeam: 'alpha',
    });
    this.grenadeCookTime = 0;
    tacticalAudio.playGunshot('MELEE', false, 0.65);
  }

  public triggerMeleeQuick(): void {
    if (this.phase !== 'active' || this.meleeAnimTimer > 0) return;
    this.meleeAnimTimer = 0.34;
    const meleeDef = this.slots.melee.spec.def;
    tacticalAudio.playGunshot('MELEE', false, 0.95, meleeDef.id);
    tacticalAudio.playGrunt('melee', this.playerVoicePitch, 0.7);
    // Check forward cone
    const origin = new THREE.Vector3(this.playerPos.x, this.playerPos.y + this.currentEyeHeight, this.playerPos.z);
    _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(_euler);
    let hitAny = false;
    for (const bot of this.bots) {
      if (!bot.alive || (this.isTeamMode() && bot.team === 'alpha')) continue;
      const to = _v1.set(bot.pos.x - origin.x, bot.pos.y + 1.0 - origin.y, bot.pos.z - origin.z);
      const dist = to.length();
      if (dist < 3.6 && to.normalize().dot(fwd) > 0.45) {
        const hitPt = bot.pos.clone().add(new THREE.Vector3(0, 1.25, 0));
        this.spawnBloodGore(hitPt, fwd, true, true);
        this.triggerBloodScreen(0.65);
        this.damageBot(bot, 115, meleeDef.name, true, 'player', 'alpha', false);
        hitAny = true;
        break;
      }
    }
    if (hitAny) this.shakeIntensity = Math.max(this.shakeIntensity, 0.11);
  }

  public triggerAbility(): void {
    if (this.phase !== 'active' || this.abilityCooldown > 0) return;
    const ab = getAbilityById(this.options.loadout.abilityId);
    this.abilityCooldown = ab.cooldown;
    this.abilityActiveTimer = ab.duration;
    if (ab.id === 'adrenaline') {
      this.health = Math.min(this.maxHealth, this.health + 40);
    } else if (ab.id === 'armor_surge') {
      this.armor = Math.min(this.maxArmor, this.armor + 60);
    }
    this.setStatusBanner(ab.name.toUpperCase(), 1.8);
    tacticalAudio.playPickup();
  }

  public useMedkit(): void {
    if (this.phase !== 'active' || this.medkits <= 0 || this.health >= this.maxHealth) return;
    this.medkits -= 1;
    this.health = Math.min(this.maxHealth, this.health + 65);
    this.armor = Math.min(this.maxArmor, this.armor + 25);
    this.setStatusBanner('HEALED +65', 1.2);
    tacticalAudio.playPickup();
  }

  public triggerInteract(): void {
    if (this.phase !== 'active') return;
    if (this.inVehicle) {
      const exitOffset = this.inVehicle.type === 'bike' ? 1.8 : 3.1;
      this.inVehicle.occupiedByPlayer = false;
      this.inVehicle.beacon.visible = !this.inVehicle.destroyed;
      this.playerPos.set(this.inVehicle.pos.x + exitOffset, 0, this.inVehicle.pos.z);
      this.inVehicle = null;
      if (this.bikeCockpit) this.bikeCockpit.group.visible = false;
      tacticalAudio.stopVehicleEngine();
      if (this.fpRig) this.fpRig.root.visible = this.perspective === 'fpp';
      this.setStatusBanner('EXITED VEHICLE', 0.9);
      return;
    }

    // 1. Vehicles (Bike, MRAP, Battle Tank)
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      if (v.pos.distanceTo(this.playerPos) < 5.0) {
        v.occupiedByPlayer = true;
        v.beacon.visible = false;
        this.inVehicle = v;
        if (this.fpRig) this.fpRig.root.visible = v.type !== 'tank' && this.perspective === 'fpp';
        if (this.bikeCockpit) this.bikeCockpit.group.visible = v.type === 'bike' && this.perspective === 'fpp';
        tacticalAudio.startVehicleEngine(v.type);
        this.setStatusBanner(
          v.type === 'tank'
            ? '120MM READY · E EXIT'
            : `${v.name} · AIM TO FIRE · E EXIT`,
          2.0
        );
        tacticalAudio.playDoor();
        triggerHaptic('medium');
        return;
      }
    }

    // 2. Hinged Doors
    for (const d of this.map.doors) {
      if (d.center.distanceTo(this.playerPos) < 3.8) {
        d.isOpen = !d.isOpen;
        d.targetAngle = d.isOpen ? Math.PI * 0.56 : 0;
        tacticalAudio.playDoor();
        this.setStatusBanner(d.isOpen ? 'DOOR OPENED' : 'DOOR CLOSED', 0.7);
        return;
      }
    }

    // 3. Bomb plant/defuse in S&D
    if (this.options.matchConfig.mode === 'snd') {
      for (const obj of this.objectives) {
        if (!obj.active) continue;
        const dist = Math.hypot(this.playerPos.x - obj.x, this.playerPos.z - obj.z);
        if (dist < 4.8) {
          if (!this.bombPlanted) {
            this.bombPlanted = true;
            this.bombTimer = 30;
            this.bombSiteLabel = obj.label;
            this.setStatusBanner(`CHARGE PLANTED AT ${obj.label}`, 2.4);
            tacticalAudio.playPickup();
          } else {
            this.bombPlanted = false;
            this.alphaScore += 1;
            this.setStatusBanner(`CHARGE DEFUSED — ALPHA SCORES`, 2.4);
            this.resetSndRound();
          }
          return;
        }
      }
    }
  }

  private getActiveInteractPrompt(): string | null {
    if (this.inVehicle) return `EXIT ${this.inVehicle.name}`;
    for (const v of this.vehicles) {
      if (!v.destroyed && v.pos.distanceTo(this.playerPos) < 5.0) return `DRIVE ${v.name}`;
    }
    for (const d of this.map.doors) {
      if (d.center.distanceTo(this.playerPos) < 3.8) return d.isOpen ? 'CLOSE DOOR' : 'OPEN DOOR';
    }
    if (this.options.matchConfig.mode === 'snd') {
      for (const obj of this.objectives) {
        if (obj.active && Math.hypot(this.playerPos.x - obj.x, this.playerPos.z - obj.z) < 4.8) {
          return this.bombPlanted ? `DEFUSE CHARGE ${obj.label} (E)` : `PLANT CHARGE ${obj.label} (E)`;
        }
      }
    }
    return null;
  }

  private isTeamMode(): boolean {
    return getGameModeById(this.options.matchConfig.mode).teamBased;
  }

  private setStatusBanner(text: string, duration = 1.6): void {
    this.statusBanner = text;
    this.statusBannerTimer = duration;
  }

  // --- MAIN LOOP ---

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.fpsSamples += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    if (!this.paused && !this.matchFinished) {
      this.stepSimulation(dt);
    }

    this.renderCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (isSoftwareGl) {
      afterSoftwareDraw(this.renderer, this.tick, (id) => {
        this.timerId = id;
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepSimulation(dt: number): void {
    // Timers
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.bloodScreenAlpha = Math.max(0, this.bloodScreenAlpha - dt * 0.65);
    this.flashBlind = Math.max(0, this.flashBlind - dt * 0.42);
    this.stunAmount = Math.max(0, this.stunAmount - dt * 0.38);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
    this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    this.abilityActiveTimer = Math.max(0, this.abilityActiveTimer - dt);
    this.timeSinceHit += dt;
    this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
    this.switchAnim = Math.max(0, this.switchAnim - dt * 4.5);

    // Animate vehicles, damage smoke/fire plumes & wreck respawns
    for (const v of this.vehicles) {
      if (v.destroyed) {
        v.respawnTimer -= dt;
        v.smokeAccum += dt;
        if (v.smokeAccum > 0.25) {
          v.smokeAccum = 0;
          this.spawnImpactBurst(v.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.0, (Math.random() - 0.5) * 1.4)), 0x2a2d32, 1, 0.55);
        }
        if (v.respawnTimer <= 0) this.respawnVehicle(v);
        continue;
      }
      if (!v.occupiedByPlayer) {
        v.beacon.rotation.y += dt * 1.8;
        v.beacon.position.y = (v.type === 'bike' ? 2.6 : 3.8) + Math.sin(this.elapsed * 3.0 + v.pos.x) * 0.18;
      }
      const hpRatio = v.health / v.maxHealth;
      if (hpRatio < 0.48) {
        v.smokeAccum += dt;
        if (v.smokeAccum > (hpRatio < 0.24 ? 0.1 : 0.22)) {
          v.smokeAccum = 0;
          const col = hpRatio < 0.24 && Math.random() < 0.45 ? 0xff7b1a : 0x3b3f45;
          this.spawnImpactBurst(v.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.0, 1.35, (Math.random() - 0.5) * 1.0)), col, 1, hpRatio < 0.24 ? 0.42 : 0.3);
        }
      }
    }

    // Animate cargo plane flyover & propellers in BR
    if (this.cargoPlane) {
      this.cargoPlane.propellers.forEach((p) => {
        p.rotation.z += dt * 26;
      });
      if (this.phase === 'plane') {
        this.planeProgress += dt * 0.052;
        this.cargoPlane.group.position.lerpVectors(this.planeStart, this.planeEnd, Math.min(1, this.planeProgress));
        this.playerPos.copy(this.cargoPlane.group.position);
        this.altitude = this.playerPos.y;
        if (this.planeProgress >= 0.92) {
          this.triggerJump();
        }
      } else if (this.planeProgress < 1.35) {
        this.planeProgress += dt * 0.052;
        this.cargoPlane.group.position.lerpVectors(this.planeStart, this.planeEnd, this.planeProgress);
      } else {
        this.cargoPlane.group.visible = false;
      }
    }

    // Health regeneration (Field Medic perk shortens delay)
    const regenDelay = this.options.loadout.perk1 === 'fast_recover' ? 3.2 : 5.0;
    if (this.phase === 'active' && this.timeSinceHit > regenDelay && this.health < this.maxHealth && !this.inGasZone) {
      this.health = Math.min(this.maxHealth, this.health + 12 * dt);
    }

    // Match timer & modes
    if (this.options.matchConfig.mode !== 'training') {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.finishMatch();
        return;
      }
    }

    // Respawn countdown
    if (this.phase === 'dead') {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.spawnPlayer(false);
      }
    }

    // Player physics & movement
    if (this.phase === 'freefall' || this.phase === 'deploying') {
      this.stepParachute(dt);
    } else if (this.phase === 'active') {
      if (this.inVehicle) {
        this.stepVehicle(this.inVehicle, dt);
      } else {
        this.stepPlayerMovement(dt);
      }
      this.stepPlayerCombat(dt);
    }

    // Update doors
    for (const d of this.map.doors) {
      d.angle += (d.targetAngle - d.angle) * (1 - Math.exp(-10 * dt));
      d.pivot.rotation.y = d.angle;
    }

    // Update pickups
    this.stepPickups(dt);

    // Update objectives & BR safe zone
    this.stepModeRules(dt);

    // Update AI bots
    this.stepBots(dt);

    // Update grenades, smoke, particles, debris, tracers, blood pools, brass casings
    this.stepGrenades(dt);
    this.stepSmokes(dt);
    this.stepParticles(dt);
    this.stepDebris(dt);
    this.stepTracers(dt);
    this.stepBloodPools(dt);
    this.stepCasings(dt);

    // Sync local player state over Mach Wi-Fi LAN if paired
    if (machLan.connectedPeer) {
      machLan.sendPlayerState({
        name: this.options.playerName,
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.playerYaw,
        pitch: this.playerPitch,
        stance: this.stance,
        hp: Math.round(this.health),
        weaponId: this.slots[this.activeSlot].spec.def.id,
        firing: this.mouseFiring || this.touchFiring,
        inVehicle: Boolean(this.inVehicle),
        vehicleType: this.inVehicle?.type || null,
        teamMode: machLan.teamMode,
      });
    }

    // Update grenade trajectory preview
    if (this.isCookingGrenade && this.phase === 'active') {
      this.grenadeCookTime += dt;
      this.updateTrajectoryPreview();
      const gDef = getGrenadeById(this.selectedGrenade);
      if (this.grenadeCookTime >= gDef.fuseTime) {
        this.throwGrenade();
      }
    } else {
      this.trajectoryLine.visible = false;
    }
  }

  private stepParachute(dt: number): void {
    const moveZ = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.touchMove.y;
    const moveX = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.touchMove.x;
    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const horizSpeed = this.phase === 'freefall' ? 22 : 14;
    const descentRate = this.phase === 'freefall' ? 18.5 : 8.5;
    this.playerPos.x += (fwdX * moveZ + rightX * moveX) * horizSpeed * dt;
    this.playerPos.z += (fwdZ * moveZ + rightZ * moveX) * horizSpeed * dt;
    const hs = this.map.halfSize - 4;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -hs, hs);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -hs, hs);
    this.altitude = Math.max(0, this.altitude - descentRate * dt);
    this.playerPos.y = this.altitude;

    tacticalAudio.updateWindRush(this.phase === 'freefall' ? 0.95 : 0.35);

    // Auto-deploy parachute at 22m
    if (this.phase === 'freefall' && this.altitude <= 22) {
      this.openParachute();
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = true;
    updateOperatorAnimation(this.playerRig, this.phase === 'freefall' ? 'freefall' : 'parachute', this.elapsed, 1, dt);

    if (this.altitude <= 0) {
      this.phase = 'active';
      this.parachuteOpen = false;
      if (this.parachuteGroup) this.parachuteGroup.visible = false;
      tacticalAudio.stopWindRush();
      this.setStatusBanner('LOOT & SURVIVE', 1.8);
      tacticalAudio.playFootstep('dirt');
    }
  }

  private stepPlayerMovement(dt: number): void {
    const kForward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kStrafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const inFwd = THREE.MathUtils.clamp(kForward + this.touchMove.y, -1, 1);
    const inStrafe = THREE.MathUtils.clamp(kStrafe + this.touchMove.x, -1, 1);
    const hasMove = Math.abs(inFwd) > 0.05 || Math.abs(inStrafe) > 0.05;

    const wantSprint = (this.keys.has('ShiftLeft') || this.touchSprint) && inFwd > 0.25 && !this.isAds && this.stance === 'stand';
    this.isSprinting = wantSprint && hasMove;

    const curSpec = this.slots[this.activeSlot].spec;
    const mobilityMult = 0.78 + (curSpec.stats.mobility / 100) * 0.36;
    const perkSpeed = this.options.loadout.perk1 === 'lightweight' ? 1.12 : 1.0;
    const adrSpeed = this.abilityActiveTimer > 0 && this.options.loadout.abilityId === 'adrenaline' ? 1.24 : 1.0;
    const stunSlow = this.stunAmount > 0 ? 0.55 : 1.0;

    let speed = 6.2 * mobilityMult * perkSpeed * adrSpeed * stunSlow;
    if (this.isSliding) {
      this.slideTimer -= dt;
      speed *= 1.55;
      if (this.slideTimer <= 0) this.isSliding = false;
    } else if (this.isSprinting) speed *= 1.42;
    else if (this.isAds) speed *= 0.65;
    else if (this.stance === 'crouch') speed *= 0.62;
    else if (this.stance === 'prone') speed *= 0.34;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    let desiredX = fwdX * inFwd + rightX * inStrafe;
    let desiredZ = fwdZ * inFwd + rightZ * inStrafe;
    const len = Math.hypot(desiredX, desiredZ);
    if (len > 1) {
      desiredX /= len;
      desiredZ /= len;
    }

    const accel = this.grounded ? 14 : 5;
    this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, desiredX * speed, 1 - Math.exp(-accel * dt));
    this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, desiredZ * speed, 1 - Math.exp(-accel * dt));
    this.playerVel.y -= 19.8 * dt;

    // Move & resolve collisions
    const nextX = this.playerPos.x + this.playerVel.x * dt;
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    const radius = 0.48;
    const resolved = this.resolveCircleCollisions(nextX, nextZ, this.playerPos.y, radius);
    this.playerPos.x = resolved.x;
    this.playerPos.z = resolved.z;

    const groundY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    this.playerPos.y += this.playerVel.y * dt;
    if (this.playerPos.y <= groundY) {
      if (!this.grounded && this.playerVel.y < -6) {
        tacticalAudio.playFootstep('concrete');
      }
      this.playerPos.y = groundY;
      this.playerVel.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Clamp to outer arena boundary
    const hs = this.map.halfSize - 1.5;
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -hs, hs);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -hs, hs);

    // Footstep audio & weapon bob
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.grounded && hSpeed > 1.2) {
      this.weaponBobTime += dt * (this.isSprinting ? 11.5 : 7.8);
      this.footstepAccum += dt * hSpeed;
      if (this.footstepAccum > (this.isSprinting ? 2.4 : 2.1)) {
        this.footstepAccum = 0;
        if (this.options.loadout.perk3 !== 'dead_silence') {
          tacticalAudio.playFootstep(this.options.matchConfig.map === 'blackwood' ? 'dirt' : 'concrete');
        }
      }
    }

    const targetEye = this.stance === 'prone' ? 0.52 : this.stance === 'crouch' ? 1.08 : 1.65;
    this.currentEyeHeight = THREE.MathUtils.lerp(this.currentEyeHeight, targetEye, 1 - Math.exp(-12 * dt));

    // Sync TPP operator model with realistic jump/slide/crouch/prone poses
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = this.perspective === 'tpp' && !this.inVehicle;
    let pAnim: OperatorAnimState = 'idle';
    if (this.isReloading) pAnim = 'reload';
    else if (this.meleeAnimTimer > 0) pAnim = 'melee';
    else if (this.isCookingGrenade) pAnim = 'throw';
    else if (!this.grounded && this.playerPos.y > 0.25) pAnim = 'jump';
    else if (this.isSliding) pAnim = 'slide';
    else if (this.stance === 'prone') pAnim = 'prone';
    else if (this.stance === 'crouch') pAnim = 'crouch';
    else if (this.isSprinting) pAnim = 'sprint';
    else if (hSpeed > 1.2) pAnim = 'run';
    else if (this.isAds) pAnim = 'aim';
    updateOperatorAnimation(this.playerRig, pAnim, this.elapsed, hSpeed / 6, dt);
  }

  private stepVehicle(v: VehicleEntity, dt: number): void {
    const accelIn = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.touchMove.y;
    const steerIn = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.touchMove.x;
    const accelRate = v.type === 'bike' ? 5.2 : v.type === 'tank' ? 2.4 : 3.2;
    v.speed = THREE.MathUtils.lerp(v.speed, accelIn * v.maxSpeed, 1 - Math.exp(-accelRate * dt));
    if (Math.abs(v.speed) > 0.45) {
      v.rotY -= steerIn * v.turnRate * Math.sign(v.speed) * dt;
    }
    const nx = v.pos.x - Math.sin(v.rotY) * v.speed * dt;
    const nz = v.pos.z - Math.cos(v.rotY) * v.speed * dt;
    const res = this.resolveCircleCollisions(nx, nz, 0, v.radius);
    if (Math.hypot(res.x - nx, res.z - nz) > 0.08) v.speed *= 0.25;
    v.pos.x = res.x;
    v.pos.z = res.z;
    const hs = this.map.halfSize - 3.5;
    v.pos.x = THREE.MathUtils.clamp(v.pos.x, -hs, hs);
    v.pos.z = THREE.MathUtils.clamp(v.pos.z, -hs, hs);
    v.group.position.copy(v.pos);
    v.group.rotation.y = v.rotY;
    v.steerVisual = THREE.MathUtils.lerp(v.steerVisual, steerIn, 1 - Math.exp(-10 * dt));
    // Lean dirt bike slightly on turns
    if (v.type === 'bike') {
      v.group.rotation.z = THREE.MathUtils.lerp(v.group.rotation.z, steerIn * (Math.abs(v.speed) / v.maxSpeed) * 0.28, 1 - Math.exp(-10 * dt));
    }
    v.wheels.forEach((w) => {
      w.rotation.x -= v.speed * dt * (v.type === 'bike' ? 2.4 : 1.6);
    });
    this.playerPos.set(v.pos.x, 0, v.pos.z);

    // Tank turret aiming + 120mm cannon firing
    v.cannonCooldown = Math.max(0, v.cannonCooldown - dt);
    v.barrelRecoil = THREE.MathUtils.lerp(v.barrelRecoil, 0, 1 - Math.exp(-8 * dt));
    if (v.type === 'tank' && v.turret && v.barrel) {
      v.turret.rotation.y = this.playerYaw - v.rotY;
      v.barrel.position.z = -1.25 + v.barrelRecoil * 0.65;
      if ((this.mouseFiring || this.touchFiring) && v.cannonCooldown <= 0) {
        this.fireTankCannon(v);
      }
    } else if (!this.isAds && !this.mouseFiring && !this.touchFiring && Math.abs(v.speed) > 1.0) {
      // Gently align look yaw forward when riding fast unless aiming/shooting
      this.playerYaw = THREE.MathUtils.lerp(this.playerYaw, v.rotY, 1 - Math.exp(-3.5 * dt));
    }

    tacticalAudio.updateVehicleEngine(Math.abs(v.speed) / v.maxSpeed);

    // Roadkill check against enemy bots (massive blood splatter!)
    if (Math.abs(v.speed) > 4.5) {
      for (const bot of this.bots) {
        if (!bot.alive || (this.isTeamMode() && bot.team === 'alpha')) continue;
        if (bot.pos.distanceTo(v.pos) < v.radius + 1.35) {
          this.spawnBloodGore(bot.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), new THREE.Vector3(-Math.sin(v.rotY), 0.3, -Math.cos(v.rotY)), true, true);
          this.damageBot(bot, 220, v.name, false, 'player', 'alpha', false);
        }
      }
    }
  }

  private fireTankCannon(v: VehicleEntity): void {
    if (!v.muzzlePoint) return;
    v.cannonCooldown = 1.65;
    v.barrelRecoil = 1.0;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
    tacticalAudio.playCannonBlast(1.0);

    const muzzlePos = new THREE.Vector3();
    v.muzzlePoint.getWorldPosition(muzzlePos);
    const dir = new THREE.Vector3(-Math.sin(this.playerYaw), -0.05, -Math.cos(this.playerYaw)).normalize();
    this.raycaster.set(muzzlePos, dir);
    this.raycaster.far = 140;
    const targets: THREE.Object3D[] = [...this.map.shootableMeshes];
    for (const b of this.bots) {
      if (b.alive && (!this.isTeamMode() || b.team !== 'alpha')) targets.push(...b.rig.hitMeshes);
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    const impact = hits.length > 0 ? hits[0].point.clone() : muzzlePos.clone().addScaledVector(dir, 55);
    this.spawnTracer(muzzlePos, impact, 0xffae42);
    this.spawnImpactBurst(muzzlePos, 0xffaa33, 10, 0.35);
    this.spawnExplosion(impact, 10.5, 220, 'player', 'alpha');
  }

  private getGroundHeightAt(x: number, z: number, curY: number): number {
    let h = 0;
    for (const r of this.map.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'x'
            ? (x - r.minX) / Math.max(0.01, r.maxX - r.minX)
            : (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ);
        const rh = r.dir === 1 ? THREE.MathUtils.lerp(r.low, r.high, t) : THREE.MathUtils.lerp(r.high, r.low, t);
        if (rh <= curY + 1.35 && rh > h) h = rh;
      }
    }
    for (const col of this.map.colliders) {
      if (col.isDoor) continue;
      if (x >= col.minX - 0.3 && x <= col.maxX + 0.3 && z >= col.minZ - 0.3 && z <= col.maxZ + 0.3) {
        if (col.maxY <= curY + 0.85 && col.maxY > h) {
          h = col.maxY;
        }
      }
    }
    return h;
  }

  private resolveCircleCollisions(x: number, z: number, y: number, r: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    for (const col of this.map.colliders) {
      if (col.isDoor) {
        const d = this.map.doors.find((dd) => dd.id === col.doorId);
        if (d && d.isOpen) continue;
      }
      if (y >= col.maxY - 0.15 || y + 1.65 <= col.minY + 0.1) continue;
      const closestX = THREE.MathUtils.clamp(rx, col.minX, col.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, col.minZ, col.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < r * r) {
        const dist = Math.sqrt(dSq);
        if (dist > 0.0001) {
          const push = r - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          rx += r;
        }
      }
    }
    return { x: rx, z: rz };
  }

  private stepPlayerCombat(dt: number): void {
    const cur = this.slots[this.activeSlot];
    const spec = cur.spec;

    // Reload tick
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const needed = spec.magSize - cur.ammo;
        const loaded = Math.min(needed, cur.reserve);
        cur.ammo += loaded;
        cur.reserve -= loaded;
      }
    }

    // ADS smoothing (allowed while riding bikes/MRAP!)
    const inTank = this.inVehicle?.type === 'tank';
    const targetAds = this.isAds && !this.isSprinting && !this.isReloading && spec.def.slot !== 'melee' && !inTank ? 1 : 0;
    this.adsAmount = THREE.MathUtils.lerp(this.adsAmount, targetAds, 1 - Math.exp(-(1 / Math.max(0.08, spec.adsTime)) * dt * 2.1));

    // Recoil recovery
    this.recoilKickZ = THREE.MathUtils.lerp(this.recoilKickZ, 0, 1 - Math.exp(-16 * dt));
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    if (this.recoilPitchAccum > 0) {
      const rec = Math.min(this.recoilPitchAccum, dt * 0.14);
      this.recoilPitchAccum -= rec;
      this.playerPitch = Math.max(-1.35, this.playerPitch - rec * 0.45);
    }

    // Minigun rotary barrel spin
    const wantsSpin = (this.mouseFiring || this.touchFiring) && spec.def.bodyStyle === 'minigun' && !this.isReloading && !inTank;
    this.minigunSpinSpeed = THREE.MathUtils.lerp(this.minigunSpinSpeed, wantsSpin ? 28 : 0, 1 - Math.exp(-6 * dt));
    if (this.fpRig?.weapon.spinnerMesh && spec.def.bodyStyle === 'minigun') {
      this.fpRig.weapon.spinnerMesh.rotation.z += this.minigunSpinSpeed * dt;
    }

    // Burst fire queue (e.g. MK-18 Reaper 3-round burst)
    if (this.burstRemaining > 0 && !this.isReloading && !inTank) {
      this.burstDelayTimer -= dt;
      if (this.burstDelayTimer <= 0) {
        if (cur.ammo > 0) {
          this.firePlayerWeapon(cur, true);
          this.burstRemaining -= 1;
          this.burstDelayTimer = 0.065;
        } else {
          this.burstRemaining = 0;
        }
      }
    }

    // Firing (allowed on foot AND drive-by from dirt bike / MRAP!)
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const wantsFire = (this.mouseFiring || this.touchFiring) && !this.isCookingGrenade && !inTank;
    if (wantsFire && this.fireCooldown <= 0 && this.burstRemaining === 0 && !this.isReloading) {
      if (spec.def.slot === 'melee') {
        if (!this.semiLocked) {
          this.triggerMeleeQuick();
          this.fireCooldown = 60 / spec.stats.fireRate;
          this.semiLocked = true;
        }
      } else if (spec.def.isAuto || !this.semiLocked) {
        if (cur.ammo > 0) {
          this.firePlayerWeapon(cur, false);
          if (spec.def.burstCount && spec.def.burstCount > 1) {
            this.burstRemaining = spec.def.burstCount - 1;
            this.burstDelayTimer = 0.065;
          }
          if (!spec.def.isAuto) this.semiLocked = true;
        } else {
          tacticalAudio.playDryFire();
          this.fireCooldown = 0.25;
          if (this.options.settings.autoReload && cur.reserve > 0) {
            this.triggerReload();
          }
        }
      }
    }
  }

  private firePlayerWeapon(
    slotState: { spec: ComputedWeaponSpec; ammo: number; reserve: number },
    isBurstFollowup = false
  ): void {
    const spec = slotState.spec;
    slotState.ammo -= 1;
    if (!isBurstFollowup) {
      this.fireCooldown = 60 / spec.stats.fireRate;
    }
    this.recoilKickZ = spec.def.bodyStyle === 'double_barrel' ? 0.14 : 0.085;
    this.muzzleFlashTimer = spec.suppressed ? 0.025 : 0.06;
    this.shakeIntensity = Math.max(
      this.shakeIntensity,
      spec.def.category === 'SNIPER' || spec.def.bodyStyle === 'double_barrel' ? 0.068 : spec.def.bodyStyle === 'revolver' ? 0.045 : 0.02
    );

    // Recoil kick
    const rv = spec.recoilVert * (this.isAds ? 0.72 : 1.0);
    const rh = (Math.random() - 0.5) * 2 * spec.recoilHoriz * (this.isAds ? 0.7 : 1.0);
    this.playerPitch = Math.min(1.35, this.playerPitch + rv);
    this.playerYaw += rh;
    this.recoilPitchAccum += rv * 0.8;

    tacticalAudio.playGunshot(spec.def.category, spec.suppressed, 1, spec.def.id);
    triggerHaptic(spec.def.category === 'SNIPER' || spec.def.category === 'SHOTGUN' ? 'medium' : 'light');

    // Rotate revolver cylinder on shot
    if (this.fpRig?.weapon.spinnerMesh && spec.def.bodyStyle === 'revolver') {
      this.fpRig.weapon.spinnerMesh.rotation.z += Math.PI / 3;
    }

    // Muzzle flash sprite
    if (this.fpRig) {
      this.fpRig.weapon.muzzleFlashSprite.material.opacity = spec.suppressed ? 0.35 : 0.96;
      this.fpRig.weapon.muzzleFlashSprite.rotation.z = Math.random() * Math.PI * 2;
      const sc = spec.def.category === 'SNIPER' || spec.def.category === 'SHOTGUN' ? 0.54 : spec.def.bodyStyle === 'minigun' ? 0.42 : 0.32;
      this.fpRig.weapon.muzzleFlashSprite.scale.set(sc, sc, 1);
      // Spawn spinning brass shell casing (not for revolver/double-barrel)
      if (spec.def.bodyStyle !== 'revolver' && spec.def.bodyStyle !== 'double_barrel') {
        this.spawnBrassCasing();
      }
    }

    const pellets = spec.def.pellets || 1;
    const spread = THREE.MathUtils.lerp(spec.hipSpread, spec.adsSpread, this.adsAmount);
    const origin = _v1.copy(this.camera.position);
    const baseDir = _v2.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    const shootTargets: THREE.Object3D[] = [...this.map.shootableMeshes];
    const botByMesh = new Map<THREE.Object3D, BotEntity>();
    const vehByMesh = new Map<THREE.Object3D, VehicleEntity>();
    for (const bot of this.bots) {
      if (!bot.alive || (this.isTeamMode() && bot.team === 'alpha')) continue;
      for (const m of bot.rig.hitMeshes) {
        shootTargets.push(m);
        botByMesh.set(m, bot);
      }
    }
    for (const v of this.vehicles) {
      if (v.destroyed || v === this.inVehicle) continue;
      for (const m of v.hitMeshes) {
        shootTargets.push(m);
        vehByMesh.set(m, v);
      }
    }

    let bestHitKind: HudSnapshot['hitMarker'] = 'none';
    const perPelletDmg = (spec.stats.damage * (pellets > 1 ? 0.24 : 0.85));
    let lastTracerEnd = _v3.clone().copy(origin).addScaledVector(baseDir, 60);

    for (let p = 0; p < pellets; p++) {
      _rayDir.copy(baseDir);
      _rayDir.x += (Math.random() - 0.5) * spread * 2;
      _rayDir.y += (Math.random() - 0.5) * spread * 2;
      _rayDir.z += (Math.random() - 0.5) * spread * 2;
      _rayDir.normalize();

      this.raycaster.set(origin, _rayDir);
      this.raycaster.far = 200;
      const hits = this.raycaster.intersectObjects(shootTargets, false);
      const tracerStart = _v3.copy(origin).addScaledVector(_rayDir, 1.2);
      tracerStart.y -= 0.14;
      let tracerEnd = _v3.clone().copy(origin).addScaledVector(_rayDir, 80);

      if (hits.length > 0) {
        const hit = hits[0];
        tracerEnd = hit.point.clone();
        const bot = botByMesh.get(hit.object);
        const veh = vehByMesh.get(hit.object);
        if (bot) {
          const isHead = hit.object.userData.hitbox === 'head';
          const distFalloff = spec.def.category === 'SHOTGUN' ? Math.max(0.28, 1 - hit.distance / 28) : Math.max(0.65, 1 - hit.distance / 140);
          const dmg = perPelletDmg * distFalloff * (isHead ? spec.def.headshotMult : 1.0);
          const killed = this.damageBot(bot, dmg, spec.def.name, isHead, 'player', 'alpha', false);
          if (killed) bestHitKind = 'kill';
          else if (isHead && bestHitKind !== 'kill') bestHitKind = 'headshot';
          else if (bestHitKind === 'none') bestHitKind = 'normal';

          // Visceral BLOODY MARY gore spray & decal splatter
          this.spawnBloodGore(hit.point, _rayDir, isHead, killed);
          tacticalAudio.playBloodImpact(isHead, Math.max(0.25, 1 - hit.distance / 45));
          if (hit.distance < 9 && (killed || spec.def.category === 'SHOTGUN')) {
            this.triggerBloodScreen(killed ? 0.52 : 0.34);
          }
        } else if (veh) {
          const exploded = this.damageVehicle(veh, perPelletDmg * 1.15);
          this.spawnImpactBurst(hit.point, 0xffc83d, 5, 0.14);
          if (exploded) bestHitKind = 'kill';
          else if (bestHitKind === 'none') bestHitKind = 'normal';
        } else {
          this.spawnImpactBurst(hit.point, hit.object.userData.surface === 'metal' ? 0xfbbf24 : 0xc4b5a0, 4);
        }
      }
      lastTracerEnd = tracerEnd;
      this.spawnTracer(tracerStart, tracerEnd, spec.suppressed ? 0x94a3b8 : 0xffd27a);
    }

    if (machLan.connectedPeer) {
      machLan.sendEvent('shot', {
        x: origin.x,
        y: origin.y - 0.1,
        z: origin.z,
        tx: lastTracerEnd.x,
        ty: lastTracerEnd.y,
        tz: lastTracerEnd.z,
      });
    }

    if (bestHitKind !== 'none') {
      this.hitMarker = bestHitKind;
      this.hitMarkerTimer = bestHitKind === 'kill' ? 0.34 : 0.18;
      tacticalAudio.playHitMarker(bestHitKind === 'headshot', bestHitKind === 'kill');
      triggerHaptic(bestHitKind === 'kill' ? 'kill' : 'hit');
    }

    // Auto reload on empty
    if (slotState.ammo === 0 && this.options.settings.autoReload && slotState.reserve > 0) {
      this.triggerReload();
    }
  }

  private damageBot(
    bot: BotEntity,
    dmg: number,
    weaponName: string,
    headshot: boolean,
    attackerId: string,
    attackerTeam: 'alpha' | 'bravo',
    isGrenade: boolean
  ): boolean {
    if (!bot.alive) return false;
    bot.health -= dmg;
    bot.hitFlashTimer = 0.12;
    bot.rig.setHitTint(true);
    const botDist = bot.pos.distanceTo(this.playerPos);
    const distGain = Math.max(0.18, 1 - botDist / 48);

    if (bot.health <= 0) {
      bot.health = 0;
      bot.alive = false;
      bot.deaths += 1;
      bot.respawnTimer = this.options.matchConfig.mode === 'training' ? 2.8 : 4.2;

      // Death vocal groan + expanding dark crimson blood pool beneath fallen body
      tacticalAudio.playGrunt('death', bot.female ? 1.4 : 1.0, distGain);
      this.spawnBloodPool(bot.pos.x, bot.pos.z, headshot ? 2.6 : 2.1);

      if (attackerId === 'player') {
        this.kills += 1;
        if (headshot) this.headshots += 1;
        if (isGrenade) this.grenadeKills += 1;
        this.score += this.options.loadout.perk3 === 'hardline' ? 125 : 100;
        if (this.options.loadout.perk2 === 'scavenger') {
          this.slots.primary.reserve = Math.min(this.slots.primary.spec.reserveMax, this.slots.primary.reserve + 18);
        }
        if (this.isTeamMode()) this.alphaScore += 1;
        this.pushKillFeed(this.options.playerName, bot.name, weaponName, headshot, 'alpha');
        if (this.options.matchConfig.mode !== 'training' && (this.options.matchConfig.mode === 'tdm' || this.options.matchConfig.mode === 'frontline')) {
          if (this.alphaScore >= this.scoreLimit) this.finishMatch();
        } else if (this.options.matchConfig.mode === 'ffa' && this.kills >= this.scoreLimit) {
          this.finishMatch();
        } else if (this.options.matchConfig.mode === 'br') {
          const aliveEnemies = this.bots.filter((b) => b.alive).length;
          if (aliveEnemies === 0) this.finishMatch();
        }
      } else {
        const killerBot = this.bots.find((b) => b.id === attackerId);
        if (killerBot) {
          killerBot.kills += 1;
          killerBot.score += 100;
        }
        if (attackerTeam === 'bravo' && this.isTeamMode() && (this.options.matchConfig.mode === 'tdm' || this.options.matchConfig.mode === 'frontline')) {
          this.bravoScore += 1;
          if (this.bravoScore >= this.scoreLimit) this.finishMatch();
        }
        this.pushKillFeed(killerBot?.name || 'Operator', bot.name, weaponName, headshot, attackerTeam);
      }
      return true;
    } else if (Math.random() < 0.65) {
      tacticalAudio.playGrunt('hit', bot.female ? 1.42 : 1.0, distGain * 0.9);
    }
    return false;
  }

  private damagePlayer(dmg: number, sourcePos: THREE.Vector3, sourceName: string, isExplosive = false): void {
    if (this.phase !== 'active' || this.options.matchConfig.mode === 'training') return;
    let finalDmg = dmg;
    if (isExplosive && this.options.loadout.perk1 === 'flak_jacket') {
      finalDmg *= 0.6;
    }
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, finalDmg * 0.65);
      this.armor -= absorbed;
      finalDmg -= absorbed;
    }
    this.health -= finalDmg;
    this.timeSinceHit = 0;
    this.damageFlash = 0.85;
    this.triggerBloodScreen(Math.min(0.95, 0.35 + finalDmg / 48));
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.045);

    const dx = sourcePos.x - this.playerPos.x;
    const dz = sourcePos.z - this.playerPos.z;
    this.damageAngle = Math.atan2(dx, dz) + this.playerYaw;

    if (this.health <= 0) {
      this.health = 0;
      this.deaths += 1;
      this.killedBy = sourceName;
      this.phase = 'dead';
      this.isCookingGrenade = false;
      this.trajectoryLine.visible = false;
      tacticalAudio.playGrunt('death', this.playerVoicePitch, 1.0);
      this.spawnBloodPool(this.playerPos.x, this.playerPos.z, 2.5);
      this.pushKillFeed(sourceName, this.options.playerName, 'Eliminated', false, 'bravo');
      if (this.isTeamMode() && (this.options.matchConfig.mode === 'tdm' || this.options.matchConfig.mode === 'frontline')) {
        this.bravoScore += 1;
        if (this.bravoScore >= this.scoreLimit) {
          this.finishMatch();
          return;
        }
      }
      if (this.options.matchConfig.mode === 'br') {
        this.finishMatch();
        return;
      }
      if (this.options.matchConfig.mode === 'snd') {
        this.bravoScore += 1;
        this.resetSndRound();
        return;
      }
      this.respawnTimer = 3.5;
    } else if (Math.random() < 0.72) {
      tacticalAudio.playGrunt('hit', this.playerVoicePitch, 0.85);
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, killerTeam: KillFeedEntry['killerTeam']): void {
    this.killFeed.unshift({
      id: `${Date.now()}_${Math.random()}`,
      killer,
      victim,
      weapon,
      headshot,
      killerTeam,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private stepPickups(dt: number): void {
    for (const p of this.map.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }
      p.mesh.rotation.y += dt * 1.4;
      p.mesh.position.y = 0.06 + Math.sin(this.elapsed * 2.6 + p.pos.x) * 0.05;
      if (this.phase === 'active' && p.pos.distanceTo(this.playerPos) < 2.15) {
        p.active = false;
        p.mesh.visible = false;
        p.respawnTimer = this.options.matchConfig.mode === 'br' ? 999 : 22;
        if (p.kind === 'ammo') {
          this.slots.primary.reserve = this.slots.primary.spec.reserveMax;
          this.slots.secondary.reserve = this.slots.secondary.spec.reserveMax;
          this.grenadeCounts.frag = Math.min(4, this.grenadeCounts.frag + 1);
          this.setStatusBanner('AMMO & FRAG RESUPPLIED', 1.2);
        } else if (p.kind === 'armor') {
          this.armor = Math.min(this.maxArmor, this.armor + 50);
          this.setStatusBanner('ARMOR +50', 1.2);
        } else if (p.kind === 'medkit') {
          this.medkits += 1;
          this.health = Math.min(this.maxHealth, this.health + 45);
          this.setStatusBanner('MEDKIT COLLECTED', 1.2);
        } else if (p.kind === 'weapon' && p.weaponId) {
          const newSpec = computeWeaponSpec(p.weaponId, this.options.gunsmith[p.weaponId]);
          this.slots.primary = { spec: newSpec, ammo: newSpec.magSize, reserve: newSpec.reserveMax };
          if (this.activeSlot === 'primary') this.rebuildFirstPersonRig();
          this.setStatusBanner(`EQUIPPED ${newSpec.def.name.toUpperCase()}`, 1.4);
        }
        tacticalAudio.playPickup();
      }
    }
  }

  private stepModeRules(dt: number): void {
    const mode = this.options.matchConfig.mode;

    if (mode === 'domination' || mode === 'hardpoint') {
      if (mode === 'hardpoint') {
        this.hardpointTimer -= dt;
        if (this.hardpointTimer <= 0) {
          this.hardpointTimer = 35;
          this.hardpointIndex = (this.hardpointIndex + 1) % this.objectives.length;
          this.objectives.forEach((o, i) => {
            o.active = i === this.hardpointIndex;
            o.owner = 'neutral';
            o.progress = 0;
            this.map.objectives[i].mesh.visible = o.active;
          });
          this.setStatusBanner(`HARDPOINT MOVED TO ${this.objectives[this.hardpointIndex].label}`, 2.0);
        }
      }

      for (let i = 0; i < this.objectives.length; i++) {
        const obj = this.objectives[i];
        if (!obj.active) continue;
        let alphaInside = this.phase === 'active' && Math.hypot(this.playerPos.x - obj.x, this.playerPos.z - obj.z) < 5.0 ? 1 : 0;
        let bravoInside = 0;
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          if (Math.hypot(bot.pos.x - obj.x, bot.pos.z - obj.z) < 5.0) {
            if (bot.team === 'alpha') alphaInside += 1;
            else bravoInside += 1;
          }
        }
        obj.contested = alphaInside > 0 && bravoInside > 0;
        if (!obj.contested) {
          if (alphaInside > 0) obj.progress = Math.min(100, obj.progress + dt * 28 * alphaInside);
          if (bravoInside > 0) obj.progress = Math.max(-100, obj.progress - dt * 28 * bravoInside);
          if (obj.progress >= 100 && obj.owner !== 'alpha') {
            obj.owner = 'alpha';
            if (alphaInside > 0) {
              this.captures += 1;
              this.score += 150;
            }
            this.setStatusBanner(`OBJECTIVE ${obj.label} CAPTURED`, 1.4);
          } else if (obj.progress <= -100 && obj.owner !== 'bravo') {
            obj.owner = 'bravo';
            this.setStatusBanner(`OBJECTIVE ${obj.label} LOST`, 1.4);
          }
        }
        const marker = this.map.objectives[i];
        const col = obj.owner === 'alpha' ? 0x3b82f6 : obj.owner === 'bravo' ? 0xd92638 : 0xe5a00d;
        marker.ringMat.color.setHex(col);
        marker.beamMat.color.setHex(col);

        if (obj.owner === 'alpha') this.alphaScore += dt * (mode === 'hardpoint' ? 2.5 : 0.9);
        if (obj.owner === 'bravo') this.bravoScore += dt * (mode === 'hardpoint' ? 2.5 : 0.9);
      }

      if (this.alphaScore >= this.scoreLimit || this.bravoScore >= this.scoreLimit) {
        this.finishMatch();
      }
    }

    if (mode === 'snd') {
      if (this.bombPlanted) {
        this.bombTimer -= dt;
        this.roundStatusText = `BOMB ${this.bombSiteLabel} · ${Math.ceil(this.bombTimer)}s`;
        if (this.bombTimer <= 0) {
          this.bombPlanted = false;
          this.spawnExplosion(
            new THREE.Vector3(this.objectives[0].x, 1, this.objectives[0].z),
            16,
            0,
            'bot_0',
            'bravo'
          );
          this.alphaScore += 1;
          this.resetSndRound();
        }
      } else {
        this.roundStatusText = `ROUND ${this.roundNumber}`;
      }
      if (this.alphaScore >= this.scoreLimit || this.bravoScore >= this.scoreLimit) {
        this.finishMatch();
      }
    }

    if (mode === 'br') {
      this.safeZoneRadius = Math.max(this.safeZoneTargetRadius, this.safeZoneRadius - dt * 0.42);
      this.safeZoneMesh.scale.set(this.safeZoneRadius, 1, this.safeZoneRadius);
      const dist = Math.hypot(this.playerPos.x - this.safeZoneCenterX, this.playerPos.z - this.safeZoneCenterZ);
      this.inGasZone = dist > this.safeZoneRadius;
      if (this.inGasZone && this.phase === 'active') {
        this.health -= dt * 4.2;
        this.damageFlash = 0.25;
        if (this.health <= 0) {
          this.finishMatch();
        }
      }
    }
  }

  private resetSndRound(): void {
    this.roundNumber += 1;
    this.bombPlanted = false;
    this.bombTimer = 0;
    if (this.alphaScore >= this.scoreLimit || this.bravoScore >= this.scoreLimit) {
      this.finishMatch();
      return;
    }
    this.spawnPlayer(false);
    this.bots.forEach((b, i) => {
      b.alive = true;
      b.health = b.maxHealth;
      const list = b.team === 'alpha' ? this.map.alphaSpawns : this.map.bravoSpawns;
      const sp = list[i % list.length];
      b.pos.set(sp.x, 0, sp.z);
      b.rig.root.position.copy(b.pos);
    });
    this.setStatusBanner(`ROUND ${this.roundNumber}`, 1.8);
  }

  private isLineBlockedBySmoke(a: THREE.Vector3, b: THREE.Vector3): boolean {
    for (const s of this.smokes) {
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 0.01) continue;
      const t = THREE.MathUtils.clamp(((s.pos.x - a.x) * abx + (s.pos.z - a.z) * abz) / lenSq, 0, 1);
      const px = a.x + t * abx;
      const pz = a.z + t * abz;
      if (Math.hypot(px - s.pos.x, pz - s.pos.z) < s.radius) return true;
    }
    return false;
  }

  private stepBots(dt: number): void {
    const mode = this.options.matchConfig.mode;
    const isTraining = mode === 'training';
    const isTeam = this.isTeamMode();

    for (const bot of this.bots) {
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        if (bot.hitFlashTimer <= 0) bot.rig.setHitTint(false);
      }

      if (!bot.alive) {
        updateOperatorAnimation(bot.rig, 'dead', this.elapsed, 0, dt);
        if (mode !== 'snd' && mode !== 'br') {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.alive = true;
            bot.health = bot.maxHealth;
            const list = bot.team === 'alpha' ? this.map.alphaSpawns : this.map.bravoSpawns;
            const sp = isTeam ? list[Math.floor(Math.random() * list.length)] : this.map.ffaSpawns[Math.floor(Math.random() * this.map.ffaSpawns.length)];
            bot.pos.set(isTraining ? (bot.targetBaseX ?? sp.x) : sp.x, 0, isTraining ? bot.pos.z : sp.z);
          }
        }
        continue;
      }

      if (isTraining) {
        if (bot.isMovingTarget && bot.targetBaseX !== undefined) {
          bot.pos.x = bot.targetBaseX + Math.sin(this.elapsed * 1.4 + (bot.targetPhase || 0)) * 4.5;
          bot.rig.root.position.copy(bot.pos);
          bot.animState = 'run';
          updateOperatorAnimation(bot.rig, 'run', this.elapsed, 0.7, dt);
        } else {
          updateOperatorAnimation(bot.rig, 'idle', this.elapsed, 0, dt);
        }
        continue;
      }

      bot.blindTimer = Math.max(0, bot.blindTimer - dt);
      bot.stunTimer = Math.max(0, bot.stunTimer - dt);

      // Find nearest enemy target (player or rival bot)
      let targetPos: THREE.Vector3 | null = null;
      let targetIsPlayer = false;
      let targetBot: BotEntity | null = null;
      let minDist = 42;

      const playerIsEnemy = this.phase === 'active' && (!isTeam || bot.team === 'bravo');
      if (playerIsEnemy && this.abilityActiveTimer <= 0) {
        const dp = bot.pos.distanceTo(this.playerPos);
        if (dp < minDist && !this.isLineBlockedBySmoke(bot.pos, this.playerPos)) {
          minDist = dp;
          targetPos = this.playerPos;
          targetIsPlayer = true;
        }
      }
      for (const other of this.bots) {
        if (!other.alive || other.id === bot.id) continue;
        if (isTeam && other.team === bot.team) continue;
        const db = bot.pos.distanceTo(other.pos);
        if (db < minDist && !this.isLineBlockedBySmoke(bot.pos, other.pos)) {
          minDist = db;
          targetPos = other.pos;
          targetBot = other;
          targetIsPlayer = false;
        }
      }

      const speedMult = bot.stunTimer > 0 ? 0.45 : 1.0;

      if (targetPos && bot.blindTimer <= 0) {
        const dx = targetPos.x - bot.pos.x;
        const dz = targetPos.z - bot.pos.z;
        bot.yaw = Math.atan2(-dx, -dz);

        // Tactical strafe while engaging
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeTimer = 1.2 + Math.random() * 1.4;
          bot.strafeDir *= -1;
        }
        const rightX = Math.cos(bot.yaw);
        const rightZ = -Math.sin(bot.yaw);
        const approach = minDist > 16 ? 0.65 : minDist < 7 ? -0.5 : 0;
        const nx = bot.pos.x + (rightX * bot.strafeDir * 2.4 + (-Math.sin(bot.yaw)) * approach * 2.5) * speedMult * dt;
        const nz = bot.pos.z + (rightZ * bot.strafeDir * 2.4 + (-Math.cos(bot.yaw)) * approach * 2.5) * speedMult * dt;
        const res = this.resolveCircleCollisions(nx, nz, 0, 0.52);
        bot.pos.x = res.x;
        bot.pos.z = res.z;
        bot.animState = 'aim';

        // Fire burst
        bot.fireCooldown -= dt;
        if (bot.fireCooldown <= 0 && minDist < 38) {
          bot.fireCooldown = 0.24 + Math.random() * 0.48;
          const distFactor = Math.max(0.15, 1 - minDist / 50);
          if (Math.random() < 0.35) {
            tacticalAudio.playGunshot(bot.weaponCategory, false, distFactor * 0.45);
          }
          const accuracy = targetIsPlayer ? 0.26 : 0.34;
          const tracerEnd = targetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.15, (Math.random() - 0.5) * 1.2));
          this.spawnTracer(bot.pos.clone().add(new THREE.Vector3(0, 1.35, 0)), tracerEnd, 0xffa860);
          if (Math.random() < accuracy) {
            if (targetIsPlayer) {
              this.damagePlayer(bot.weaponDmg, bot.pos, bot.name, false);
            } else if (targetBot) {
              this.damageBot(targetBot, bot.weaponDmg * 0.9, bot.weaponName, false, bot.id, bot.team, false);
            }
          }
        }
      } else {
        // Patrol or push active objective
        const activeObj = this.objectives.find((o) => o.active);
        if (activeObj && Math.random() < 0.008) {
          bot.waypoint.set(activeObj.x + (Math.random() - 0.5) * 4, 0, activeObj.z + (Math.random() - 0.5) * 4);
        }
        const dx = bot.waypoint.x - bot.pos.x;
        const dz = bot.waypoint.z - bot.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.2) {
          bot.waypoint = this.pickRandomWaypoint();
        } else {
          bot.yaw = Math.atan2(-dx, -dz);
          const nx = bot.pos.x + (dx / dist) * 3.8 * speedMult * dt;
          const nz = bot.pos.z + (dz / dist) * 3.8 * speedMult * dt;
          const res = this.resolveCircleCollisions(nx, nz, 0, 0.52);
          if (Math.hypot(res.x - bot.pos.x, res.z - bot.pos.z) < 0.02) {
            bot.waypoint = this.pickRandomWaypoint();
          }
          bot.pos.x = res.x;
          bot.pos.z = res.z;
        }
        bot.animState = 'run';
      }

      const hs = this.map.halfSize - 2;
      bot.pos.x = THREE.MathUtils.clamp(bot.pos.x, -hs, hs);
      bot.pos.z = THREE.MathUtils.clamp(bot.pos.z, -hs, hs);
      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.y = bot.yaw;
      updateOperatorAnimation(bot.rig, bot.animState, this.elapsed + bot.pos.x * 0.2, 0.85, dt);
    }
  }

  private updateTrajectoryPreview(): void {
    const start = new THREE.Vector3(this.playerPos.x, this.playerPos.y + this.currentEyeHeight - 0.15, this.playerPos.z);
    _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    const dir = new THREE.Vector3(0, 0.24, -1).applyEuler(_euler).normalize();
    start.addScaledVector(dir, 0.85);
    const vel = dir.multiplyScalar(19.5).addScaledVector(this.playerVel, 0.35);

    const posAttr = this.trajectoryLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = _v1.copy(start);
    const v = _v2.copy(vel);
    const step = 0.065;
    for (let i = 0; i < posAttr.count; i++) {
      posAttr.setXYZ(i, p.x, p.y, p.z);
      v.y -= 19.6 * step;
      p.addScaledVector(v, step);
      if (p.y < 0.08) {
        p.y = 0.08;
        v.y = Math.abs(v.y) * 0.45;
        v.x *= 0.68;
        v.z *= 0.68;
      }
    }
    posAttr.needsUpdate = true;
    this.trajectoryLine.visible = true;
  }

  private stepGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 19.6 * dt;
      g.pos.addScaledVector(g.vel, dt);

      // Floor bounce & roll
      if (g.pos.y <= 0.14) {
        g.pos.y = 0.14;
        if (Math.abs(g.vel.y) > 1.8) {
          tacticalAudio.playGrenadeBounce(Math.abs(g.vel.y) / 14);
          g.vel.y = Math.abs(g.vel.y) * 0.46;
        } else {
          g.vel.y = 0;
        }
        g.vel.x *= 0.86;
        g.vel.z *= 0.86;
      }

      // Wall bounce
      for (const col of this.map.colliders) {
        if (col.isDoor) continue;
        if (g.pos.y > col.maxY || g.pos.y < col.minY) continue;
        if (g.pos.x > col.minX - 0.18 && g.pos.x < col.maxX + 0.18 && g.pos.z > col.minZ - 0.18 && g.pos.z < col.maxZ + 0.18) {
          const dxL = Math.abs(g.pos.x - col.minX);
          const dxR = Math.abs(col.maxX - g.pos.x);
          const dzT = Math.abs(g.pos.z - col.minZ);
          const dzB = Math.abs(col.maxZ - g.pos.z);
          const m = Math.min(dxL, dxR, dzT, dzB);
          if (m === dxL || m === dxR) {
            g.vel.x *= -0.52;
            g.pos.x += m === dxL ? -0.22 : 0.22;
          } else {
            g.vel.z *= -0.52;
            g.pos.z += m === dzT ? -0.22 : 0.22;
          }
          tacticalAudio.playGrenadeBounce(0.5);
          break;
        }
      }

      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += g.vel.length() * dt * 1.4;
      g.mesh.rotation.z += dt * 3;

      if (g.fuse <= 0) {
        this.detonateGrenade(g);
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }
  }

  private detonateGrenade(g: LiveGrenade): void {
    const def = getGrenadeById(g.type);
    if (g.type === 'frag') {
      this.spawnExplosion(g.pos, def.radius, def.damage, g.ownerId, g.ownerTeam);
    } else if (g.type === 'flash') {
      const d = g.pos.distanceTo(this.playerPos);
      if (d < def.radius) {
        this.flashBlind = Math.min(1, this.flashBlind + (1 - d / def.radius) * 1.15);
        tacticalAudio.playFlashRing();
      }
      this.spawnImpactBurst(g.pos, 0xffffff, 14, 0.45);
      for (const bot of this.bots) {
        if (bot.pos.distanceTo(g.pos) < def.radius) bot.blindTimer = 4.0;
      }
    } else if (g.type === 'smoke') {
      this.spawnSmokeCloud(g.pos, def.radius * 0.68, 9.5);
      tacticalAudio.playSmokeHiss();
    } else if (g.type === 'stun') {
      tacticalAudio.playExplosion(0.55);
      const d = g.pos.distanceTo(this.playerPos);
      if (d < def.radius) {
        this.stunAmount = Math.min(1, this.stunAmount + (1 - d / def.radius) * 0.95);
        this.damagePlayer(def.damage * (1 - d / def.radius), g.pos, 'Stun Grenade', true);
      }
      for (const bot of this.bots) {
        if (bot.pos.distanceTo(g.pos) < def.radius) {
          bot.stunTimer = 4.2;
          this.damageBot(bot, 18, 'Stun Grenade', false, g.ownerId, g.ownerTeam, true);
        }
      }
      this.spawnImpactBurst(g.pos, 0x38bdf8, 12, 0.35);
    }
  }

  private spawnExplosion(pos: THREE.Vector3, radius: number, maxDmg: number, ownerId: string, ownerTeam: 'alpha' | 'bravo'): void {
    const distToPlayer = pos.distanceTo(this.playerPos);
    tacticalAudio.playExplosion(Math.max(0.25, 1 - distToPlayer / 75));
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.max(0, 1 - distToPlayer / 28) * 0.42);

    this.spawnImpactBurst(pos, 0xff7b1a, 22, 1.0);
    this.spawnImpactBurst(pos, 0x3b3f45, 14, 1.4);
    this.spawnScorchDecal(pos.x, pos.z, radius * 0.72);

    if (maxDmg > 0) {
      if (distToPlayer < radius && this.phase === 'active') {
        const dmg = maxDmg * (1 - distToPlayer / radius) * 0.65;
        this.damagePlayer(dmg, pos, 'Explosive Blast', true);
      }
      for (const bot of this.bots) {
        if (!bot.alive) continue;
        const db = bot.pos.distanceTo(pos);
        if (db < radius) {
          const dmg = maxDmg * (1 - db / radius) * 1.15;
          this.spawnBloodGore(bot.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), bot.pos.clone().sub(pos).normalize(), false, bot.health <= dmg);
          this.damageBot(bot, dmg, ownerId === 'player' ? 'Heavy Blast' : 'M67-R Frag', false, ownerId, ownerTeam, true);
        }
      }
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        const dv = v.pos.distanceTo(pos);
        if (dv < radius + v.radius) {
          this.damageVehicle(v, maxDmg * (1 - dv / (radius + v.radius + 0.5)) * 1.35);
        }
      }
    }
    triggerHaptic('heavy');
  }

  private damageVehicle(v: VehicleEntity, dmg: number): boolean {
    if (v.destroyed) return false;
    v.health = Math.max(0, v.health - dmg);
    if (v.health <= 0) {
      this.explodeVehicle(v);
      return true;
    }
    return false;
  }

  private explodeVehicle(v: VehicleEntity): void {
    v.destroyed = true;
    v.respawnTimer = 18;
    v.beacon.visible = false;
    v.speed = 0;

    // Eject player if riding inside
    if (v.occupiedByPlayer) {
      v.occupiedByPlayer = false;
      this.inVehicle = null;
      if (this.bikeCockpit) this.bikeCockpit.group.visible = false;
      if (this.fpRig) this.fpRig.root.visible = this.perspective === 'fpp';
      tacticalAudio.stopVehicleEngine();
      this.playerPos.set(v.pos.x + 2.8, 0.5, v.pos.z);
      this.damagePlayer(55, v.pos, `${v.name} BLAST`, true);
    }

    // Char hull dark blackened wreck colors
    v.origColors.forEach((_hex, mat) => {
      mat.color.setHex(0x16171a);
    });
    // Hide intact wheels so flying spinning tires appear detached!
    v.wheels.forEach((w) => {
      w.visible = false;
    });

    // Spawn flying spinning rubber tires + twisted metal debris chunks!
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.92 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.58, metalness: 0.72 });
    const hotMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.45, metalness: 0.5, emissive: 0x7c2d12, emissiveIntensity: 0.7 });
    const tireCount = v.type === 'bike' ? 2 : v.type === 'mrap' ? 4 : 3;
    for (let i = 0; i < tireCount; i++) {
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(v.type === 'bike' ? 0.34 : 0.42, 0.14, 8, 14),
        tireMat
      );
      tire.position.set(v.pos.x + (Math.random() - 0.5) * 1.4, 0.9, v.pos.z + (Math.random() - 0.5) * 1.4);
      this.scene.add(tire);
      const a = (i / tireCount) * Math.PI * 2 + Math.random() * 0.5;
      this.debris.push({
        mesh: tire,
        vel: new THREE.Vector3(Math.cos(a) * (7 + Math.random() * 6), 8 + Math.random() * 6, Math.sin(a) * (7 + Math.random() * 6)),
        rotVel: new THREE.Vector3(10 + Math.random() * 8, 6 + Math.random() * 8, 12),
        life: 8.0,
        bounced: false,
      });
    }
    for (let i = 0; i < 12; i++) {
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 + Math.random() * 0.5, 0.12 + Math.random() * 0.25, 0.4 + Math.random() * 0.6),
        i % 4 === 0 ? hotMat : metalMat
      );
      chunk.position.set(v.pos.x + (Math.random() - 0.5) * 1.6, 1.1 + Math.random() * 0.6, v.pos.z + (Math.random() - 0.5) * 1.6);
      this.scene.add(chunk);
      const a = Math.random() * Math.PI * 2;
      this.debris.push({
        mesh: chunk,
        vel: new THREE.Vector3(Math.cos(a) * (5 + Math.random() * 11), 6 + Math.random() * 9, Math.sin(a) * (5 + Math.random() * 11)),
        rotVel: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        life: 9.0,
        bounced: false,
      });
    }

    this.spawnScorchDecal(v.pos.x, v.pos.z, v.radius * 3.1);
    this.spawnSmokeCloud(v.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 4.6, 6.5);
    this.spawnExplosion(v.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 11.5, 165, 'player', 'alpha');
    this.setStatusBanner(`${v.name} DESTROYED`, 1.9);
  }

  private respawnVehicle(v: VehicleEntity): void {
    v.destroyed = false;
    v.health = v.maxHealth;
    v.pos.copy(v.spawnPos);
    v.rotY = v.spawnRotY;
    v.group.position.copy(v.spawnPos);
    v.group.rotation.set(0, v.spawnRotY, 0);
    v.origColors.forEach((hex, mat) => {
      mat.color.setHex(hex);
    });
    v.wheels.forEach((w) => {
      w.visible = true;
    });
    v.beacon.visible = true;
  }

  private stepDebris(dt: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vel.y -= 18.5 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      if (d.mesh.position.y < 0.28) {
        d.mesh.position.y = 0.28;
        if (!d.bounced) {
          d.bounced = true;
          d.vel.y = Math.abs(d.vel.y) * 0.42;
        } else {
          d.vel.y = Math.abs(d.vel.y) * 0.22;
        }
        d.vel.x *= 0.72;
        d.vel.z *= 0.72;
        d.rotVel.multiplyScalar(0.75);
      }
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
  }

  private spawnSmokeCloud(pos: THREE.Vector3, radius: number, duration: number): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const tex = getSmokeTexture();
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        color: 0xdbe2e8,
      });
      const sp = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius * 0.65;
      sp.position.set(Math.cos(a) * r, 1.2 + Math.random() * 2.2, Math.sin(a) * r);
      const sc = radius * (0.95 + Math.random() * 0.45);
      sp.scale.set(sc, sc, 1);
      group.add(sp);
    }
    this.scene.add(group);
    this.smokes.push({ group, pos: pos.clone(), radius, life: duration, maxLife: duration });
  }

  private stepSmokes(dt: number): void {
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      const fade = s.life < 2 ? s.life / 2 : 1;
      s.group.children.forEach((c) => {
        ((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.76 * fade;
      });
      if (s.life <= 0) {
        this.scene.remove(s.group);
        this.smokes.splice(i, 1);
      }
    }
  }

  private spawnImpactBurst(pos: THREE.Vector3, color: number, count: number, size = 0.14): void {
    const geo = new THREE.BoxGeometry(size, size, size);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 7, (Math.random() - 0.5) * 9),
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.65,
        grow: size > 0.5 ? 2.1 : 0,
      });
    }
  }

  private stepParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.grow > 0) p.mesh.scale.addScalar(p.grow * dt);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private triggerBloodScreen(intensity: number): void {
    this.bloodScreenAlpha = Math.max(this.bloodScreenAlpha, Math.min(1, intensity));
    this.bloodHitId += 1;
  }

  /** Spawns visceral high-velocity 3D arterial crimson droplets, mist, and ground/wall blood decals. */
  private spawnBloodGore(point: THREE.Vector3, dir: THREE.Vector3, headshot: boolean, killed: boolean): void {
    const count = headshot ? 22 : killed ? 18 : 11;
    const dropGeo = new THREE.BoxGeometry(0.068, 0.068, 0.14);
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? 0x4d040b : i % 2 === 0 ? 0x8a0814 : 0xc41222;
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.96 });
      const m = new THREE.Mesh(dropGeo, mat);
      m.position.copy(point);
      const scale = headshot && i < 6 ? 1.55 : 0.75 + Math.random() * 0.9;
      m.scale.setScalar(scale);
      this.scene.add(m);
      const sprayVel = new THREE.Vector3(
        dir.x * (3.5 + Math.random() * 5.5) + (Math.random() - 0.5) * 4.5,
        1.2 + Math.random() * (headshot ? 6.2 : 4.2),
        dir.z * (3.5 + Math.random() * 5.5) + (Math.random() - 0.5) * 4.5
      );
      this.particles.push({
        mesh: m,
        vel: sprayVel,
        life: 0.42 + Math.random() * 0.45,
        maxLife: 0.85,
        grow: 0,
      });
    }

    // Persistent ground splatter decal behind target along bullet direction
    const gx = point.x + dir.x * (0.4 + Math.random() * 1.4);
    const gz = point.z + dir.z * (0.4 + Math.random() * 1.4);
    this.spawnBloodDecal(gx, gz, killed ? 1.95 : headshot ? 1.65 : 1.15);

    // Extra splatter on nearby vertical wall if target was near cover
    this.raycaster.set(point, dir);
    this.raycaster.far = 3.2;
    const wallHits = this.raycaster.intersectObjects(this.map.shootableMeshes, false);
    if (wallHits.length > 0 && wallHits[0].face && Math.abs(wallHits[0].face.normal.y) < 0.35) {
      const wh = wallHits[0];
      const face = wh.face;
      if (!face) return;
      const worldNormal = face.normal.clone().transformDirection(wh.object.matrixWorld).normalize();
      const texs = getBloodSplatterTextures();
      const mat = new THREE.MeshBasicMaterial({
        map: texs[Math.floor(Math.random() * texs.length)],
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      const s = killed ? 1.85 : 1.2;
      mesh.scale.set(s, s, 1);
      mesh.position.copy(wh.point).addScaledVector(worldNormal, 0.035);
      mesh.lookAt(mesh.position.clone().add(worldNormal));
      this.pushBloodDecal(mesh);
    }
  }

  private spawnBloodDecal(x: number, z: number, size: number): void {
    const texs = getBloodSplatterTextures();
    const mat = new THREE.MeshBasicMaterial({
      map: texs[Math.floor(Math.random() * texs.length)],
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.scale.set(size, size, 1);
    mesh.position.set(x, 0.032 + Math.random() * 0.015, z);
    this.pushBloodDecal(mesh);
  }

  private spawnBloodPool(x: number, z: number, targetScale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: getBloodPoolTexture(),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = Math.random() * Math.PI * 2;
    mesh.scale.set(0.35, 0.35, 1);
    mesh.position.set(x, 0.038, z);
    this.scene.add(mesh);
    this.bloodPools.push({ mesh, targetScale, scale: 0.35 });
    if (this.bloodPools.length > 26) {
      const old = this.bloodPools.shift()!;
      this.scene.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
  }

  private spawnScorchDecal(x: number, z: number, size: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: getScorchTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(size, size, 1);
    mesh.position.set(x, 0.028, z);
    this.pushBloodDecal(mesh);
  }

  private pushBloodDecal(mesh: THREE.Mesh): void {
    this.scene.add(mesh);
    this.bloodDecals.push(mesh);
    if (this.bloodDecals.length > 90) {
      const old = this.bloodDecals.shift()!;
      this.scene.remove(old);
      (old.material as THREE.Material).dispose();
    }
  }

  private stepBloodPools(dt: number): void {
    for (const bp of this.bloodPools) {
      if (bp.scale < bp.targetScale) {
        bp.scale = Math.min(bp.targetScale, bp.scale + dt * 0.85);
        bp.mesh.scale.set(bp.scale, bp.scale, 1);
      }
    }
  }

  private spawnBrassCasing(): void {
    if (this.casings.length > 36) {
      const old = this.casings.shift()!;
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.casingGeo, this.casingMat);
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const fwd = new THREE.Vector3(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    mesh.position.set(
      this.playerPos.x + right.x * 0.28 + fwd.x * 0.35,
      this.playerPos.y + this.currentEyeHeight - 0.16,
      this.playerPos.z + right.z * 0.28 + fwd.z * 0.35
    );
    this.scene.add(mesh);
    this.casings.push({
      mesh,
      vel: right.multiplyScalar(2.4 + Math.random() * 1.4).add(new THREE.Vector3(0, 1.8 + Math.random() * 1.2, 0)),
      rotVel: new THREE.Vector3(14, 18, 12),
      life: 1.8,
    });
  }

  private stepCasings(dt: number): void {
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.vel.y -= 14 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      if (c.mesh.position.y < 0.03) {
        c.mesh.position.y = 0.03;
        c.vel.y *= -0.4;
        c.vel.x *= 0.65;
        c.vel.z *= 0.65;
        c.rotVel.multiplyScalar(0.5);
      }
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.casings.splice(i, 1);
      }
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.065 });
  }

  private stepTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, (t.life / 0.065) * 0.72);
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private renderCamera(dt: number): void {
    const spec = this.slots[this.activeSlot].spec;
    const baseFov = this.isSprinting ? 78 : 72;
    const targetFov = THREE.MathUtils.lerp(baseFov, spec.adsFov, this.adsAmount);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-14 * dt));
      this.camera.updateProjectionMatrix();
    }

    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;

    if (this.inVehicle) {
      // First-person Dirt Bike Cockpit with turning handlebars & gloved arms OR weapon when aiming/firing!
      if (this.inVehicle.type === 'bike' && this.perspective === 'fpp' && this.bikeCockpit) {
        const speedNorm = Math.min(1, Math.abs(this.inVehicle.speed) / this.inVehicle.maxSpeed);
        const isShootingOnBike = this.isAds || this.mouseFiring || this.touchFiring;
        this.camera.position.set(
          this.inVehicle.pos.x + sx,
          1.62 + Math.sin(this.elapsed * 14) * speedNorm * 0.015 + sy,
          this.inVehicle.pos.z
        );
        _euler.set(this.playerPitch, this.playerYaw, -this.inVehicle.steerVisual * speedNorm * 0.14, 'YXZ');
        this.camera.quaternion.setFromEuler(_euler);
        this.bikeCockpit.group.visible = !isShootingOnBike;
        this.bikeCockpit.barPivot.rotation.y = -this.inVehicle.steerVisual * 0.34;
        this.bikeCockpit.speedBar.scale.x = Math.max(0.08, speedNorm);
        if (this.fpRig) {
          this.fpRig.root.visible = isShootingOnBike;
          if (isShootingOnBike) {
            this.fpRig.root.position.set(
              THREE.MathUtils.lerp(0.22, 0, this.adsAmount),
              THREE.MathUtils.lerp(-0.2, -0.09, this.adsAmount),
              THREE.MathUtils.lerp(-0.42, -0.32, this.adsAmount) + this.recoilKickZ
            );
            this.fpRig.weaponPivot.rotation.set(this.recoilKickZ * 1.4, 0, 0);
          }
        }
        return;
      }

      if (this.bikeCockpit) this.bikeCockpit.group.visible = false;
      const back = this.inVehicle.type === 'bike' ? 5.2 : this.inVehicle.type === 'tank' ? 10.2 : 7.8;
      const camH = this.inVehicle.type === 'bike' ? 2.4 : this.inVehicle.type === 'tank' ? 4.8 : 3.7;
      const aimYaw = this.inVehicle.type === 'tank' ? this.playerYaw : this.inVehicle.rotY;
      const cx = this.inVehicle.pos.x + Math.sin(aimYaw) * back + sx;
      const cz = this.inVehicle.pos.z + Math.cos(aimYaw) * back;
      this.camera.position.set(cx, camH + sy, cz);
      this.camera.lookAt(this.inVehicle.pos.x, this.inVehicle.type === 'bike' ? 1.1 : 1.7, this.inVehicle.pos.z);
      return;
    }
    if (this.bikeCockpit) this.bikeCockpit.group.visible = false;

    if (this.phase === 'plane' && this.cargoPlane) {
      const pPos = this.cargoPlane.group.position;
      _euler.set(this.playerPitch * 0.45 - 0.35, this.playerYaw, 0, 'YXZ');
      const offset = new THREE.Vector3(0, 8, 22).applyEuler(_euler);
      this.camera.position.set(pPos.x + offset.x, pPos.y + offset.y, pPos.z + offset.z);
      this.camera.lookAt(pPos.x, pPos.y - 4, pPos.z);
      this.playerRig.root.visible = false;
      return;
    }

    if (this.perspective === 'tpp' || this.phase === 'dead' || this.phase === 'deploying' || this.phase === 'freefall') {
      const dist = this.phase === 'freefall' ? 7.8 : this.phase === 'deploying' ? 7.2 : this.isAds ? 2.4 : 4.2;
      const height = this.phase === 'freefall' ? 4.0 : this.phase === 'deploying' ? 3.5 : this.currentEyeHeight + 0.55;
      _euler.set(this.playerPitch * 0.6, this.playerYaw, 0, 'YXZ');
      const offset = new THREE.Vector3(0.65, 0, dist).applyEuler(_euler);
      const targetPos = new THREE.Vector3(this.playerPos.x + offset.x, Math.max(0.5, this.playerPos.y + height + offset.y), this.playerPos.z + offset.z);
      this.camera.position.lerp(targetPos, 1 - Math.exp(-14 * dt));
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + this.currentEyeHeight - 0.15, this.playerPos.z);
      this.playerRig.root.visible = true;
      return;
    }

    // FPP camera
    const bobY = this.grounded ? Math.sin(this.weaponBobTime * 2) * (this.isSprinting ? 0.045 : 0.018) * (1 - this.adsAmount * 0.85) : 0;
    this.camera.position.set(
      this.playerPos.x + sx,
      this.playerPos.y + this.currentEyeHeight + bobY + sy,
      this.playerPos.z
    );
    _euler.set(this.playerPitch, this.playerYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // First-person weapon positioning & animation
    if (this.fpRig) {
      const isScopeHidden = this.adsAmount > 0.72 && spec.scopeType === 'sniper';
      this.fpRig.root.visible = !isScopeHidden;
      const hipX = 0.24;
      const hipY = -0.22;
      const hipZ = -0.44;
      const adsX = 0;
      const adsY = spec.scopeType === 'reddot' || spec.scopeType === 'holo' || spec.scopeType === 'acog' ? -0.095 : -0.075;
      const adsZ = -0.32;
      const bobX = Math.cos(this.weaponBobTime) * 0.014 * (1 - this.adsAmount * 0.9);
      const reloadDrop = this.isReloading ? -0.18 * Math.sin(this.reloadTimer * Math.PI * 1.4) : 0;
      const switchDrop = this.switchAnim * -0.28;
      const sprintTilt = this.isSprinting ? 0.35 : 0;
      const meleeSwing = this.meleeAnimTimer > 0 ? Math.sin((this.meleeAnimTimer / 0.34) * Math.PI) : 0;

      this.fpRig.root.position.set(
        THREE.MathUtils.lerp(hipX, adsX, this.adsAmount) + bobX - meleeSwing * 0.25,
        THREE.MathUtils.lerp(hipY, adsY, this.adsAmount) + reloadDrop + switchDrop,
        THREE.MathUtils.lerp(hipZ, adsZ, this.adsAmount) + this.recoilKickZ - meleeSwing * 0.14
      );
      this.fpRig.weaponPivot.rotation.set(
        this.recoilKickZ * 1.8 - (this.isReloading ? 0.35 : 0) + meleeSwing * 0.3,
        sprintTilt - meleeSwing * 1.1,
        sprintTilt * 0.6 + (this.isReloading ? 0.4 : 0)
      );

      if (this.muzzleFlashTimer <= 0) {
        this.fpRig.weapon.muzzleFlashSprite.material.opacity = 0;
      }
    }
  }

  private finishMatch(): void {
    if (this.matchFinished) return;
    this.matchFinished = true;
    const mode = this.options.matchConfig.mode;
    const isTeam = this.isTeamMode();
    let victory = false;
    if (mode === 'br') {
      victory = this.phase !== 'dead' && this.bots.every((b) => !b.alive);
    } else if (isTeam) {
      victory = this.alphaScore >= this.bravoScore;
    } else {
      const topBot = Math.max(0, ...this.bots.map((b) => b.kills));
      victory = this.kills >= topBot;
    }

    if (victory) tacticalAudio.playVictory();
    else tacticalAudio.playDefeat();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    const sb = this.buildScoreboard();
    const xpEarned = Math.round(120 + this.kills * 45 + this.headshots * 25 + (victory ? 180 : 60));
    const creditsEarned = Math.round(80 + this.kills * 25 + (victory ? 140 : 40));
    const rankDelta = this.options.matchConfig.isRanked ? (victory ? 32 : -14) : victory ? 12 : 4;
    const aliveEnemies = this.bots.filter((b) => b.alive).length;

    this.onMatchEnd({
      victory,
      mode,
      map: this.options.matchConfig.map,
      isRanked: this.options.matchConfig.isRanked,
      alphaScore: Math.floor(this.alphaScore),
      bravoScore: Math.floor(this.bravoScore),
      placement: mode === 'br' ? aliveEnemies + 1 : undefined,
      kills: this.kills,
      deaths: this.deaths,
      assists: this.assists,
      headshots: this.headshots,
      score: this.score,
      xpEarned,
      creditsEarned,
      rankDelta,
      scoreboard: sb,
      unlockedMissions: [],
    });
  }

  private buildScoreboard(): ScoreboardEntry[] {
    const entries: ScoreboardEntry[] = [
      {
        id: 'player',
        name: this.options.playerName,
        team: 'alpha',
        isPlayer: true,
        kills: this.kills,
        deaths: this.deaths,
        assists: this.assists,
        score: this.score,
        alive: this.phase !== 'dead',
        health: Math.round(this.health),
      },
      ...this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: b.team,
        isPlayer: false,
        kills: b.kills,
        deaths: b.deaths,
        assists: b.assists,
        score: b.score,
        alive: b.alive,
        health: Math.round(b.health),
      })),
    ];
    return entries.sort((a, b) => b.score - a.score || b.kills - a.kills);
  }

  private emitHud(): void {
    const cur = this.slots[this.activeSlot];
    const ab = getAbilityById(this.options.loadout.abilityId);
    const gDef = getGrenadeById(this.selectedGrenade);
    const showEnemiesOnRadar = this.abilityActiveTimer > 0 && ab.id === 'recon_pulse';

    const blips: HudSnapshot['minimapBlips'] = [
      { x: this.playerPos.x, z: this.playerPos.z, team: 'alpha', isPlayer: true, yaw: this.playerYaw },
    ];
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if (bot.team === 'alpha' || showEnemiesOnRadar || bot.pos.distanceTo(this.playerPos) < 20 || this.options.matchConfig.mode === 'training') {
        blips.push({ x: bot.pos.x, z: bot.pos.z, team: bot.team });
      }
    }
    for (const v of this.vehicles) {
      if (!v.occupiedByPlayer) {
        blips.push({
          x: v.pos.x,
          z: v.pos.z,
          team: 'vehicle',
          vehicleType: v.type,
          label: v.type === 'tank' ? 'T' : v.type === 'bike' ? 'B' : 'M',
        });
      }
    }
    for (const p of this.map.pickups) {
      if (p.active) blips.push({ x: p.pos.x, z: p.pos.z, team: 'pickup' });
    }

    const spreadNorm = THREE.MathUtils.lerp(cur.spec.hipSpread, cur.spec.adsSpread, this.adsAmount);
    const aliveCount = (this.phase !== 'dead' ? 1 : 0) + this.bots.filter((b) => b.alive).length;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.options.matchConfig.mode,
      map: this.options.matchConfig.map,
      perspective: this.perspective,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      medkits: this.medkits,
      ammo: cur.ammo,
      magSize: cur.spec.magSize,
      reserve: cur.reserve,
      activeSlot: this.activeSlot,
      weaponId: cur.spec.def.id,
      primaryId: this.slots.primary.spec.def.id,
      secondaryId: this.slots.secondary.spec.def.id,
      meleeId: this.slots.melee.spec.def.id,
      weaponName: cur.spec.def.name,
      primaryName: this.slots.primary.spec.def.name,
      secondaryName: this.slots.secondary.spec.def.name,
      meleeName: this.slots.melee.spec.def.name,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - Math.max(0, this.reloadTimer / cur.spec.reloadTime) : 0,
      isAds: this.isAds,
      adsAmount: this.adsAmount,
      scopeType: cur.spec.scopeType,
      stance: this.stance,
      isSprinting: this.isSprinting,
      isSliding: this.isSliding,
      spreadPx: Math.max(4, Math.min(34, spreadNorm * 420)),
      selectedGrenade: this.selectedGrenade,
      grenadeCounts: { ...this.grenadeCounts },
      isCookingGrenade: this.isCookingGrenade,
      grenadeFuseRatio: this.isCookingGrenade ? Math.min(1, this.grenadeCookTime / gDef.fuseTime) : 0,
      abilityCooldown: this.abilityCooldown,
      abilityMaxCooldown: ab.cooldown,
      abilityActive: this.abilityActiveTimer > 0,
      abilityName: ab.name,
      alphaScore: Math.floor(this.alphaScore),
      bravoScore: Math.floor(this.bravoScore),
      scoreLimit: this.scoreLimit,
      timeRemaining: this.timeRemaining,
      roundNumber: this.roundNumber,
      roundStatusText: this.roundStatusText,
      aliveCount,
      totalCombatants: this.bots.length + 1,
      safeZoneRadius: this.safeZoneRadius,
      safeZoneTargetRadius: this.safeZoneTargetRadius,
      safeZoneCenterX: this.safeZoneCenterX,
      safeZoneCenterZ: this.safeZoneCenterZ,
      inGasZone: this.inGasZone,
      altitude: Math.round(this.altitude),
      parachuteOpen: this.parachuteOpen,
      planeProgress: this.planeProgress,
      bombPlanted: this.bombPlanted,
      bombTimer: this.bombTimer,
      bombSiteLabel: this.bombSiteLabel,
      inVehicle: Boolean(this.inVehicle),
      vehicleType: this.inVehicle ? this.inVehicle.type : null,
      vehicleName: this.inVehicle ? this.inVehicle.name : '',
      vehicleSpeed: this.inVehicle ? Math.round(Math.abs(this.inVehicle.speed) * 3.6) : 0,
      vehicleHealth: this.inVehicle ? this.inVehicle.health : 0,
      vehicleMaxHealth: this.inVehicle ? this.inVehicle.maxHealth : 100,
      vehicleAmmoCooldown: this.inVehicle ? this.inVehicle.cannonCooldown : 0,
      interactPrompt: this.getActiveInteractPrompt(),
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      bloodScreenAlpha: this.bloodScreenAlpha,
      bloodHitId: this.bloodHitId,
      damageAngle: this.damageAngle,
      flashBlind: this.flashBlind,
      stunAmount: this.stunAmount,
      respawnTimer: this.respawnTimer,
      killedBy: this.killedBy,
      kills: this.kills,
      deaths: this.deaths,
      assists: this.assists,
      headshots: this.headshots,
      score: this.score,
      killFeed: [...this.killFeed],
      scoreboard: this.buildScoreboard(),
      objectives: this.objectives.map((o) => ({ ...o })),
      teammates: this.bots
        .filter((b) => b.team === 'alpha')
        .slice(0, 4)
        .map((b) => ({ id: b.id, name: b.name, health: Math.round(b.health), alive: b.alive })),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      mapHalfSize: this.map.halfSize,
      minimapBlips: blips,
      mapWalls: this.map.mapWalls,
      fps: this.currentFps,
      victory: null,
      pointerLocked: this.pointerLocked,
      statusBanner: this.statusBanner,
      lanConnected: Boolean(machLan.connectedPeer),
      lanPeerName: machLan.connectedPeer?.name || '',
      lanLatencyMs: machLan.remoteLatencyMs,
      lanMode: machLan.connectedPeer ? machLan.teamMode : null,
      pttActive: this.remotePttActive,
    });
  }

  public async setPushToTalk(active: boolean): Promise<void> {
    this.remotePttActive = active;
    if (active) await machLan.startPushToTalk();
    else machLan.stopPushToTalk();
  }

  public getGrenadeKills(): number {
    return this.grenadeKills;
  }

  public getCaptures(): number {
    return this.captures;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.timerId);
    this.ro.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    if (this.gyroHandler) window.removeEventListener('deviceorientation', this.gyroHandler);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    dom.removeEventListener('pointermove', this.handleCanvasPointerMove);
    dom.removeEventListener('pointerup', this.handleCanvasPointerUp);
    dom.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    this.unsubLanState?.();
    this.unsubLanPacket?.();
    machLan.stopPushToTalk();
    tacticalAudio.stopAllLoops();
    this.map.dispose();
    this.mats.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) this.container.removeChild(dom);
  }
}
