import * as THREE from 'three';
import { CAMO_OPTIONS, getAttachmentById, getGrenadeById, getSkinById } from '../data';
import { ComputedWeaponSpec, GrenadeType, GunsmithConfig, OperatorCustomization, OperatorDef, WeaponDef } from '../types';
import { getContactShadowTexture, getMuzzleFlashTexture, getSkullMaskTexture, MaterialLibrary } from './materials';

export interface WeaponAssembly {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlashSprite: THREE.Sprite;
  magazineMesh: THREE.Object3D;
  boltMesh: THREE.Object3D;
  spinnerMesh?: THREE.Object3D;
  laserBeam?: THREE.Mesh;
}

export interface OperatorRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  weaponSocket: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  hitMeshes: THREE.Object3D[]; // tagged userData.hitbox = 'head' | 'body' | 'limb'
  weaponAssembly: WeaponAssembly | null;
  setWeapon: (spec: ComputedWeaponSpec) => void;
  setHitTint: (active: boolean) => void;
}

export type OperatorAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'crouch'
  | 'jump'
  | 'slide'
  | 'drive'
  | 'freefall'
  | 'parachute'
  | 'prone'
  | 'aim'
  | 'reload'
  | 'throw'
  | 'melee'
  | 'inspect'
  | 'dead';

/**
 * Builds a detailed multi-part 3D weapon with dynamic Gunsmith attachment meshes and PBR skins.
 */
