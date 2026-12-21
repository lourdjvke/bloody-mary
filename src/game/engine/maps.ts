import * as THREE from 'three';
import { getMapById } from '../data';
import { MapId, VehicleType } from '../types';
import { MaterialLibrary } from './materials';
import {
  buildContainer,
  buildGuardTower,
  buildHingedDoor,
  buildPickupCrate,
  buildPineTree,
  buildSandbagWall,
  buildShippingCrane,
} from './models';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  surface: 'concrete' | 'metal' | 'dirt' | 'wood';
  vaultable?: boolean;
  isDoor?: boolean;
  doorId?: string;
  mesh?: THREE.Object3D;
}

export interface InteractiveDoor {
  id: string;
  pivot: THREE.Group;
  center: THREE.Vector3;
  isOpen: boolean;
  angle: number;
  targetAngle: number;
  collider: ColliderBox;
}

export interface WorldPickup {
  id: string;
  kind: 'ammo' | 'armor' | 'medkit' | 'weapon';
  pos: THREE.Vector3;
  mesh: THREE.Group;
  active: boolean;
  respawnTimer: number;
  weaponId?: string;
}

export interface ObjectiveMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  kind: 'flag' | 'hardpoint' | 'bomb_a' | 'bomb_b';
  mesh: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface BuiltMap {
  id: MapId;
  group: THREE.Group;
  halfSize: number;
  colliders: ColliderBox[];
  shootableMeshes: THREE.Object3D[];
  doors: InteractiveDoor[];
  pickups: WorldPickup[];
  objectives: ObjectiveMarker[];
  vehicleSpawns: Array<{ x: number; z: number; rotY: number; type: VehicleType }>;
  alphaSpawns: Array<{ x: number; z: number }>;
  bravoSpawns: Array<{ x: number; z: number }>;
  ffaSpawns: Array<{ x: number; z: number }>;
  ramps: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; axis: 'x' | 'z'; low: number; high: number; dir: 1 | -1 }>;
  mapWalls: Array<{ x: number; z: number; w: number; d: number }>;
  dispose: () => void;
}

