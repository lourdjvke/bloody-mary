import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { computeWeaponSpec, getOperatorById } from '../data';
import { GunsmithConfig, OperatorCustomization } from '../types';
import { afterSoftwareDraw, applyStudioEnvironment, isSoftwareGl } from './materials';
import { buildOperatorModel, buildWeaponModel, OperatorAnimState, OperatorRig, updateOperatorAnimation } from './models';

interface ShowcaseViewportProps {
  mode: 'operator' | 'weapon';
  operatorId: string;
  weaponId: string;
  gunsmith: GunsmithConfig;
  operatorCustomization?: OperatorCustomization;
  animState?: OperatorAnimState;
  transparent?: boolean;
  className?: string;
}

/**
 * Isolated interactive 3D showcase turntable for Main Lobby, Operator Select, Loadout, and Gunsmith.
 * Never tears down WebGL context when React state changes.
 */
export const ShowcaseViewport: React.FC<ShowcaseViewportProps> = ({
  mode,
  operatorId,
  weaponId,
  gunsmith,
  operatorCustomization,
  animState = 'idle',
  transparent = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    mode,
    operatorId,
    weaponId,
    gunsmith,
    operatorCustomization,
    animState,
    yaw: mode === 'weapon' ? 0.85 : 0.25,
    pitch: mode === 'weapon' ? 0.14 : 0.04,
    zoom: mode === 'weapon' ? 1.15 : 3.7,
    dragging: false,
    lastX: 0,
    lastY: 0,
    needsRebuild: true,
  });

  useEffect(() => {
    const s = stateRef.current;
    const modeChanged = s.mode !== mode;
    s.mode = mode;
    s.operatorId = operatorId;
    s.weaponId = weaponId;
    s.gunsmith = gunsmith;
    s.operatorCustomization = operatorCustomization;
    s.animState = animState;
    s.needsRebuild = true;
    if (modeChanged) {
      s.yaw = mode === 'weapon' ? 0.82 : 0.25;
      s.pitch = mode === 'weapon' ? 0.12 : 0.05;
      s.zoom = mode === 'weapon' ? 1.08 : 3.65;
    }
  }, [mode, operatorId, weaponId, gunsmith, operatorCustomization, animState]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: transparent,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (transparent) renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    if (!transparent) {
      scene.background = new THREE.Color(0x0d1015);
      scene.fog = new THREE.FogExp2(0x0d1015, 0.055);
    }
    const envTex = applyStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);

    // 3-point tactical showcase lighting (warm key, cool fill, crimson rim)
    const hemi = new THREE.HemisphereLight(0x9fb8d4, 0x2a1f1b, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe6cc, 2.4);
    key.position.set(4, 6, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 20;
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd92638, 1.55);
    rim.position.set(-4.5, 3.2, -4);
    scene.add(rim);

    const fill = new THREE.DirectionalLight(0x6ba6e5, 0.85);
    fill.position.set(-3, 2, 4);
    scene.add(fill);

    // Military concrete showcase pedestal & bunker backdrop ring (hidden when overlaying skyline backdrop)
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.78, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.visible = !transparent;
    scene.add(floor);

    const pedestalGroup = new THREE.Group();
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.14, 36),
      new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.48, metalness: 0.65 })
    );
    pedBase.position.y = 0.07;
    pedBase.receiveShadow = true;
    pedestalGroup.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.015, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xd92638 })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.145;
    pedestalGroup.add(pedRing);
    pedestalGroup.visible = !transparent;
    scene.add(pedestalGroup);

    // Subtle atmospheric background architectural ribs
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.75, metalness: 0.35 });
    for (let i = 0; i < 8; i++) {
      if (transparent) break;
      const a = (i / 8) * Math.PI * 2;
      if (Math.cos(a) > 0.75) continue;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6, 0.42), ribMat);
      col.position.set(Math.sin(a) * 6.5, 3, -Math.cos(a) * 6.5);
      col.rotation.y = a;
      scene.add(col);
    }

    const stage = new THREE.Group();
    scene.add(stage);

    let operatorRig: OperatorRig | null = null;
    let weaponRoot: THREE.Group | null = null;
    let lastBuiltKey = '';

    const rebuildIfNeeded = () => {
      const s = stateRef.current;
      const keyStr = `${s.mode}|${s.operatorId}|${s.weaponId}|${JSON.stringify(s.gunsmith)}|${JSON.stringify(s.operatorCustomization || {})}`;
      if (!s.needsRebuild && keyStr === lastBuiltKey) return;
      s.needsRebuild = false;
      lastBuiltKey = keyStr;

      while (stage.children.length > 0) stage.remove(stage.children[0]);
      operatorRig = null;
      weaponRoot = null;

      const spec = computeWeaponSpec(s.weaponId, s.gunsmith);
      if (s.mode === 'operator') {
        pedestalGroup.visible = !transparent;
        const op = getOperatorById(s.operatorId);
        operatorRig = buildOperatorModel(op, spec, undefined, s.operatorCustomization);
        operatorRig.root.position.set(0, 0.14, 0);
        stage.add(operatorRig.root);
      } else {
        pedestalGroup.visible = false;
        const wp = buildWeaponModel(spec.def, spec.config, false);
        weaponRoot = wp.root;
        weaponRoot.position.set(0, 1.0, 0);
        weaponRoot.scale.setScalar(1.38);
        stage.add(weaponRoot);
      }
    };

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    handleResize();

    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s.dragging) return;
      const dx = e.clientX - s.lastX;
      const dy = e.clientY - s.lastY;
      s.lastX = e.clientX;
      s.lastY = e.clientY;
      s.yaw += dx * 0.0085;
      s.pitch = THREE.MathUtils.clamp(s.pitch + dy * 0.005, -0.35, 0.55);
    };
    const onPointerUp = () => {
      stateRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      const s = stateRef.current;
      const minZ = s.mode === 'weapon' ? 0.65 : 2.1;
      const maxZ = s.mode === 'weapon' ? 2.2 : 5.2;
      s.zoom = THREE.MathUtils.clamp(s.zoom + e.deltaY * 0.002, minZ, maxZ);
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentYaw = stateRef.current.yaw;
    let currentPitch = stateRef.current.pitch;
    let currentZoom = stateRef.current.zoom;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      rebuildIfNeeded();

      const s = stateRef.current;
      if (!s.dragging && s.mode === 'weapon') {
        s.yaw += dt * 0.14;
      }

      const damp = 1 - Math.exp(-9 * dt);
      currentYaw += (s.yaw - currentYaw) * damp;
      currentPitch += (s.pitch - currentPitch) * damp;
      currentZoom += (s.zoom - currentZoom) * damp;

      if (operatorRig) {
        operatorRig.root.rotation.y = currentYaw;
        const jumpLift = s.animState === 'jump' ? 0.55 + Math.max(0, Math.sin(elapsed * 3.8)) * 0.35 : 0;
        operatorRig.root.position.y = 0.14 + jumpLift;
        updateOperatorAnimation(operatorRig, s.animState, elapsed, 0, dt);
        const wp = operatorRig.weaponAssembly;
        if (wp?.spinnerMesh) {
          wp.spinnerMesh.rotation.z += dt * 1.4;
        }
        const targetY = s.animState === 'crouch' ? 0.86 : 1.04;
        camera.position.set(0.18, targetY + currentPitch * 1.4, currentZoom);
        camera.lookAt(0.06, targetY - 0.05, 0);
      } else if (weaponRoot) {
        weaponRoot.rotation.set(currentPitch * 0.45, currentYaw, Math.sin(elapsed * 0.7) * 0.015);
        weaponRoot.position.y = 1.0 + Math.sin(elapsed * 1.1) * 0.012;
        camera.position.set(0, 1.04, currentZoom);
        camera.lookAt(0, 0.99, 0);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterSoftwareDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const onLost = (e: Event) => {
      e.preventDefault();
    };
    dom.addEventListener('webglcontextlost', onLost);

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('webglcontextlost', onLost);
      envTex.dispose();
      renderer.dispose();
      if (dom.parentElement === container) container.removeChild(dom);
    };
  }, [transparent]);

  return <div ref={containerRef} className={`w-full h-full ${className}`} />;
};