export function buildWeaponModel(
  def: WeaponDef,
  gunsmith: GunsmithConfig,
  isFirstPerson = false
): WeaponAssembly {
  const skin = getSkinById(gunsmith.skin);
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin.id === 'carbon' ? def.baseColor : skin.bodyColor,
    metalness: skin.metalness,
    roughness: skin.roughness,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    metalness: Math.min(0.95, skin.metalness + 0.15),
    roughness: Math.max(0.2, skin.roughness - 0.1),
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    metalness: 0.88,
    roughness: 0.28,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    metalness: 0.12,
    roughness: 0.72,
  });

  const muzzlePoint = new THREE.Object3D();
  let magazineMesh: THREE.Object3D = new THREE.Group();
  let boltMesh: THREE.Object3D = new THREE.Group();
  let spinnerMesh: THREE.Object3D | undefined;
  let laserBeam: THREE.Mesh | undefined;

  const isMelee = def.slot === 'melee';
  const isPistol = def.bodyStyle === 'pistol' || def.bodyStyle === 'revolver';
  const isRevolver = def.bodyStyle === 'revolver';
  const isSniper = def.bodyStyle === 'sniper';
  const isLmg = def.bodyStyle === 'lmg';
  const isMinigun = def.bodyStyle === 'minigun';
  const isShotgun = def.bodyStyle === 'shotgun';
  const isDoubleBarrel = def.bodyStyle === 'double_barrel';
  const isSmg = def.bodyStyle === 'smg';
  const isBullpup = def.bodyStyle === 'bullpup';

  if (isMinigun) {
    // M134 Hellfire 6-barrel rotary chain-gun
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.28, 12).rotateX(Math.PI / 2), bodyMat);
    housing.position.set(0, 0, 0.06);
    root.add(housing);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.16, 10).rotateX(Math.PI / 2), steelMat);
    motor.position.set(0, -0.058, 0.04);
    root.add(motor);
    // Chainsaw carry handle
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.24), polymerMat);
    handleTop.position.set(0, 0.11, 0.02);
    root.add(handleTop);
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.024), steelMat);
    postF.position.set(0, 0.075, -0.08);
    root.add(postF);
    const postR = postF.clone();
    postR.position.z = 0.12;
    root.add(postR);
    // Rear spade grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.046), polymerMat);
    grip.rotation.x = 0.35;
    grip.position.set(0, -0.04, 0.22);
    root.add(grip);
    // Ammo box drum on side
    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.16), accentMat);
    ammoBox.position.set(-0.1, -0.06, 0.06);
    root.add(ammoBox);
    magazineMesh = ammoBox;
    // Rotating 6-barrel cluster
    const spinner = new THREE.Group();
    spinner.position.set(0, 0, -0.08);
    const barrelLen = 0.56;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bGeo = new THREE.CylinderGeometry(0.011, 0.011, barrelLen, 8).rotateX(Math.PI / 2);
      const b = new THREE.Mesh(bGeo, steelMat);
      b.position.set(Math.cos(a) * 0.038, Math.sin(a) * 0.038, -barrelLen / 2);
      spinner.add(b);
    }
    for (const cz of [-0.14, -0.34, -0.52]) {
      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.028, 12).rotateX(Math.PI / 2), bodyMat);
      clamp.position.set(0, 0, cz);
      spinner.add(clamp);
    }
    root.add(spinner);
    spinnerMesh = spinner;
    muzzlePoint.position.set(0, 0, -0.66);
    root.add(muzzlePoint);
  } else if (isDoubleBarrel) {
    // Sawed-off double-barrel scattergun with walnut grip
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72, metalness: 0.08 });
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.22), woodMat);
    stock.rotation.x = 0.22;
    stock.position.set(0, -0.035, 0.14);
    root.add(stock);
    const breech = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.12), bodyMat);
    breech.position.set(0, 0.01, 0.01);
    root.add(breech);
    const forend = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.18), woodMat);
    forend.position.set(0, -0.012, -0.14);
    root.add(forend);
    for (const dx of [-0.018, 0.018]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.38, 12).rotateX(Math.PI / 2), steelMat);
      tube.position.set(dx, 0.022, -0.22);
      root.add(tube);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.016, 0.045), accentMat);
    band.position.set(0, 0.022, -0.37);
    root.add(band);
    muzzlePoint.position.set(0, 0.022, -0.43);
    root.add(muzzlePoint);
  } else if (isRevolver) {
    // Bloodhound .44 Heavy Magnum Revolver
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.115, 0.048), new THREE.MeshStandardMaterial({ color: 0x56321c, roughness: 0.7 }));
    grip.rotation.x = 0.36;
    grip.position.set(0, -0.055, 0.085);
    root.add(grip);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.064, 0.14), bodyMat);
    frame.position.set(0, 0.015, 0.01);
    root.add(frame);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.062, 12).rotateX(Math.PI / 2), steelMat);
    cyl.position.set(0, 0.014, 0.01);
    root.add(cyl);
    spinnerMesh = cyl;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.2), bodyMat);
    barrel.position.set(0, 0.024, -0.14);
    root.add(barrel);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.18), accentMat);
    rib.position.set(0, 0.048, -0.14);
    root.add(rib);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.022), steelMat);
    hammer.position.set(0, 0.048, 0.072);
    hammer.rotation.x = -0.5;
    root.add(hammer);
    muzzlePoint.position.set(0, 0.026, -0.26);
    root.add(muzzlePoint);
  } else if (isMelee) {
    if (def.bodyStyle === 'axe') {
      // Tactical breaching hatchet
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.42), polymerMat);
      shaft.position.set(0, 0, -0.04);
      root.add(shaft);
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.042, 0.14), accentMat);
      wrap.position.set(0, 0, 0.09);
      root.add(wrap);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.12), steelMat);
      head.position.set(0, 0.03, -0.22);
      root.add(head);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.18, 0.038), accentMat);
      edge.position.set(0, 0.06, -0.265);
      root.add(edge);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4).rotateX(Math.PI / 2), steelMat);
      spike.position.set(0, -0.06, -0.22);
      root.add(spike);
      muzzlePoint.position.set(0, 0.05, -0.32);
      root.add(muzzlePoint);
    } else {
      // Detailed tactical karambit or trench blade
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.13), polymerMat);
      handle.position.set(0, 0, 0.04);
      root.add(handle);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.02), accentMat);
      guard.position.set(0, 0, -0.03);
      root.add(guard);

      const bladeLen = def.bodyStyle === 'blade' ? 0.24 : 0.16;
      const bladeShape = new THREE.Shape();
      if (def.bodyStyle === 'knife') {
        bladeShape.moveTo(0, -0.012);
        bladeShape.quadraticCurveTo(0.08, -0.02, bladeLen, -0.055);
        bladeShape.quadraticCurveTo(0.09, 0.028, 0, 0.016);
      } else {
        bladeShape.moveTo(0, -0.016);
        bladeShape.lineTo(bladeLen * 0.78, -0.018);
        bladeShape.lineTo(bladeLen, 0);
        bladeShape.lineTo(bladeLen * 0.78, 0.018);
        bladeShape.lineTo(0, 0.016);
      }
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
      bladeGeo.rotateY(Math.PI / 2);
      const blade = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 0.96, roughness: 0.18 }));
      blade.position.set(-0.003, 0, -0.035);
      root.add(blade);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.008, bladeLen * 0.65), accentMat);
      spine.position.set(0, 0.015, -0.035 - bladeLen * 0.32);
      root.add(spine);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), accentMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, 0, 0.12);
      root.add(ring);
      muzzlePoint.position.set(0, 0, -0.25);
      root.add(muzzlePoint);
    }
  } else {
    // Firearm dimensions per weapon class
    const recLen = isPistol ? 0.2 : isSmg ? 0.28 : isSniper ? 0.44 : isLmg ? 0.42 : isShotgun ? 0.36 : 0.34;
    const recH = isPistol ? 0.048 : isLmg ? 0.088 : 0.068;
    const recW = isPistol ? 0.032 : isLmg ? 0.064 : 0.048;

    // Upper & lower receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(recW, recH, recLen), bodyMat);
    receiver.position.set(0, 0.012, 0);
    receiver.castShadow = !isFirstPerson;
    root.add(receiver);

    // Accent trim band
    const trim = new THREE.Mesh(new THREE.BoxGeometry(recW + 0.004, 0.012, recLen * 0.72), accentMat);
    trim.position.set(0, 0.022, -0.01);
    root.add(trim);

    // Picatinny rail
    if (!isPistol) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, recLen * 0.92), steelMat);
      rail.position.set(0, recH * 0.5 + 0.016, 0);
      root.add(rail);
    }

    // Pistol grip
    const gripMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.115, 0.044), polymerMat);
    gripMesh.rotation.x = 0.28;
    gripMesh.position.set(0, -0.06, isPistol ? 0.055 : isBullpup ? -0.02 : 0.095);
    root.add(gripMesh);

    // Trigger guard
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.05), steelMat);
    tGuard.position.set(0, -0.034, isPistol ? 0.01 : isBullpup ? -0.065 : 0.052);
    root.add(tGuard);

    // Bolt / Charging handle
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.06), steelMat);
    bolt.position.set(recW * 0.5 + 0.008, 0.024, -0.02);
    root.add(bolt);
    boltMesh = bolt;

    // Barrel attachment variant
    const barrelAtt = getAttachmentById(gunsmith.barrel);
    let barrelLen = isPistol ? 0.1 : isSmg ? 0.16 : isSniper ? 0.44 : isShotgun ? 0.34 : isLmg ? 0.36 : 0.28;
    if (barrelAtt.meshVariant === 'short') barrelLen *= 0.72;
    if (barrelAtt.meshVariant === 'long') barrelLen *= 1.32;
    if (barrelAtt.meshVariant === 'fluted') barrelLen *= 1.14;

    const handguardLen = Math.max(0.08, barrelLen * 0.65);
    const frontZ = -recLen * 0.5;

    if (!isPistol) {
      const hgMat = barrelAtt.meshVariant === 'fluted' ? accentMat : polymerMat;
      const handguard = new THREE.Mesh(
        new THREE.BoxGeometry(recW * 0.88, recH * 0.78, handguardLen),
        hgMat
      );
      handguard.position.set(0, 0.008, frontZ - handguardLen * 0.5);
      root.add(handguard);
    }

    const barrelGeo = new THREE.CylinderGeometry(
      barrelAtt.meshVariant === 'long' || isSniper ? 0.013 : isShotgun ? 0.016 : 0.01,
      barrelAtt.meshVariant === 'long' || isSniper ? 0.014 : isShotgun ? 0.017 : 0.011,
      barrelLen,
      10
    );
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, steelMat);
    barrel.position.set(0, 0.018, frontZ - barrelLen * 0.5);
    root.add(barrel);

    // Shotgun under-tube
    if (isShotgun) {
      const tubeGeo = new THREE.CylinderGeometry(0.014, 0.014, barrelLen * 0.85, 10);
      tubeGeo.rotateX(Math.PI / 2);
      const tube = new THREE.Mesh(tubeGeo, bodyMat);
      tube.position.set(0, -0.012, frontZ - barrelLen * 0.42);
      root.add(tube);
    }

    let muzzleEndZ = frontZ - barrelLen;

    // Muzzle attachment
    const muzzleAtt = getAttachmentById(gunsmith.muzzle);
    if (muzzleAtt.meshVariant === 'suppressor') {
      const supGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.16, 12);
      supGeo.rotateX(Math.PI / 2);
      const sup = new THREE.Mesh(supGeo, polymerMat);
      sup.position.set(0, 0.018, muzzleEndZ - 0.075);
      root.add(sup);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 12).rotateX(Math.PI / 2), accentMat);
      ring.position.set(0, 0.018, muzzleEndZ - 0.03);
      root.add(ring);
      muzzleEndZ -= 0.155;
    } else if (muzzleAtt.meshVariant === 'comp') {
      const comp = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.056), steelMat);
      comp.position.set(0, 0.018, muzzleEndZ - 0.026);
      root.add(comp);
      muzzleEndZ -= 0.056;
    } else if (muzzleAtt.meshVariant === 'flash') {
      const fh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.05, 6).rotateX(Math.PI / 2), steelMat);
      fh.position.set(0, 0.018, muzzleEndZ - 0.022);
      root.add(fh);
      muzzleEndZ -= 0.046;
    }

    muzzlePoint.position.set(0, 0.018, muzzleEndZ - 0.02);
    root.add(muzzlePoint);

    // Stock attachment
    if (!isPistol) {
      const stockAtt = getAttachmentById(gunsmith.stock);
      const stockZ = recLen * 0.5;
      if (stockAtt.meshVariant === 'skeleton') {
        const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.2), steelMat);
        bar1.position.set(0, 0.022, stockZ + 0.1);
        root.add(bar1);
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.19), steelMat);
        bar2.rotation.x = -0.18;
        bar2.position.set(0, -0.012, stockZ + 0.095);
        root.add(bar2);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.105, 0.018), polymerMat);
        pad.position.set(0, -0.005, stockZ + 0.2);
        root.add(pad);
      } else if (stockAtt.meshVariant === 'heavy_stock') {
        const stk = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.088, 0.23), bodyMat);
        stk.position.set(0, -0.004, stockZ + 0.115);
        root.add(stk);
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.026, 0.14), accentMat);
        cheek.position.set(0, 0.044, stockZ + 0.11);
        root.add(cheek);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.024), polymerMat);
        pad.position.set(0, -0.008, stockZ + 0.235);
        root.add(pad);
      } else if (stockAtt.meshVariant === 'tac_stock') {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.19, 8).rotateX(Math.PI / 2), steelMat);
        tube.position.set(0, 0.016, stockZ + 0.095);
        root.add(tube);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.07), polymerMat);
        blade.position.set(0, -0.008, stockZ + 0.17);
        root.add(blade);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.045), accentMat);
        stripe.position.set(0, 0.018, stockZ + 0.17);
        root.add(stripe);
      } else {
        const stk = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, isBullpup ? 0.11 : 0.2), bodyMat);
        stk.position.set(0, -0.004, stockZ + (isBullpup ? 0.055 : 0.1));
        root.add(stk);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.098, 0.02), polymerMat);
        pad.position.set(0, -0.008, stockZ + (isBullpup ? 0.115 : 0.205));
        root.add(pad);
      }
    }

    // Magazine attachment
    const magAtt = getAttachmentById(gunsmith.magazine);
    const magGroup = new THREE.Group();
    const magZ = isPistol ? 0.055 : isBullpup ? 0.1 : -0.045;
    if (magAtt.meshVariant === 'drum_mag' || isLmg) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.068, 16).rotateX(Math.PI / 2), polymerMat);
      drum.position.set(0, -0.068, magZ);
      magGroup.add(drum);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.074, 12).rotateX(Math.PI / 2), accentMat);
      cap.position.set(0, -0.068, magZ);
      magGroup.add(cap);
    } else if (!isShotgun) {
      const magH = magAtt.meshVariant === 'ext_mag' ? 0.18 : isPistol ? 0.095 : 0.13;
      const magW = isPistol ? 0.024 : 0.03;
      const magD = isSniper ? 0.068 : isSmg ? 0.032 : 0.048;
      const mag = new THREE.Mesh(new THREE.BoxGeometry(magW, magH, magD), polymerMat);
      mag.rotation.x = isSmg || isPistol ? 0.12 : 0.22;
      mag.position.set(0, -magH * 0.5 - 0.012, magZ);
      magGroup.add(mag);
      if (magAtt.meshVariant === 'ext_mag') {
        const basePlate = new THREE.Mesh(new THREE.BoxGeometry(magW + 0.008, 0.02, magD + 0.008), accentMat);
        basePlate.position.set(0, -magH - 0.012, magZ + 0.018);
        magGroup.add(basePlate);
      }
    }
    root.add(magGroup);
    magazineMesh = magGroup;

    // Grip / underbarrel attachment
    if (!isPistol) {
      const gripAtt = getAttachmentById(gunsmith.grip);
      const underZ = frontZ - Math.min(0.11, handguardLen * 0.55);
      if (gripAtt.meshVariant === 'vertical') {
        const vg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.095, 10), polymerMat);
        vg.position.set(0, -0.062, underZ);
        root.add(vg);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), accentMat);
        cap.position.set(0, -0.11, underZ);
        root.add(cap);
      } else if (gripAtt.meshVariant === 'angled') {
        const ag = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.09), polymerMat);
        ag.rotation.x = -0.32;
        ag.position.set(0, -0.032, underZ);
        root.add(ag);
      } else if (gripAtt.meshVariant === 'laser') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.065), steelMat);
        box.position.set(recW * 0.5 + 0.014, 0.012, underZ);
        root.add(box);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.007, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff2233 })
        );
        dot.position.set(recW * 0.5 + 0.014, 0.012, underZ - 0.035);
        root.add(dot);
        // Subtle laser beam
        const beamGeo = new THREE.CylinderGeometry(0.0018, 0.0018, isFirstPerson ? 2.4 : 0.85, 4);
        beamGeo.rotateX(Math.PI / 2);
        laserBeam = new THREE.Mesh(
          beamGeo,
          new THREE.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.28, depthWrite: false })
        );
        laserBeam.position.set(recW * 0.5 + 0.014, 0.012, underZ - (isFirstPerson ? 1.24 : 0.46));
        root.add(laserBeam);
      }
    }

    // Optic attachment
    const opticAtt = getAttachmentById(gunsmith.optic);
    const opticY = recH * 0.5 + 0.024;
    if (opticAtt.meshVariant === 'reddot') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.058), polymerMat);
      base.position.set(0, opticY, 0.02);
      root.add(base);
      const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.034, 0.044), steelMat);
      hoodL.position.set(-0.017, opticY + 0.022, 0.02);
      root.add(hoodL);
      const hoodR = hoodL.clone();
      hoodR.position.x = 0.017;
      root.add(hoodR);
      const hoodT = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 0.044), steelMat);
      hoodT.position.set(0, opticY + 0.04, 0.02);
      root.add(hoodT);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
      dot.position.set(0, opticY + 0.023, 0.02);
      root.add(dot);
    } else if (opticAtt.meshVariant === 'holo') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.042, 0.068), polymerMat);
      hood.position.set(0, opticY + 0.02, 0.015);
      root.add(hood);
      const lens = new THREE.Mesh(
        new THREE.PlaneGeometry(0.034, 0.026),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
      );
      lens.position.set(0, opticY + 0.022, -0.021);
      root.add(lens);
      const dot = new THREE.Mesh(new THREE.RingGeometry(0.004, 0.006, 12), new THREE.MeshBasicMaterial({ color: 0xff2233, side: THREE.DoubleSide }));
      dot.position.set(0, opticY + 0.022, -0.018);
      root.add(dot);
    } else if (opticAtt.meshVariant === 'acog') {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.08), steelMat);
      mount.position.set(0, opticY + 0.008, 0.01);
      root.add(mount);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.13, 12).rotateX(Math.PI / 2), bodyMat);
      scope.position.set(0, opticY + 0.034, 0.01);
      root.add(scope);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.04, 12).rotateX(Math.PI / 2), accentMat);
      bell.position.set(0, opticY + 0.034, -0.055);
      root.add(bell);
    } else if (opticAtt.meshVariant === 'sniper') {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.11), steelMat);
      mount.position.set(0, opticY + 0.008, 0);
      root.add(mount);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 12).rotateX(Math.PI / 2), polymerMat);
      tube.position.set(0, opticY + 0.038, 0);
      root.add(tube);
      const front = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.019, 0.075, 14).rotateX(Math.PI / 2), polymerMat);
      front.position.set(0, opticY + 0.038, -0.14);
      root.add(front);
      const rear = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.05, 14).rotateX(Math.PI / 2), polymerMat);
      rear.position.set(0, opticY + 0.038, 0.125);
      root.add(rear);
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.024, 12),
        new THREE.MeshBasicMaterial({ color: 0x1a365d, side: THREE.DoubleSide })
      );
      lens.position.set(0, opticY + 0.038, -0.178);
      root.add(lens);
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 10), accentMat);
      turret.position.set(0, opticY + 0.06, -0.01);
      root.add(turret);
    } else if (!isPistol) {
      // Standard iron sight posts
      const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.014), steelMat);
      fPost.position.set(0, opticY + 0.01, frontZ - 0.08);
      root.add(fPost);
      const rPost = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.02), steelMat);
      rPost.position.set(0, opticY + 0.008, recLen * 0.25);
      root.add(rPost);
    }
  }

  // Muzzle flash sprite
  const muzzleFlashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getMuzzleFlashTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    })
  );
  muzzleFlashSprite.scale.set(0.32, 0.32, 1);
  muzzleFlashSprite.position.copy(muzzlePoint.position);
  root.add(muzzleFlashSprite);

  return { root, muzzlePoint, muzzleFlashSprite, magazineMesh, boltMesh, spinnerMesh, laserBeam };
}