export function buildCombatMap(mapId: MapId, mats: MaterialLibrary): BuiltMap {
  const def = getMapById(mapId);
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const shootableMeshes: THREE.Object3D[] = [];
  const doors: InteractiveDoor[] = [];
  const pickups: WorldPickup[] = [];
  const objectives: ObjectiveMarker[] = [];
  const ramps: BuiltMap['ramps'] = [];
  const mapWalls: BuiltMap['mapWalls'] = [];

  const halfSize = mapId === 'blackwood' ? 62 : mapId === 'red_harbor' ? 58 : 54;

  // Helper to place solid box with collision & minimap footprint
  const addSolid = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    surface: ColliderBox['surface'] = 'concrete',
    recordMinimap = true,
    vaultable = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.surface = surface;
    group.add(mesh);
    shootableMeshes.push(mesh);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y,
      maxY: y + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      surface,
      vaultable,
      mesh,
    });
    if (recordMinimap && h >= 1.8) {
      mapWalls.push({ x, z, w, d });
    }
    return mesh;
  };

  // Navigable hollow building with doorway & optional interior roof
  const addWarehouse = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    wallMat: THREE.Material,
    doorSide: 'south' | 'north' | 'east' | 'west' | 'ns',
    surface: ColliderBox['surface'] = 'concrete'
  ) => {
    const t = 0.65;
    const doorW = 3.2;
    const doorH = 3.0;

    // Floor slab slightly elevated to avoid z-fighting
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mats.concreteDark);
    floor.position.set(cx, 0.05, cz);
    floor.receiveShadow = true;
    group.add(floor);
    shootableMeshes.push(floor);

    const buildWallWithDoor = (px: number, pz: number, span: number, alongX: boolean) => {
      const segLen = (span - doorW) / 2;
      if (alongX) {
        addSolid(px - (doorW + segLen) / 2, 0, pz, segLen, h, t, wallMat, surface);
        addSolid(px + (doorW + segLen) / 2, 0, pz, segLen, h, t, wallMat, surface);
        addSolid(px, doorH, pz, doorW, h - doorH, t, wallMat, surface, false);
        // Interactive door
        const dObj = buildHingedDoor(mats, doorW - 0.1, doorH - 0.05);
        dObj.frame.position.set(px, 0.1, pz);
        group.add(dObj.frame);
        shootableMeshes.push(dObj.panel);
        const col: ColliderBox = {
          minX: px - doorW / 2,
          maxX: px + doorW / 2,
          minY: 0,
          maxY: doorH,
          minZ: pz - 0.35,
          maxZ: pz + 0.35,
          surface: 'metal',
          isDoor: true,
          doorId: `door_${doors.length}`,
          mesh: dObj.panel,
        };
        colliders.push(col);
        doors.push({
          id: col.doorId!,
          pivot: dObj.pivot,
          center: new THREE.Vector3(px, 1.4, pz),
          isOpen: false,
          angle: 0,
          targetAngle: 0,
          collider: col,
        });
      } else {
        addSolid(px, 0, pz - (doorW + segLen) / 2, t, h, segLen, wallMat, surface);
        addSolid(px, 0, pz + (doorW + segLen) / 2, t, h, segLen, wallMat, surface);
        addSolid(px, doorH, pz, t, h - doorH, doorW, wallMat, surface, false);
        const dObj = buildHingedDoor(mats, doorW - 0.1, doorH - 0.05);
        dObj.frame.position.set(px, 0.1, pz);
        dObj.frame.rotation.y = Math.PI / 2;
        group.add(dObj.frame);
        shootableMeshes.push(dObj.panel);
        const col: ColliderBox = {
          minX: px - 0.35,
          maxX: px + 0.35,
          minY: 0,
          maxY: doorH,
          minZ: pz - doorW / 2,
          maxZ: pz + doorW / 2,
          surface: 'metal',
          isDoor: true,
          doorId: `door_${doors.length}`,
          mesh: dObj.panel,
        };
        colliders.push(col);
        doors.push({
          id: col.doorId!,
          pivot: dObj.pivot,
          center: new THREE.Vector3(px, 1.4, pz),
          isOpen: false,
          angle: 0,
          targetAngle: 0,
          collider: col,
        });
      }
    };

    // North wall (-Z)
    if (doorSide === 'north' || doorSide === 'ns') buildWallWithDoor(cx, cz - d / 2, w, true);
    else addSolid(cx, 0, cz - d / 2, w, h, t, wallMat, surface);

    // South wall (+Z)
    if (doorSide === 'south' || doorSide === 'ns') buildWallWithDoor(cx, cz + d / 2, w, true);
    else addSolid(cx, 0, cz + d / 2, w, h, t, wallMat, surface);

    // West wall (-X)
    if (doorSide === 'west') buildWallWithDoor(cx - w / 2, cz, d, false);
    else addSolid(cx - w / 2, 0, cz, t, h, d, wallMat, surface);

    // East wall (+X)
    if (doorSide === 'east') buildWallWithDoor(cx + w / 2, cz, d, false);
    else addSolid(cx + w / 2, 0, cz, t, h, d, wallMat, surface);

    // Roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.38, d + 0.8), mats.concreteDark);
    roof.position.set(cx, h + 0.19, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
  };

  const addContainerBox = (x: number, z: number, rotY: number, variant: 'olive' | 'rust' | 'blue', y = 0) => {
    const cont = buildContainer(mats, variant);
    cont.position.set(x, y, z);
    cont.rotation.y = rotY;
    group.add(cont);
    cont.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.userData.surface = 'metal';
        shootableMeshes.push(o);
      }
    });
    const isRotated = Math.abs(Math.sin(rotY)) > 0.5;
    const hw = isRotated ? 3.1 : 1.3;
    const hd = isRotated ? 1.3 : 3.1;
    colliders.push({
      minX: x - hw,
      maxX: x + hw,
      minY: y,
      maxY: y + 2.8,
      minZ: z - hd,
      maxZ: z + hd,
      surface: 'metal',
    });
    if (y === 0) mapWalls.push({ x, z, w: hw * 2, d: hd * 2 });
  };

  const addSandbags = (x: number, z: number, rotY = 0, len = 3.6) => {
    const sb = buildSandbagWall(mats, len);
    sb.position.set(x, 0, z);
    sb.rotation.y = rotY;
    group.add(sb);
    sb.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.userData.surface = 'dirt';
        shootableMeshes.push(o);
      }
    });
    const isRot = Math.abs(Math.sin(rotY)) > 0.5;
    const hw = isRot ? 0.35 : len / 2;
    const hd = isRot ? len / 2 : 0.35;
    colliders.push({
      minX: x - hw,
      maxX: x + hw,
      minY: 0,
      maxY: 1.05,
      minZ: z - hd,
      maxZ: z + hd,
      surface: 'dirt',
      vaultable: true,
    });
  };

  const addPickup = (kind: WorldPickup['kind'], x: number, z: number, weaponId?: string) => {
    const mesh = buildPickupCrate(kind);
    mesh.position.set(x, 0.04, z);
    group.add(mesh);
    pickups.push({
      id: `pickup_${pickups.length}`,
      kind,
      pos: new THREE.Vector3(x, 0.4, z),
      mesh,
      active: true,
      respawnTimer: 0,
      weaponId,
    });
  };

  const addObjective = (id: string, label: string, x: number, z: number, kind: ObjectiveMarker['kind']) => {
    const g = new THREE.Group();
    g.position.set(x, 0.06, z);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe5a00d,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.75, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), mats.metalDark);
    pole.position.y = 2.25;
    g.add(pole);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe5a00d,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 16, 10, 1, true), beamMat);
    beam.position.y = 8;
    g.add(beam);

    group.add(g);
    objectives.push({ id, label, x, z, kind, mesh: g, ringMat, beamMat });
  };

  const addElevatedWalkway = (x: number, z: number, w: number, d: number, height: number, rampDir: 'east' | 'west' | 'north' | 'south') => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mats.concreteDark);
    deck.position.set(x, height - 0.175, z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    shootableMeshes.push(deck);
    // Support pillars
    for (const dx of [-w / 2 + 0.4, w / 2 - 0.4]) {
      for (const dz of [-d / 2 + 0.4, d / 2 - 0.4]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.42), mats.metalDark);
        pillar.position.set(x + dx, height / 2, z + dz);
        group.add(pillar);
      }
    }
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: height - 0.35,
      maxY: height,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      surface: 'metal',
    });

    // Guard rails along elevated deck edges (leaving ramp entry side open)
    const railMat = mats.metalDark;
    const addRail = (rx: number, rz: number, rw: number, rd: number) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.92, rd), railMat);
      post.position.set(rx, height + 0.46, rz);
      post.castShadow = true;
      group.add(post);
    };
    if (rampDir !== 'north') addRail(x, z - d / 2 + 0.08, w, 0.08);
    if (rampDir !== 'south') addRail(x, z + d / 2 - 0.08, w, 0.08);
    if (rampDir !== 'west') addRail(x - w / 2 + 0.08, z, 0.08, d);
    if (rampDir !== 'east') addRail(x + w / 2 - 0.08, z, 0.08, d);

    // Ramp (fixed rotation signs so high edge connects flush to deck!)
    const rLen = height * 2.25;
    const rW = Math.min(2.9, rampDir === 'east' || rampDir === 'west' ? d : w);
    const angle = Math.atan2(height, rLen);
    if (rampDir === 'east' || rampDir === 'west') {
      const sign = rampDir === 'east' ? 1 : -1;
      const rx = x + sign * (w / 2 + rLen / 2);
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(rLen, height), 0.25, rW), mats.hazardTrim);
      rMesh.position.set(rx, height / 2 - 0.12, z);
      // Right-hand rule: +Z rotation tilts +X UP, so east ramp (+X goes down) needs NEGATIVE angle.
      rMesh.rotation.z = -sign * angle;
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      group.add(rMesh);
      shootableMeshes.push(rMesh);
      // Slim side curbs on ramp
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(rLen, height), 0.22, 0.1), railMat);
        curb.position.set(rx, height / 2 + 0.04, z + side * (rW / 2 - 0.05));
        curb.rotation.z = -sign * angle;
        group.add(curb);
      }
      ramps.push({
        minX: Math.min(x + sign * w / 2, x + sign * (w / 2 + rLen)),
        maxX: Math.max(x + sign * w / 2, x + sign * (w / 2 + rLen)),
        minZ: z - rW / 2,
        maxZ: z + rW / 2,
        axis: 'x',
        low: 0,
        high: height,
        dir: rampDir === 'east' ? -1 : 1,
      });
    } else {
      const sign = rampDir === 'south' ? 1 : -1;
      const rz = z + sign * (d / 2 + rLen / 2);
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(rW, 0.25, Math.hypot(rLen, height)), mats.hazardTrim);
      rMesh.position.set(x, height / 2 - 0.12, rz);
      // Right-hand rule around +X: +angle rotates +Z DOWN, so south ramp (+Z goes down) needs POSITIVE angle.
      rMesh.rotation.x = sign * angle;
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      group.add(rMesh);
      shootableMeshes.push(rMesh);
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, Math.hypot(rLen, height)), railMat);
        curb.position.set(x + side * (rW / 2 - 0.05), height / 2 + 0.04, rz);
        curb.rotation.x = sign * angle;
        group.add(curb);
      }
      ramps.push({
        minX: x - rW / 2,
        maxX: x + rW / 2,
        minZ: Math.min(z + sign * d / 2, z + sign * (d / 2 + rLen)),
        maxZ: Math.max(z + sign * d / 2, z + sign * (d / 2 + rLen)),
        axis: 'z',
        low: 0,
        high: height,
        dir: rampDir === 'south' ? -1 : 1,
      });
    }
  };

  // Enterable 2-story COD-style tactical house with open doorways, framed windows,
  // interior cover, walkable interior stair ramp, and rooftop sniper parapet overlook!
  const addEnterableHouse = (cx: number, cz: number, w: number, d: number, wallColor: number, trimColor: number) => {
    const h = 3.6;
    const t = 0.48;
    const doorW = 2.8;
    const doorH = 2.65;
    const winW = 2.4;
    const winSill = 1.05;
    const winTop = 2.45;
    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.86, metalness: 0.06 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.72, metalness: 0.14 });
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8, metalness: 0.25 });

    // Ground slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mats.concreteDark);
    floor.position.set(cx, 0.04, cz);
    floor.receiveShadow = true;
    group.add(floor);
    shootableMeshes.push(floor);

    const buildWindowedWall = (px: number, pz: number, span: number, alongX: boolean, hasDoor: boolean) => {
      if (hasDoor) {
        const seg = (span - doorW) / 2;
        if (alongX) {
          addSolid(px - (doorW + seg) / 2, 0, pz, seg, h, t, wallMat, 'concrete');
          addSolid(px + (doorW + seg) / 2, 0, pz, seg, h, t, wallMat, 'concrete');
          addSolid(px, doorH, pz, doorW, h - doorH, t, wallMat, 'concrete', false);
          // Doorway trim
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.35, 0.18, t + 0.16), trimMat);
          lintel.position.set(px, doorH + 0.09, pz);
          group.add(lintel);
        } else {
          addSolid(px, 0, pz - (doorW + seg) / 2, t, h, seg, wallMat, 'concrete');
          addSolid(px, 0, pz + (doorW + seg) / 2, t, h, seg, wallMat, 'concrete');
          addSolid(px, doorH, pz, t, h - doorH, doorW, wallMat, 'concrete', false);
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(t + 0.16, 0.18, doorW + 0.35), trimMat);
          lintel.position.set(px, doorH + 0.09, pz);
          group.add(lintel);
        }
      } else {
        const seg = (span - winW) / 2;
        if (alongX) {
          addSolid(px - (winW + seg) / 2, 0, pz, seg, h, t, wallMat, 'concrete');
          addSolid(px + (winW + seg) / 2, 0, pz, seg, h, t, wallMat, 'concrete');
          addSolid(px, 0, pz, winW, winSill, t, wallMat, 'concrete', false, true);
          addSolid(px, winTop, pz, winW, h - winTop, t, wallMat, 'concrete', false);
          // Window sill & frame accent
          const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.28, 0.12, t + 0.22), trimMat);
          sill.position.set(px, winSill + 0.04, pz);
          group.add(sill);
        } else {
          addSolid(px, 0, pz - (winW + seg) / 2, t, h, seg, wallMat, 'concrete');
          addSolid(px, 0, pz + (winW + seg) / 2, t, h, seg, wallMat, 'concrete');
          addSolid(px, 0, pz, t, winSill, winW, wallMat, 'concrete', false, true);
          addSolid(px, winTop, pz, t, h - winTop, winW, wallMat, 'concrete', false);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(t + 0.22, 0.12, winW + 0.28), trimMat);
          sill.position.set(px, winSill + 0.04, pz);
          group.add(sill);
        }
      }
    };

    // North & South doorways (clear through-sightline), East & West shootable windows
    buildWindowedWall(cx, cz - d / 2, w, true, true);
    buildWindowedWall(cx, cz + d / 2, w, true, true);
    buildWindowedWall(cx - w / 2, cz, d, false, false);
    buildWindowedWall(cx + w / 2, cz, d, false, false);

    // Interior tactical cover crate
    addSolid(cx - 1.2, 0, cz + 0.4, 1.8, 1.05, 1.2, mats.wood, 'wood', false, true);

    // Exterior roof overhang deck with opening along the east stair edge so you can walk straight up
    const stairW = 2.2;
    const roofW = w - stairW - 0.3;
    const roofX = cx - (stairW + 0.3) / 2;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.5, 0.3, d + 0.6), mats.concreteDark);
    roof.position.set(roofX, h + 0.15, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);
    shootableMeshes.push(roof);
    colliders.push({
      minX: roofX - roofW / 2 - 0.25,
      maxX: roofX + roofW / 2 + 0.25,
      minY: h,
      maxY: h + 0.3,
      minZ: cz - d / 2 - 0.3,
      maxZ: cz + d / 2 + 0.3,
      surface: 'concrete',
    });

    // Parapet half-walls on rooftop overlook for crouched sniper fights
    const pH = 1.05;
    addSolid(roofX, h + 0.3, cz - d / 2 + 0.1, roofW, pH, 0.32, trimMat, 'concrete', false, true);
    addSolid(roofX, h + 0.3, cz + d / 2 - 0.1, roofW, pH, 0.32, trimMat, 'concrete', false, true);
    addSolid(roofX - roofW / 2 + 0.1, h + 0.3, cz, 0.32, pH, d - 0.4, trimMat, 'concrete', false, true);

    // Walkable interior ramp staircase climbing south->north up to rooftop overlook
    const sX = cx + w / 2 - stairW / 2 - 0.38;
    const sLen = d - 2.2;
    const sAngle = Math.atan2(h + 0.28, sLen);
    const stairMesh = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.15, 0.24, Math.hypot(sLen, h + 0.28)), stairMat);
    stairMesh.position.set(sX, (h + 0.28) / 2, cz);
    // Low edge at +Z (south), high edge at -Z (north) -> +angle tilts +Z down!
    stairMesh.rotation.x = sAngle;
    stairMesh.castShadow = true;
    stairMesh.receiveShadow = true;
    group.add(stairMesh);
    shootableMeshes.push(stairMesh);
    // Add decorative tread stripes along the ramp
    for (let i = 1; i <= 8; i++) {
      const f = i / 9;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.22, 0.06, 0.18), mats.hazardTrim);
      tread.position.set(sX, f * (h + 0.28) + 0.08, cz + sLen / 2 - f * sLen);
      group.add(tread);
    }
    // Small top landing bridge linking stair top to roof deck
    const land = new THREE.Mesh(new THREE.BoxGeometry(stairW + 0.7, 0.28, 1.9), stairMat);
    land.position.set(sX - 0.25, h + 0.14, cz - d / 2 + 1.0);
    group.add(land);
    colliders.push({
      minX: sX - stairW / 2 - 0.6,
      maxX: sX + stairW / 2 + 0.1,
      minY: h,
      maxY: h + 0.28,
      minZ: cz - d / 2,
      maxZ: cz - d / 2 + 2.0,
      surface: 'metal',
    });
    ramps.push({
      minX: sX - stairW / 2,
      maxX: sX + stairW / 2,
      minZ: cz - sLen / 2,
      maxZ: cz + sLen / 2,
      axis: 'z',
      low: 0,
      high: h + 0.28,
      dir: -1,
    });
  };

  // Extended world ground (never ends abruptly inside void!)
  const extendedSize = 460;
  const groundMat =
    mapId === 'blackwood'
      ? mats.grassGround
      : mapId === 'red_harbor'
        ? mats.dockConcrete
        : mapId === 'citadel'
          ? mats.concrete
          : mats.asphalt;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(extendedSize, extendedSize), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  ground.userData.surface = mapId === 'blackwood' ? 'dirt' : 'concrete';
  group.add(ground);
  shootableMeshes.push(ground);

  // Subtle perimeter security fencing & barriers (plus natural distant silhouettes)
  const fenceH = 3.2;
  const buildPerimeter = () => {
    const wallMat = mapId === 'blackwood' ? mats.metalFence : mats.concreteDark;
    const pWalls = [
      [0, -halfSize, halfSize * 2, 1.0],
      [0, halfSize, halfSize * 2, 1.0],
      [-halfSize, 0, 1.0, halfSize * 2],
      [halfSize, 0, 1.0, halfSize * 2],
    ];
    for (const [x, z, w, d] of pWalls) {
      addSolid(x, 0, z, w, fenceH, d, wallMat, 'concrete', false);
    }

    // Distant horizon silhouettes / mountains / ocean / skyline beyond boundary
    if (mapId === 'red_harbor') {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), mats.water);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, -0.35, -halfSize - 145);
      group.add(sea);
      const seaE = sea.clone();
      seaE.position.set(halfSize + 150, -0.35, 0);
      seaE.rotation.z = Math.PI / 2;
      group.add(seaE);
    } else if (mapId === 'blackwood') {
      for (let i = 0; i < 42; i++) {
        const angle = (i / 42) * Math.PI * 2;
        const r = halfSize + 10 + (i % 4) * 11;
        const tree = buildPineTree(mats, 0.95 + (i % 5) * 0.16);
        tree.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        group.add(tree);
      }
    } else {
      // Distant industrial/urban skyline silhouettes for grounded horizon depth
      const silMat = new THREE.MeshStandardMaterial({ color: def.fogColor, roughness: 0.92, metalness: 0.1 });
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const r = halfSize + 36 + (i % 3) * 18;
        const bh = 16 + ((i * 19) % 34);
        const bw = 12 + ((i * 7) % 16);
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), silMat);
        b.position.set(Math.cos(a) * r, bh / 2 - 1, Math.sin(a) * r);
        group.add(b);
      }
    }
  };
  buildPerimeter();

  // Map-specific architecture & combat layouts
  if (mapId === 'ironworks') {
    // Central loading yard containers
    addContainerBox(-6, -4, 0, 'olive');
    addContainerBox(6, 4, 0, 'rust');
    addContainerBox(-6, -4, 0, 'blue', 2.8);
    addContainerBox(15, -14, Math.PI / 2, 'rust');
    addContainerBox(-16, 15, Math.PI / 2, 'olive');

    // West & East navigable warehouses
    addWarehouse(-28, 0, 14, 24, 6.2, mats.corrugatedWall, 'east', 'metal');
    addWarehouse(28, 0, 14, 24, 6.2, mats.rustSteel, 'west', 'metal');

    // North & South spawn cover structures
    addSandbags(-10, -24, 0, 5.2);
    addSandbags(10, -24, 0, 5.2);
    addSandbags(-10, 24, 0, 5.2);
    addSandbags(10, 24, 0, 5.2);
    addSolid(0, 0, -14, 5.5, 1.4, 1.4, mats.concrete, 'concrete', false, true);
    addSolid(0, 0, 14, 5.5, 1.4, 1.4, mats.concrete, 'concrete', false, true);

    // Elevated central sniper catwalk
    addElevatedWalkway(0, -1, 4.5, 11, 3.0, 'north');
    addElevatedWalkway(-16, -26, 6.5, 4.5, 3.2, 'east');
    addElevatedWalkway(16, 26, 6.5, 4.5, 3.2, 'west');

    // Industrial gantry crane landmark
    const crane = buildShippingCrane(mats);
    crane.position.set(22, 0, -34);
    crane.rotation.y = -0.35;
    group.add(crane);

    // Guard towers in opposite corners
    const t1 = buildGuardTower(mats);
    t1.position.set(-42, 0, -40);
    group.add(t1);
    const t2 = buildGuardTower(mats);
    t2.position.set(42, 0, 40);
    group.add(t2);
    // Enterable 2-story tactical control house
    addEnterableHouse(-22, -26, 11.5, 10.5, 0x9c8258, 0x4b4236);
  } else if (mapId === 'red_harbor') {
    // Dockyard warehouses flanking main pier
    addWarehouse(-26, -10, 16, 20, 6.4, mats.corrugatedWall, 'east', 'metal');
    addWarehouse(26, 10, 16, 20, 6.4, mats.corrugatedWall, 'west', 'metal');

    // Cargo shipping yard stacks
    addContainerBox(-8, 6, 0, 'blue');
    addContainerBox(-8, 6, 0, 'rust', 2.8);
    addContainerBox(8, -6, 0, 'olive');
    addContainerBox(0, -24, Math.PI / 2, 'blue');
    addContainerBox(0, 24, Math.PI / 2, 'rust');
    addContainerBox(18, -28, 0, 'blue');
    addContainerBox(-18, 28, 0, 'olive');

    // Gantry cranes
    const c1 = buildShippingCrane(mats);
    c1.position.set(-34, 0, -34);
    group.add(c1);
    const c2 = buildShippingCrane(mats);
    c2.position.set(34, 0, -36);
    c2.rotation.y = Math.PI;
    group.add(c2);

    // Low concrete jersey barriers
    for (const [bx, bz] of [[0, 0], [-14, -18], [14, 18], [0, -14], [0, 14]]) {
      addSolid(bx, 0, bz, 4.4, 1.25, 0.9, mats.concrete, 'concrete', false, true);
    }
    addSandbags(-14, 0, Math.PI / 2, 4.4);
    addSandbags(14, 0, Math.PI / 2, 4.4);
    addElevatedWalkway(0, 0, 5.2, 5.2, 2.8, 'south');
    addEnterableHouse(28, -22, 11.5, 10.5, 0x7b8894, 0x3b444d);
  } else if (mapId === 'blackwood') {
    // Timber barracks
    addWarehouse(-24, -12, 13, 18, 4.6, mats.wood, 'ns', 'wood');
    addWarehouse(24, 12, 13, 18, 4.6, mats.wood, 'ns', 'wood');
    addWarehouse(0, -28, 18, 10, 4.4, mats.wood, 'south', 'wood');

    // Guard towers
    const gt1 = buildGuardTower(mats);
    gt1.position.set(-14, 0, 18);
    group.add(gt1);
    const gt2 = buildGuardTower(mats);
    gt2.position.set(16, 0, -16);
    group.add(gt2);

    // Sandbag bunkers in center clearing
    addSandbags(-6, 0, 0.4, 4.2);
    addSandbags(6, 0, -0.4, 4.2);
    addSandbags(0, 16, 0, 5.0);
    addSandbags(0, -12, 0, 5.0);
    addContainerBox(-14, -28, 0.25, 'olive');
    addContainerBox(14, 28, -0.25, 'olive');

    // Pine trees across the base (collidable trunks!)
    const treeCoords = [
      [-8, -10], [9, -9], [-12, 6], [12, 8], [-34, -24], [34, -22],
      [-36, 22], [38, 24], [-4, 34], [6, 36], [-40, 0], [42, -4],
      [-28, 36], [28, -36], [20, 42], [-20, -40],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz] = treeCoords[i];
      const sc = 0.85 + (i % 4) * 0.14;
      const tree = buildPineTree(mats, sc);
      tree.position.set(tx, 0, tz);
      group.add(tree);
      colliders.push({
        minX: tx - 0.5,
        maxX: tx + 0.5,
        minY: 0,
        maxY: 6.0,
        minZ: tz - 0.5,
        maxZ: tz + 0.5,
        surface: 'wood',
      });
    }
    addElevatedWalkway(0, 4, 4.8, 6.2, 2.8, 'west');
    addEnterableHouse(-26, 24, 11.5, 10.5, 0x8d6e4c, 0x453526);
  } else {
    // Citadel urban brutalist buildings & central plaza
    addWarehouse(-22, -20, 16, 16, 7.6, mats.concrete, 'south', 'concrete');
    addWarehouse(22, -20, 16, 16, 7.6, mats.concrete, 'south', 'concrete');
    addWarehouse(-22, 20, 16, 16, 7.6, mats.concrete, 'north', 'concrete');
    addWarehouse(22, 20, 16, 16, 7.6, mats.concrete, 'north', 'concrete');

    // Central plaza monument & cover walls
    addSolid(0, 0, 0, 5.2, 2.8, 5.2, mats.concreteDark, 'concrete', true);
    addSolid(0, 2.8, 0, 2.4, 2.2, 2.4, mats.hazardTrim, 'metal', false);
    addSolid(-10, 0, 0, 1.1, 1.35, 6.4, mats.concrete, 'concrete', false, true);
    addSolid(10, 0, 0, 1.1, 1.35, 6.4, mats.concrete, 'concrete', false, true);
    addSolid(0, 0, -11, 6.8, 1.35, 1.1, mats.concrete, 'concrete', false, true);
    addSolid(0, 0, 11, 6.8, 1.35, 1.1, mats.concrete, 'concrete', false, true);

    addSandbags(-24, 0, Math.PI / 2, 4.8);
    addSandbags(24, 0, Math.PI / 2, 4.8);
    addElevatedWalkway(-10, -28, 7.0, 4.2, 3.0, 'east');
    addElevatedWalkway(10, 28, 7.0, 4.2, 3.0, 'west');
    // Classic COD Yellow House flank overlook
    addEnterableHouse(0, 26, 11.5, 10.0, 0xc2a35b, 0x524834);
  }

  // Objectives (flags A/B/C used dynamically by Domination, Hardpoint & S&D)
  addObjective('obj_a', 'A', -24, -18, 'flag');
  addObjective('obj_b', 'B', 0, 0, 'flag');
  addObjective('obj_c', 'C', 24, 18, 'flag');

  // Interactive Pickups (ammo, armor, medkits, bonus weapons)
  addPickup('ammo', -12, 0);
  addPickup('ammo', 12, 0);
  addPickup('armor', 0, -20);
  addPickup('armor', 0, 20);
  addPickup('medkit', -20, 26);
  addPickup('medkit', 20, -26);
  addPickup('weapon', -2, 8, 'longshot50');
  addPickup('weapon', 8, -14, 'breacher8');
  addPickup('weapon', -16, -8, 'viper9x');

  // Spawns
  const alphaSpawns = [
    { x: -12, z: halfSize - 12 },
    { x: -4, z: halfSize - 10 },
    { x: 4, z: halfSize - 10 },
    { x: 12, z: halfSize - 12 },
    { x: 0, z: halfSize - 14 },
  ];
  const bravoSpawns = [
    { x: -12, z: -halfSize + 12 },
    { x: -4, z: -halfSize + 10 },
    { x: 4, z: -halfSize + 10 },
    { x: 12, z: -halfSize + 12 },
    { x: 0, z: -halfSize + 14 },
  ];
  const ffaSpawns = [
    ...alphaSpawns.slice(0, 3),
    ...bravoSpawns.slice(0, 3),
    { x: -halfSize + 14, z: 0 },
    { x: halfSize - 14, z: 0 },
    { x: -32, z: 32 },
    { x: 32, z: -32 },
    { x: -32, z: -32 },
    { x: 32, z: 32 },
  ];

  // Clearly visible vehicles placed right near spawn sightlines & main lanes on every map
  const vehicleSpawns: Array<{ x: number; z: number; rotY: number; type: VehicleType }> = [
    { x: -12, z: halfSize - 21, rotY: 0.2, type: 'bike' },
    { x: 11, z: halfSize - 22, rotY: -0.28, type: 'mrap' },
    { x: 0, z: mapId === 'citadel' ? -28 : -halfSize + 24, rotY: Math.PI, type: 'tank' },
    { x: 13, z: -halfSize + 22, rotY: Math.PI - 0.25, type: 'bike' },
    { x: -18, z: mapId === 'ironworks' ? 16 : 6, rotY: Math.PI / 2, type: 'tank' },
  ];

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
  };

  return {
    id: mapId,
    group,
    halfSize,
    colliders,
    shootableMeshes,
    doors,
    pickups,
    objectives,
    vehicleSpawns,
    alphaSpawns,
    bravoSpawns,
    ffaSpawns,
    ramps,
    mapWalls,
    dispose,
  };
}