/**
 * Builds a rigged articulated humanoid tactical operator (~1.82m tall, pivoted at ground y=0).
 * Supports full avatar customization (headgear, camo, face mask, accent & visor tints).
 */
export function buildOperatorModel(
  operator: OperatorDef,
  weaponSpec: ComputedWeaponSpec | null,
  teamOverride?: 'alpha' | 'bravo',
  customization?: OperatorCustomization
): OperatorRig {
  const root = new THREE.Group();
  const c = operator.colors;
  const camoDef = customization && customization.camo !== 'default'
    ? CAMO_OPTIONS.find((cm) => cm.id === customization.camo)
    : undefined;
  const accentColor = teamOverride === 'bravo'
    ? 0xd92638
    : teamOverride === 'alpha'
      ? 0x3b82f6
      : (customization ? customization.accentColor : c.accent);
  const visorColor = teamOverride === 'bravo'
    ? 0xd92638
    : (customization ? customization.visorColor : c.visor);
  const headgear = customization && customization.headgear !== 'default'
    ? customization.headgear
    : operator.gearStyle;
  const faceMask = customization ? customization.faceMask : 'balaclava';

  const uniformMat = new THREE.MeshStandardMaterial({ color: camoDef ? camoDef.uniform : c.uniform, roughness: 0.86, metalness: 0.05 });
  const armorMat = new THREE.MeshStandardMaterial({ color: camoDef ? camoDef.armor : c.armor, roughness: 0.52, metalness: 0.42 });
  const rigMat = new THREE.MeshStandardMaterial({ color: camoDef ? camoDef.rig : c.rig, roughness: 0.72, metalness: 0.24 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42, metalness: 0.38 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: camoDef ? camoDef.armor : c.helmet, roughness: 0.46, metalness: 0.44 });
  const visorMat = new THREE.MeshStandardMaterial({ color: visorColor, roughness: 0.14, metalness: 0.85, emissive: visorColor, emissiveIntensity: teamOverride === 'bravo' ? 0.5 : 0.26 });
  const skinMat = new THREE.MeshStandardMaterial({ color: c.skin, roughness: 0.72, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.78, metalness: 0.18 });

  const hitMeshes: THREE.Object3D[] = [];
  const tagHit = (mesh: THREE.Mesh, part: 'head' | 'body' | 'limb') => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.hitbox = part;
    hitMeshes.push(mesh);
    return mesh;
  };

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({ map: getContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.58 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Hips / pelvis pivot at y=0.94
  const hips = new THREE.Group();
  hips.position.set(0, 0.94, 0);
  root.add(hips);

  const pelvis = tagHit(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), uniformMat), 'body');
  pelvis.position.set(0, 0, 0);
  hips.add(pelvis);

  // Tactical belt + pouches
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.23), rigMat);
  belt.position.set(0, 0.04, 0);
  hips.add(belt);
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.08), rigMat);
  pouchL.position.set(-0.19, 0.02, 0.02);
  hips.add(pouchL);
  const holsterR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.09), bootMat);
  holsterR.position.set(0.19, -0.09, 0.01);
  hips.add(holsterR);

  // Torso group
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  const chestMesh = tagHit(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.22), uniformMat), 'body');
  chestMesh.position.set(0, 0.24, 0);
  torso.add(chestMesh);

  // Plate carrier front + back
  const plateF = tagHit(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.06), armorMat), 'body');
  plateF.position.set(0, 0.26, -0.11);
  torso.add(plateF);
  const plateB = tagHit(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.05), armorMat), 'body');
  plateB.position.set(0, 0.26, 0.11);
  torso.add(plateB);

  // Magazine pouches on chest
  for (let i = -1; i <= 1; i++) {
    const mp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.045), rigMat);
    mp.position.set(i * 0.085, 0.17, -0.145);
    torso.add(mp);
  }
  // Crimson / team faction chevron patch
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.012), accentMat);
  patch.position.set(0, 0.35, -0.144);
  torso.add(patch);

  // Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.12), rigMat);
  pack.position.set(0, 0.26, 0.185);
  torso.add(pack);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.32, 6), bootMat);
  radioAnt.position.set(-0.09, 0.52, 0.19);
  torso.add(radioAnt);

  // Collar / Neck
  const neck = tagHit(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.1, 10), uniformMat), 'head');
  neck.position.set(0, 0.49, 0);
  torso.add(neck);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const cranium = tagHit(new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), skinMat), 'head');
  cranium.scale.set(0.92, 1.06, 0.98);
  cranium.position.set(0, 0.08, 0);
  head.add(cranium);

  // Face mask variant (balaclava, skull ghost, shemagh, or open)
  if (faceMask === 'skull') {
    const maskMat = new THREE.MeshStandardMaterial({ map: getSkullMaskTexture(), roughness: 0.82, metalness: 0.05 });
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.125, 0.185), maskMat);
    mask.position.set(0, 0.032, -0.022);
    head.add(mask);
  } else if (faceMask === 'shemagh') {
    const wrapMat = new THREE.MeshStandardMaterial({ color: 0x6b5c49, roughness: 0.92, metalness: 0.02 });
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.14, 12), wrapMat);
    wrap.position.set(0, 0.015, -0.01);
    head.add(wrap);
  } else if (faceMask === 'balaclava') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.192, 0.122, 0.182), rigMat);
    mask.position.set(0, 0.03, -0.02);
    head.add(mask);
  }

  // Headgear variant (supports full customization)
  if (headgear === 'beret') {
    const beret = tagHit(new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 8), helmetMat), 'head');
    beret.scale.set(1.06, 0.56, 1.08);
    beret.position.set(-0.01, 0.17, 0.01);
    beret.rotation.z = 0.18;
    head.add(beret);
  } else if (headgear === 'hood') {
    const hood = tagHit(new THREE.Mesh(new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), rigMat), 'head');
    hood.scale.set(1.08, 1.08, 1.15);
    hood.position.set(0, 0.1, 0.025);
    head.add(hood);
  } else if (headgear === 'bare') {
    // Tactical hair / stubble cap only
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 }));
    hair.position.set(0, 0.095, 0.005);
    head.add(hair);
  } else {
    const isHeavy = headgear === 'heavy';
    const helmet = tagHit(new THREE.Mesh(new THREE.SphereGeometry(isHeavy ? 0.148 : 0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat), 'head');
    helmet.scale.set(1.02, 1.04, 1.08);
    helmet.position.set(0, 0.105, 0.01);
    head.add(helmet);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(isHeavy ? 0.27 : 0.24, 0.026, isHeavy ? 0.27 : 0.25), armorMat);
    rim.position.set(0, 0.1, 0);
    head.add(rim);
    // Side ear comms / rails
    for (const dx of [-0.125, 0.125]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 8).rotateZ(Math.PI / 2), bootMat);
      ear.position.set(dx, 0.085, 0.01);
      head.add(ear);
    }
  }

  // Visor / goggles
  if (headgear !== 'bare') {
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.188, headgear === 'visor' ? 0.072 : 0.056, 0.062), visorMat);
    goggles.position.set(0, 0.095, -0.106);
    head.add(goggles);
  }

  if (headgear === 'nvg') {
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.038, 0.048), bootMat);
    mount.position.set(0, 0.155, -0.128);
    head.add(mount);
    for (const dx of [-0.034, 0.034]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.092, 8).rotateX(Math.PI / 2 - 0.52), bootMat);
      tube.position.set(dx, 0.19, -0.15);
      head.add(tube);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      lens.position.set(dx, 0.21, -0.19);
      lens.rotation.y = Math.PI;
      head.add(lens);
    }
  } else if (headgear === 'gas') {
    const maskFront = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.082, 0.072), bootMat);
    maskFront.position.set(0, 0.018, -0.122);
    head.add(maskFront);
    for (const dx of [-0.062, 0.062]) {
      const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 10).rotateX(Math.PI / 2), accentMat);
      filter.position.set(dx, 0.008, -0.135);
      head.add(filter);
    }
  } else if (headgear === 'heavy') {
    const jawGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.14), armorMat);
    jawGuard.position.set(0, 0.025, -0.09);
    head.add(jawGuard);
  }

  // Team / Operator shoulders & arms
  const makeArm = (side: -1 | 1) => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.24, 0.4, 0);
    torso.add(upper);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.14), operator.gearStyle === 'heavy' ? armorMat : uniformMat);
    pad.position.set(side * 0.02, -0.02, 0);
    upper.add(pad);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.03, 0.09), accentMat);
    stripe.position.set(side * 0.02, -0.03, 0);
    upper.add(stripe);

    const bicep = tagHit(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.26, 8), uniformMat), 'limb');
    bicep.position.set(0, -0.16, 0);
    upper.add(bicep);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.28, 0);
    upper.add(forearm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), armorMat);
    forearm.add(elbow);

    const armLower = tagHit(new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.25, 8), uniformMat), 'limb');
    armLower.position.set(0, -0.13, 0);
    forearm.add(armLower);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.08, 0.065), bootMat);
    glove.position.set(0, -0.27, 0);
    forearm.add(glove);

    return { upper, forearm };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0.02, -0.28, -0.06);
  rightArm.forearm.add(weaponSocket);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.11, -0.05, 0);
    hips.add(thigh);

    const upperLeg = tagHit(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.44, 8), uniformMat), 'limb');
    upperLeg.position.set(0, -0.22, 0);
    thigh.add(upperLeg);

    const shin = new THREE.Group();
    shin.position.set(0, -0.44, 0);
    thigh.add(shin);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.08), armorMat);
    kneePad.position.set(0, 0, -0.045);
    shin.add(kneePad);

    const calf = tagHit(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.4, 8), uniformMat), 'limb');
    calf.position.set(0, -0.2, 0);
    shin.add(calf);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.11, 0.25), bootMat);
    boot.position.set(0, -0.41, -0.055);
    boot.castShadow = true;
    shin.add(boot);

    return { thigh, shin };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let weaponAssembly: WeaponAssembly | null = null;
  const setWeapon = (spec: ComputedWeaponSpec) => {
    if (weaponAssembly) {
      weaponSocket.remove(weaponAssembly.root);
    }
    weaponAssembly = buildWeaponModel(spec.def, spec.config, false);
    weaponAssembly.root.scale.setScalar(1.08);
    weaponAssembly.root.rotation.set(Math.PI / 2 - 0.15, 0, 0);
    weaponSocket.add(weaponAssembly.root);
  };

  if (weaponSpec) setWeapon(weaponSpec);

  const originalColors = new Map<THREE.MeshStandardMaterial, number>();
  const setHitTint = (active: boolean) => {
    torso.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (!mat || !mat.emissive) return;
        if (!originalColors.has(mat)) originalColors.set(mat, mat.emissive.getHex());
        if (active) {
          mat.emissive.setHex(0xaa1111);
          mat.emissiveIntensity = 0.65;
        } else {
          mat.emissive.setHex(originalColors.get(mat) || 0x000000);
          mat.emissiveIntensity = 0.35;
        }
      }
    });
  };

  return {
    root,
    hips,
    torso,
    head,
    leftUpperArm: leftArm.upper,
    leftForearm: leftArm.forearm,
    rightUpperArm: rightArm.upper,
    rightForearm: rightArm.forearm,
    weaponSocket,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    hitMeshes,
    weaponAssembly,
    setWeapon,
    setHitTint,
  };
}

/**
 * Procedural animation solver keeping joints naturally blended without snapping or floating feet.
 */
export function updateOperatorAnimation(
  rig: OperatorRig,
  state: OperatorAnimState,
  time: number,
  speedRatio = 0,
  dt = 0.016
): void {
  const k = 1 - Math.exp(-12 * dt);
  const damp = (cur: number, target: number) => cur + (target - cur) * k;

  let hipsY = 0.94;
  let hipsRotX = 0;
  let torsoX = 0;
  let torsoY = 0;
  let headX = 0;
  let headY = 0;
  let lThighX = 0;
  let rThighX = 0;
  let lShinX = 0;
  let rShinX = 0;
  let lArmX = 0.35;
  let lArmZ = -0.18;
  let lForeX = 0.85;
  let rArmX = 0.65;
  let rArmZ = 0.12;
  let rForeX = 0.72;

  const breath = Math.sin(time * 2.1);

  if (state === 'dead') {
    hipsY = 0.18;
    hipsRotX = -Math.PI / 2 + 0.05;
    lArmX = 0.4;
    rArmX = -0.2;
    lThighX = 0.25;
    rThighX = -0.1;
  } else if (state === 'prone') {
    hipsY = 0.22;
    hipsRotX = -1.35;
    headX = 1.15;
    rArmX = 1.55;
    lArmX = 1.45;
  } else if (state === 'crouch') {
    // Deep realistic tactical squat / crouch with grounded stance
    hipsY = 0.56;
    hipsRotX = 0.12;
    torsoX = 0.28 + breath * 0.02;
    torsoY = -0.18;
    headX = -0.24;
    headY = 0.18;
    lThighX = -1.18;
    lShinX = 1.48;
    rThighX = -0.78;
    rShinX = 1.24;
    rArmX = 1.28;
    rForeX = 0.38;
    lArmX = 1.24;
    lArmZ = 0.36;
    lForeX = 0.52;
  } else if (state === 'jump') {
    // Dynamic airborne jump tuck pose
    hipsY = 1.02;
    torsoX = 0.18;
    lThighX = -0.75;
    lShinX = 1.15;
    rThighX = -0.45;
    rShinX = 0.92;
    rArmX = 1.25;
    lArmX = 1.18;
    lArmZ = -0.15;
    lForeX = 0.72;
  } else if (state === 'slide') {
    hipsY = 0.44;
    hipsRotX = -0.58;
    torsoX = -0.12;
    lThighX = -0.82;
    lShinX = 0.18;
    rThighX = 0.35;
    rShinX = 1.15;
    rArmX = 1.35;
    lArmX = 0.5;
    lArmZ = -0.45;
  } else if (state === 'drive') {
    hipsY = 0.68;
    torsoX = 0.16;
    lThighX = -1.35;
    rThighX = -1.35;
    lShinX = 1.12;
    rShinX = 1.12;
    lArmX = 1.15;
    lArmZ = 0.18;
    lForeX = 0.45;
    rArmX = 1.15;
    rArmZ = -0.18;
    rForeX = 0.45;
  } else if (state === 'freefall') {
    // Spread-eagle skydiving posture
    hipsY = 0.94;
    hipsRotX = 1.28;
    headX = -0.85;
    lThighX = 0.25 + Math.sin(time * 8) * 0.08;
    rThighX = 0.25 - Math.sin(time * 8) * 0.08;
    lShinX = 0.72;
    rShinX = 0.72;
    lArmX = 0.65;
    lArmZ = -0.95;
    lForeX = 0.55;
    rArmX = 0.65;
    rArmZ = 0.95;
    rForeX = 0.55;
  } else if (state === 'parachute') {
    // Harness hang steering toggles
    hipsY = 0.94;
    torsoX = 0.08;
    lThighX = -0.45 + Math.sin(time * 2.5) * 0.08;
    rThighX = -0.35 - Math.sin(time * 2.5) * 0.08;
    lShinX = 0.55;
    rShinX = 0.48;
    lArmX = 2.45;
    lArmZ = -0.22;
    lForeX = 0.35;
    rArmX = 2.45;
    rArmZ = 0.22;
    rForeX = 0.35;
  } else if (state === 'walk' || state === 'run' || state === 'sprint') {
    const freq = state === 'sprint' ? 12.5 : state === 'run' ? 9.5 : 6.8;
    const amp = state === 'sprint' ? 0.85 : state === 'run' ? 0.65 : 0.42;
    const swing = Math.sin(time * freq);
    const bounce = Math.abs(Math.sin(time * freq)) * (state === 'sprint' ? 0.06 : 0.035);
    hipsY = 0.94 + bounce * Math.max(0.4, speedRatio);
    torsoX = state === 'sprint' ? 0.22 : 0.08;
    lThighX = swing * amp;
    rThighX = -swing * amp;
    lShinX = Math.max(0, -swing * amp * 0.95);
    rShinX = Math.max(0, swing * amp * 0.95);
    if (state === 'sprint') {
      rArmX = 0.95 + Math.cos(time * freq) * 0.14;
      rForeX = 0.95;
      lArmX = 0.85 - Math.cos(time * freq) * 0.18;
      lForeX = 0.85;
      torsoY = -0.18;
    } else {
      rArmX = 1.05 + swing * 0.06;
      rForeX = 0.55;
      lArmX = 1.08 + swing * 0.05;
      lArmZ = 0.34;
      lForeX = 0.68;
    }
  } else if (state === 'aim') {
    hipsY = 0.93 + breath * 0.008;
    torsoX = 0.06;
    torsoY = -0.22;
    headY = 0.22;
    rArmX = 1.48;
    rArmZ = -0.05;
    rForeX = 0.14;
    lArmX = 1.38;
    lArmZ = 0.42;
    lForeX = 0.35;
  } else if (state === 'reload') {
    const phase = (time * 1.4) % 1;
    hipsY = 0.93 + breath * 0.01;
    torsoX = 0.1;
    rArmX = 1.05;
    rForeX = 0.55;
    lArmX = 0.9 + Math.sin(phase * Math.PI * 2) * 0.42;
    lArmZ = 0.38;
    lForeX = 0.95;
    headX = -0.2;
  } else if (state === 'throw') {
    const s = Math.sin(time * 6);
    rArmX = 2.1 + s * 0.6;
    rForeX = 0.45;
    torsoY = -0.25 + s * 0.3;
    lArmX = 1.2;
    lArmZ = -0.25;
  } else if (state === 'melee') {
    const s = Math.sin(time * 10);
    rArmX = 1.55;
    rArmZ = -0.35 + s * 0.9;
    rForeX = 0.35;
    torsoY = s * 0.45;
  } else if (state === 'inspect') {
    hipsY = 0.94 + breath * 0.012;
    torsoY = Math.sin(time * 1.2) * 0.18;
    headY = Math.sin(time * 1.2) * -0.14;
    rArmX = 1.18 + Math.sin(time * 2.2) * 0.15;
    rArmZ = -0.22 + Math.cos(time * 1.7) * 0.12;
    rForeX = 0.85;
    lArmX = 0.95;
    lArmZ = 0.45;
    lForeX = 0.9;
  } else {
    // Tactical idle breathing holding rifle at ready
    hipsY = 0.94 + breath * 0.01;
    torsoX = breath * 0.018;
    torsoY = -0.16;
    headY = 0.14 + Math.sin(time * 0.85) * 0.06;
    rArmX = 0.92 + breath * 0.025;
    rArmZ = 0.05;
    rForeX = 0.68;
    lArmX = 0.95 + breath * 0.02;
    lArmZ = 0.36;
    lForeX = 0.78;
    lThighX = -0.06;
    rThighX = 0.08;
  }

  rig.hips.position.y = damp(rig.hips.position.y, hipsY);
  rig.hips.rotation.x = damp(rig.hips.rotation.x, hipsRotX);
  rig.torso.rotation.x = damp(rig.torso.rotation.x, torsoX);
  rig.torso.rotation.y = damp(rig.torso.rotation.y, torsoY);
  rig.head.rotation.x = damp(rig.head.rotation.x, headX);
  rig.head.rotation.y = damp(rig.head.rotation.y, headY);
  rig.leftThigh.rotation.x = damp(rig.leftThigh.rotation.x, lThighX);
  rig.rightThigh.rotation.x = damp(rig.rightThigh.rotation.x, rThighX);
  rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, lShinX);
  rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, rShinX);
  rig.leftUpperArm.rotation.x = damp(rig.leftUpperArm.rotation.x, lArmX);
  rig.leftUpperArm.rotation.z = damp(rig.leftUpperArm.rotation.z, lArmZ);
  rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, lForeX);
  rig.rightUpperArm.rotation.x = damp(rig.rightUpperArm.rotation.x, rArmX);
  rig.rightUpperArm.rotation.z = damp(rig.rightUpperArm.rotation.z, rArmZ);
  rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, rForeX);
}

/**
 * Builds the first-person gloved tactical arms & weapon assembly mounted to camera.
 */
export function buildFirstPersonRig(
  operator: OperatorDef,
  spec: ComputedWeaponSpec,
  customization?: OperatorCustomization
): {
  root: THREE.Group;
  weaponPivot: THREE.Group;
  weapon: WeaponAssembly;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
} {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  root.add(weaponPivot);

  const weapon = buildWeaponModel(spec.def, spec.config, true);
  weaponPivot.add(weapon.root);

  const camoDef = customization && customization.camo !== 'default'
    ? CAMO_OPTIONS.find((cm) => cm.id === customization.camo)
    : undefined;
  const sleeveMat = new THREE.MeshStandardMaterial({ color: camoDef ? camoDef.uniform : operator.colors.uniform, roughness: 0.85 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.65, metalness: 0.15 });
  const skinMat = new THREE.MeshStandardMaterial({ color: operator.colors.skin, roughness: 0.72 });

  const rightArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.088, 0.38), sleeveMat);
  rSleeve.position.set(0.06, -0.09, 0.24);
  rSleeve.rotation.set(0.18, -0.16, 0);
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.085), gloveMat);
  rHand.position.set(0.015, -0.055, 0.09);
  rightArm.add(rHand);
  weaponPivot.add(rightArm);

  const leftArm = new THREE.Group();
  if (spec.def.bodyStyle !== 'pistol') {
    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.42), sleeveMat);
    lSleeve.position.set(-0.14, -0.095, 0.08);
    lSleeve.rotation.set(0.24, 0.52, 0);
    leftArm.add(lSleeve);
    const lWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.05, 8).rotateX(Math.PI / 2), skinMat);
    lWrist.position.set(-0.04, -0.05, -0.09);
    leftArm.add(lWrist);
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.058, 0.082), gloveMat);
    lHand.position.set(-0.018, -0.042, -0.13);
    leftArm.add(lHand);
  }
  weaponPivot.add(leftArm);

  return { root, weaponPivot, weapon, leftArm, rightArm };
}

export function buildGrenadeModel(type: GrenadeType): THREE.Group {
  const def = getGrenadeById(type);
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.48, metalness: 0.52 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.3, metalness: 0.85 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: type === 'frag' ? 0xd92638 : type === 'flash' ? 0xfacc15 : type === 'smoke' ? 0xe5e7eb : 0x38bdf8,
    roughness: 0.4,
    metalness: 0.25,
  });

  if (type === 'frag') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat);
    body.scale.set(1, 1.18, 1);
    g.add(body);
  } else {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 10), bodyMat);
    g.add(cyl);
  }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.04, 10), bandMat);
  band.position.y = 0.02;
  g.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.06, 8), metalMat);
  cap.position.y = 0.14;
  g.add(cap);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.04), metalMat);
  lever.position.set(0.075, 0.07, 0);
  lever.rotation.z = -0.25;
  g.add(lever);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

/**
 * Composite armored tactical vehicle (MRAP-inspired) with wheels, turret, lights, and interior silhouette.
 */
export function buildArmoredVehicle(mats: MaterialLibrary): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3c4338, roughness: 0.62, metalness: 0.45 });
  const trimMat = mats.metalDark;
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.12, metalness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.92, metalness: 0.06 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.72, 5.1), hullMat);
  chassis.position.y = 0.92;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.02, 3.2), hullMat);
  cabin.position.set(0, 1.72, 0.3);
  cabin.castShadow = true;
  group.add(cabin);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 1.5), hullMat);
  hood.position.set(0, 1.42, -1.75);
  hood.rotation.x = 0.12;
  group.add(hood);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.48, 0.08), glassMat);
  windshield.position.set(0, 1.78, -1.3);
  windshield.rotation.x = -0.2;
  group.add(windshield);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.34, 0.36), trimMat);
  bumper.position.set(0, 0.72, -2.55);
  group.add(bumper);

  // Roof turret ring
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.32, 12), trimMat);
  turret.position.set(0, 2.34, 0.25);
  group.add(turret);
  const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 8).rotateX(Math.PI / 2), trimMat);
  mg.position.set(0, 2.48, -0.4);
  group.add(mg);

  // Headlights
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
  for (const dx of [-0.9, 0.9]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), lightMat);
    hl.position.set(dx, 1.05, -2.56);
    group.add(hl);
  }

  // Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelCoords = [
    [-1.32, 0.56, -1.62],
    [1.32, 0.56, -1.62],
    [-1.32, 0.56, 1.55],
    [1.32, 0.56, 1.55],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = new THREE.Group();
    w.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.42, 14).rotateZ(Math.PI / 2), tireMat);
    tire.castShadow = true;
    w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 8).rotateZ(Math.PI / 2), trimMat);
    w.add(rim);
    group.add(w);
    wheels.push(w);
  }

  return { group, wheels };
}

/** High-speed tactical dirt bike / moto with aggressive frame & knobby tires. */
export function buildDirtBike(mats: MaterialLibrary): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9c1b28, roughness: 0.44, metalness: 0.38 });
  const frameMat = mats.metalDark;
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.94, metalness: 0.05 });

  // Main tubular frame & fuel tank
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 1.48), frameMat);
  frame.position.set(0, 0.78, 0);
  frame.castShadow = true;
  group.add(frame);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.72), bodyMat);
  tank.position.set(0, 1.04, -0.18);
  tank.rotation.x = 0.18;
  group.add(tank);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.82), tireMat);
  seat.position.set(0, 0.94, 0.42);
  group.add(seat);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.52), bodyMat);
  tail.position.set(0, 1.02, 0.96);
  tail.rotation.x = 0.22;
  group.add(tail);

  // Front forks + handlebars + headlight
  const forks = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.88, 0.1), frameMat);
  forks.position.set(0, 0.84, -0.78);
  forks.rotation.x = -0.34;
  group.add(forks);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 8).rotateZ(Math.PI / 2), frameMat);
  bar.position.set(0, 1.24, -0.58);
  group.add(bar);

  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  hl.position.set(0, 1.12, -0.86);
  group.add(hl);

  // Exhaust pipe
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8).rotateX(Math.PI / 2 - 0.12), new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.86, roughness: 0.28 }));
  pipe.position.set(0.26, 0.72, 0.52);
  group.add(pipe);

  const wheels: THREE.Object3D[] = [];
  for (const wz of [-0.94, 0.86]) {
    const w = new THREE.Group();
    w.position.set(0, 0.44, wz);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.11, 8, 16).rotateY(Math.PI / 2), tireMat);
    tire.castShadow = true;
    w.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10).rotateZ(Math.PI / 2), frameMat);
    w.add(rim);
    group.add(w);
    wheels.push(w);
  }

  return { group, wheels };
}

/** Heavy Main Battle Tank with sloped armor hull, tracks, rotating turret & recoiling 120mm cannon. */
export function buildBattleTank(mats: MaterialLibrary): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  turret: THREE.Group;
  barrel: THREE.Group;
  muzzlePoint: THREE.Object3D;
} {
  const group = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x3b4036, roughness: 0.65, metalness: 0.55 });
  const darkMat = mats.metalDark;
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xb91c2d, roughness: 0.48, metalness: 0.35 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.92, metalness: 0.25 });

  // Hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.96, 5.8), armorMat);
  hull.position.set(0, 1.02, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const glacis = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.45, 1.4), armorMat);
  glacis.position.set(0, 1.18, -3.15);
  glacis.rotation.x = 0.42;
  group.add(glacis);

  // Side armored track skirts + tracks
  const wheels: THREE.Object3D[] = [];
  for (const sx of [-1.62, 1.62]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.92, 6.2), trackMat);
    track.position.set(sx, 0.52, 0);
    track.castShadow = true;
    group.add(track);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 5.9), armorMat);
    skirt.position.set(sx + Math.sign(sx) * 0.3, 0.92, 0);
    group.add(skirt);
    for (let z = -2.3; z <= 2.3; z += 1.15) {
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 10).rotateZ(Math.PI / 2), darkMat);
      rw.position.set(sx, 0.38, z);
      group.add(rw);
      wheels.push(rw);
    }
  }

  // Headlights
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xffeeb0 });
  for (const dx of [-1.15, 1.15]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.1), hlMat);
    hl.position.set(dx, 1.12, -3.0);
    group.add(hl);
  }

  // Rotating turret
  const turret = new THREE.Group();
  turret.position.set(0, 1.56, 0.15);
  group.add(turret);

  const turretBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.76, 3.15), armorMat);
  turretBase.position.set(0, 0.38, 0.25);
  turretBase.castShadow = true;
  turret.add(turretBase);

  const bustle = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 1.15), darkMat);
  bustle.position.set(0, 0.44, 2.05);
  turret.add(bustle);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 0.85), accentMat);
  stripe.position.set(0, 0.56, 0.4);
  turret.add(stripe);

  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.16, 10), darkMat);
  hatch.position.set(0.42, 0.84, 0.15);
  turret.add(hatch);

  // Recoiling 120mm cannon barrel group
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.42, -1.25);
  turret.add(barrel);

  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.5), darkMat);
  barrel.add(mantlet);

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.1, 12).rotateX(Math.PI / 2), armorMat);
  tube.position.set(0, 0, -2.05);
  tube.castShadow = true;
  barrel.add(tube);

  const boreEvac = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.62, 12).rotateX(Math.PI / 2), darkMat);
  boreEvac.position.set(0, 0, -1.65);
  barrel.add(boreEvac);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, -4.25);
  barrel.add(muzzlePoint);

  return { group, wheels, turret, barrel, muzzlePoint };
}

/** Floating overhead amber marker ring for unoccupied vehicles so they are unmistakable. */
export function buildVehicleBeacon(color = 0xe5a00d): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 16),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.55, 4).rotateX(Math.PI),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
  );
  arrow.position.y = 0.45;
  g.add(arrow);
  return g;
}

/** C-130-style military cargo drop aircraft with 4 spinning propellers & open tail ramp. */
export function buildCargoPlane(): { group: THREE.Group; propellers: THREE.Object3D[] } {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.58, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.62, metalness: 0.65 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.45, metalness: 0.25 });

  // Fuselage aligned along -Z forward
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 16, 14).rotateX(Math.PI / 2), hullMat);
  group.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.15, 12, 10), hullMat);
  nose.scale.set(1, 0.85, 1.5);
  nose.position.set(0, -0.15, -8.2);
  group.add(nose);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.4), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  cockpit.position.set(0, 0.95, -9.4);
  cockpit.rotation.x = 0.28;
  group.add(cockpit);

  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(2.15, 6.5, 12).rotateX(Math.PI / 2), hullMat);
  tailCone.position.set(0, 0.2, 11.2);
  group.add(tailCone);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.2, 4.4), hullMat);
  fin.position.set(0, 3.6, 10.6);
  group.add(fin);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.9, 4.42), stripeMat);
  finStripe.position.set(0, 5.2, 10.6);
  group.add(finStripe);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.34, 2.6), hullMat);
  hStab.position.set(0, 0.8, 11.2);
  group.add(hStab);

  // High wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(26, 0.52, 4.2), hullMat);
  wing.position.set(0, 1.85, -1.2);
  group.add(wing);

  // Nav lights
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
  redLight.position.set(-13.1, 1.9, -1.2);
  group.add(redLight);
  const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenLight.position.set(13.1, 1.9, -1.2);
  group.add(greenLight);

  // 4 turboprop engines + spinning blades
  const propellers: THREE.Object3D[] = [];
  for (const ex of [-8.8, -4.6, 4.6, 8.8]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 3.4, 10).rotateX(Math.PI / 2), darkMat);
    nacelle.position.set(ex, 1.25, -2.5);
    group.add(nacelle);
    const prop = new THREE.Group();
    prop.position.set(ex, 1.25, -4.35);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.08), darkMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.08), darkMat);
    prop.add(b1, b2);
    group.add(prop);
    propellers.push(prop);
  }

  return { group, propellers };
}

/** Ribbed tactical ram-air parachute canopy with suspension cords attached to operator shoulders. */
export function buildParachuteCanopy(): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: 0x9c1b28, roughness: 0.85, side: THREE.DoubleSide });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.85, side: THREE.DoubleSide });

  const arc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 4.8, 16, 1, true, Math.PI * 0.15, Math.PI * 0.7).rotateZ(Math.PI / 2),
    mainMat
  );
  arc.scale.set(1.15, 0.48, 0.75);
  arc.position.set(0, 2.55, 0);
  g.add(arc);

  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(3.24, 3.24, 1.1, 16, 1, true, Math.PI * 0.15, Math.PI * 0.7).rotateZ(Math.PI / 2),
    trimMat
  );
  stripe.scale.set(1.15, 0.48, 0.75);
  stripe.position.set(0, 2.55, 0);
  g.add(stripe);

  // Suspension lines
  const cordMat = new THREE.LineBasicMaterial({ color: 0x262626 });
  for (const sx of [-2.4, -1.2, 0, 1.2, 2.4]) {
    for (const sz of [-0.6, 0.6]) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sx > 0 ? 0.18 : -0.18, 1.38, 0),
        new THREE.Vector3(sx, 3.45, sz),
      ]);
      g.add(new THREE.Line(geo, cordMat));
    }
  }
  return g;
}

export function buildContainer(mats: MaterialLibrary, variant: 'olive' | 'rust' | 'blue' = 'olive'): THREE.Group {
  const g = new THREE.Group();
  const mat = variant === 'rust' ? mats.containerRust : variant === 'blue' ? mats.containerBlue : mats.containerOlive;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 6.2), mat);
  body.position.y = 1.4;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Corner steel posts
  for (const dx of [-1.26, 1.26]) {
    for (const dz of [-3.06, 3.06]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.86, 0.16), mats.metalDark);
      post.position.set(dx, 1.43, dz);
      g.add(post);
    }
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 6.28), mats.metalDark);
  rail.position.y = 2.8;
  g.add(rail);
  return g;
}

export function buildSandbagWall(mats: MaterialLibrary, length = 3.6): THREE.Group {
  const g = new THREE.Group();
  const rows = 3;
  const cols = Math.max(2, Math.round(length / 0.85));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.56), mats.sandbag);
      const offset = (r % 2) * 0.25 - 0.12;
      bag.position.set((c - (cols - 1) / 2) * 0.8 + offset, 0.17 + r * 0.32, 0);
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }
  return g;
}

export function buildGuardTower(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Four legs
  for (const dx of [-1.7, 1.7]) {
    for (const dz of [-1.7, 1.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.32), mats.wood);
      leg.position.set(dx, 2.3, dz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  // Platform deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 4.4), mats.concreteDark);
  deck.position.y = 4.6;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);
  // Half walls
  for (const [x, z, w, d] of [
    [0, -2.05, 4.4, 0.22],
    [0, 2.05, 4.4, 0.22],
    [-2.05, 0, 0.22, 4.0],
    [2.05, 0, 0.22, 4.0],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, d), mats.corrugatedWall);
    rail.position.set(x, 5.25, z);
    g.add(rail);
  }
  // Roof posts & roof
  for (const dx of [-1.95, 1.95]) {
    for (const dz of [-1.95, 1.95]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), mats.metalDark);
      p.position.set(dx, 6.0, dz);
      g.add(p);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 4.8), mats.rustSteel);
  roof.position.y = 7.4;
  roof.castShadow = true;
  g.add(roof);
  return g;
}

export function buildPineTree(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 4.6, 7), mats.bark);
  trunk.position.y = 2.3;
  trunk.castShadow = true;
  g.add(trunk);
  const tiers = [
    [2.4, 3.6, 4.2],
    [1.9, 3.2, 6.1],
    [1.35, 2.8, 7.9],
    [0.85, 2.2, 9.4],
  ];
  for (const [rad, h, y] of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), mats.foliage);
    cone.position.y = y;
    cone.castShadow = true;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildShippingCrane(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xb88628, roughness: 0.56, metalness: 0.48 });
  for (const dx of [-3.2, 3.2]) {
    for (const dz of [-1.8, 1.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 16, 0.65), yellow);
      leg.position.set(dx, 8, dz);
      g.add(leg);
    }
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.1, 4.6), yellow);
  cross.position.y = 16.2;
  g.add(cross);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.0, 1.6), yellow);
  boom.position.set(6, 17.5, 0);
  boom.rotation.z = 0.08;
  g.add(boom);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 2.8), mats.metalDark);
  cab.position.set(-1.5, 14.2, 2.4);
  g.add(cab);
  return g;
}

export function buildPickupCrate(kind: 'ammo' | 'armor' | 'medkit' | 'weapon'): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'medkit' ? 0xf8fafc : kind === 'armor' ? 0x3b82f6 : kind === 'weapon' ? 0xd92638 : 0xe5a00d;
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.52, metalness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3, emissive: color, emissiveIntensity: 0.28 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.46, 0.62), baseMat);
  box.position.y = 0.23;
  box.castShadow = true;
  g.add(box);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.64), accentMat);
  stripe.position.y = 0.38;
  g.add(stripe);
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.66, 20),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.03;
  g.add(beacon);
  return g;
}

export function buildHingedDoor(mats: MaterialLibrary, width = 2.2, height = 2.8): {
  pivot: THREE.Group;
  frame: THREE.Group;
  panel: THREE.Mesh;
} {
  const frame = new THREE.Group();
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, height, 0.26), mats.metalDark);
  postL.position.set(-width / 2, height / 2, 0);
  frame.add(postL);
  const postR = postL.clone();
  postR.position.x = width / 2;
  frame.add(postR);
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.2, 0.28), mats.metalDark);
  top.position.set(0, height, 0);
  frame.add(top);

  const pivot = new THREE.Group();
  pivot.position.set(-width / 2 + 0.09, 0, 0);
  frame.add(pivot);

  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.18, height - 0.1, 0.12),
    mats.rustSteel
  );
  panel.position.set((width - 0.18) / 2, height / 2, 0);
  panel.castShadow = true;
  panel.receiveShadow = true;
  pivot.add(panel);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.24), mats.hazardTrim);
  handle.position.set(width - 0.42, 1.15, 0);
  pivot.add(handle);

  return { pivot, frame, panel };
}
