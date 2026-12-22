import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import authFallbackArtwork from '../../assets/images/auth_orange_black_1797913368028.jpg';
import {
  isOfficeAudioReady,
  playAmbientFootstep,
  playSlidingLobbyDoorSound,
} from '../../utils/officeAudio';

const _dummy = new THREE.Object3D();

function detectSoftwareGl() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWindowFacadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Deep obsidian architectural cladding
  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = 8;
  const rows = 16;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const hash = ((r * 37 + c * 91) * 17) % 100;
      const x = c * cellW + 5;
      const y = r * cellH + 8;
      const w = cellW - 10;
      const h = cellH - 18;

      if (hash < 28) {
        // Warm illuminated orange-amber office bay
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#ff8a3d');
        g.addColorStop(0.55, '#d95816');
        g.addColorStop(1, '#5c1f08');
        ctx.fillStyle = g;
      } else if (hash < 48) {
        // Soft dimly lit warm bay
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#7a3412');
        g.addColorStop(1, '#261209');
        ctx.fillStyle = g;
      } else {
        // Dark reflective glass bay
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#1e1f26');
        g.addColorStop(1, '#0e0f13');
        ctx.fillStyle = g;
      }
      ctx.fillRect(x, y, w, h);

      // Subtle glass mullion highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(x, y, w, 2);
    }

    // Horizontal floor slab line
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, r * cellH, canvas.width, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createWindowEmissiveTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = 8;
  const rows = 16;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const hash = ((r * 37 + c * 91) * 17) % 100;
      if (hash < 28) {
        ctx.fillStyle = '#ff6a1f';
        ctx.fillRect(c * cellW + 6, r * cellH + 10, cellW - 12, cellH - 22);
      } else if (hash < 48) {
        ctx.fillStyle = '#5a2208';
        ctx.fillRect(c * cellW + 6, r * cellH + 10, cellW - 12, cellH - 22);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlazaTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function createEmployeeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = '#f97316';
  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMPLOYEE PORTAL', 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmployeeFigure(config, shared) {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const suitMat = new THREE.MeshStandardMaterial({
    color: config.suitColor,
    roughness: 0.62,
    metalness: 0.12,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: config.shirtColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: config.pantsColor,
    roughness: 0.7,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.65,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.85,
    metalness: 0.05,
  });

  // Hip height anchored at y = 0.92 so bottom of shoes touch y = 0 cleanly
  const hipY = 0.92;

  // Legs pivoted at hips
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, hipY, 0);
  const leftLeg = new THREE.Mesh(shared.legGeo, pantsMat);
  leftLeg.position.y = -0.4;
  leftLeg.castShadow = shared.shadows;
  const leftShoe = new THREE.Mesh(shared.shoeGeo, shared.shoeMat);
  leftShoe.position.set(0, -0.84, 0.05);
  leftLegPivot.add(leftLeg, leftShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, hipY, 0);
  const rightLeg = new THREE.Mesh(shared.legGeo, pantsMat);
  rightLeg.position.y = -0.4;
  rightLeg.castShadow = shared.shadows;
  const rightShoe = new THREE.Mesh(shared.shoeGeo, shared.shoeMat);
  rightShoe.position.set(0, -0.84, 0.05);
  rightLegPivot.add(rightLeg, rightShoe);

  // Pelvis / Torso
  const torso = new THREE.Mesh(shared.torsoGeo, suitMat);
  torso.position.y = 1.24;
  torso.castShadow = shared.shadows;

  // Inner shirt / collar wedge
  const shirt = new THREE.Mesh(shared.shirtGeo, shirtMat);
  shirt.position.set(0, 1.38, 0.145);

  // Subtle ID badge lanyard accent in orange
  const badge = new THREE.Mesh(shared.badgeGeo, shared.orangeAccentMat);
  badge.position.set(0.06, 1.28, 0.175);

  // Arms pivoted at shoulders
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.27, 1.5, 0);
  const leftArm = new THREE.Mesh(shared.armGeo, suitMat);
  leftArm.position.y = -0.28;
  leftArm.castShadow = shared.shadows;
  const leftHand = new THREE.Mesh(shared.handGeo, skinMat);
  leftHand.position.y = -0.58;
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 1.5, 0);
  const rightArm = new THREE.Mesh(shared.armGeo, suitMat);
  rightArm.position.y = -0.28;
  rightArm.castShadow = shared.shadows;
  const rightHand = new THREE.Mesh(shared.handGeo, skinMat);
  rightHand.position.y = -0.58;
  rightArmPivot.add(rightArm, rightHand);

  // Briefcase / laptop bag for unmistakable office-commute silhouette
  if (config.hasBag) {
    const bag = new THREE.Mesh(shared.bagGeo, config.bagOrange ? shared.bagOrangeMat : shared.bagMat);
    bag.position.set(0.04, -0.7, 0.02);
    bag.castShadow = shared.shadows;
    rightArmPivot.add(bag);
  }

  // Head + Hair
  const head = new THREE.Mesh(shared.headGeo, skinMat);
  head.position.y = 1.78;
  head.castShadow = shared.shadows;

  const hair = new THREE.Mesh(shared.hairGeo, hairMat);
  hair.position.set(0, 1.84, -0.02);

  bodyRoot.add(
    leftLegPivot,
    rightLegPivot,
    torso,
    shirt,
    badge,
    leftArmPivot,
    rightArmPivot,
    head,
    hair,
  );

  // Soft contact shadow disc on ground beneath employee
  const contact = new THREE.Mesh(shared.shadowDiscGeo, shared.shadowDiscMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.02;
  group.add(contact);

  const scale = config.scale || 1;
  group.scale.setScalar(scale);

  return {
    group,
    bodyRoot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    hasBag: config.hasBag,
    speed: config.speed,
    stridePhase: config.phase,
    progress: config.startProgress,
    curve: config.curve,
    lastStepIdx: null,
    materials: [suitMat, shirtMat, pantsMat, skinMat, hairMat],
  };
}

function createTreeGroup(x, z, scale, trunkMat, foliageMat, trunkGeo, foliageGeo) {
  const tree = new THREE.Group();
  const planter = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.42, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.18 }),
  );
  planter.position.y = 0.21;
  planter.receiveShadow = true;

  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(1.46, 0.06, 1.46),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.4, roughness: 0.35 }),
  );
  rim.position.y = 0.42;

  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.15;

  const crown1 = new THREE.Mesh(foliageGeo, foliageMat);
  crown1.position.y = 2.05;
  crown1.scale.setScalar(scale);

  const crown2 = new THREE.Mesh(foliageGeo, foliageMat);
  crown2.position.set(0.32 * scale, 2.35, -0.18 * scale);
  crown2.scale.setScalar(scale * 0.68);

  tree.add(planter, rim, trunk, crown1, crown2);
  tree.position.set(x, 0, z);
  return tree;
}

export default function AuthScene3D({ soundEnabled = true }) {
  const mountRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const soundEnabledRef = useRef(soundEnabled);
  const [webglFailed, setWebglFailed] = useState(false);

  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x070709, 1);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070709);
    scene.fog = new THREE.FogExp2(0x070709, 0.022);

    // Procedural studio reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Elevated three-quarter view framing office HQ & promenade on left-center (unobstructed by right form card)
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    const baseCamPos = { x: -8.2, y: 5.7, z: 16.4 };
    const lookTarget = { x: 0.2, y: 2.3, z: -3.0 };
    camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
    camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);

    // Warm-orange dusk & cool-slate lighting rig
    const hemiLight = new THREE.HemisphereLight(0xa1a1aa, 0x1a0b04, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdfb8, 2.1);
    keyLight.position.set(-14, 18, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 20;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const lobbyLight = new THREE.PointLight(0xff6b1a, 42, 22, 1.6);
    lobbyLight.position.set(-3.0, 2.8, -1.6);
    scene.add(lobbyLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 0.9);
    rimLight.position.set(12, 8, -12);
    scene.add(rimLight);

    // Shared procedural textures
    const facadeTex = createWindowFacadeTexture();
    const facadeEmissiveTex = createWindowEmissiveTexture();
    const plazaTex = createPlazaTileTexture();
    const signTex = createEmployeeSignTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    facadeTex.anisotropy = maxAniso;
    plazaTex.anisotropy = maxAniso;
    signTex.anisotropy = maxAniso;

    // Ground plaza & wide illuminated walkway leading to office lobby at (-3, 0, -4.2)
    const groundMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      color: 0x16161a,
      roughness: 0.42,
      metalness: 0.28,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Elevated central promenade walkway runner leading directly into doors
    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0x1e1e23,
      roughness: 0.34,
      metalness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 20), walkwayMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(-3.0, 0.015, 5.2);
    walkway.receiveShadow = true;
    scene.add(walkway);

    // Glowing orange leading strip edges along the promenade
    const edgeStripMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1f,
      emissive: 0xe64a00,
      emissiveIntensity: 1.0,
      roughness: 0.3,
    });
    const edgeGeo = new THREE.BoxGeometry(0.08, 0.04, 18.5);
    const leftEdge = new THREE.Mesh(edgeGeo, edgeStripMat);
    leftEdge.position.set(-5.32, 0.02, 5.0);
    const rightEdge = new THREE.Mesh(edgeGeo, edgeStripMat);
    rightEdge.position.set(-0.68, 0.02, 5.0);
    scene.add(leftEdge, rightEdge);

    // --- Office Headquarters Building (anchored at x = -3.0, z = -7.8) ---
    const officeGroup = new THREE.Group();
    officeGroup.position.set(-3.0, 0, -7.8);
    scene.add(officeGroup);

    const towerMat = new THREE.MeshPhysicalMaterial({
      map: facadeTex,
      emissiveMap: facadeEmissiveTex,
      emissive: new THREE.Color(0xff7722),
      emissiveIntensity: 0.9,
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.6,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x0f0f12,
      metalness: 0.78,
      roughness: 0.32,
    });

    // Main office tower
    const mainTower = new THREE.Mesh(new THREE.BoxGeometry(10.8, 17.5, 6.4), towerMat);
    mainTower.position.set(0, 8.75, 0);
    mainTower.castShadow = !isSoftwareGl;
    mainTower.receiveShadow = true;
    officeGroup.add(mainTower);

    // Stepped side executive wing
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 9.8, 5.4), towerMat);
    sideWing.position.set(-8.1, 4.9, -0.4);
    officeGroup.add(sideWing);

    // Vertical architectural orange light fins framing the main tower
    const finGeo = new THREE.BoxGeometry(0.18, 17.6, 0.32);
    const leftFin = new THREE.Mesh(finGeo, edgeStripMat);
    leftFin.position.set(-5.48, 8.8, 3.24);
    const rightFin = new THREE.Mesh(finGeo, edgeStripMat);
    rightFin.position.set(5.48, 8.8, 3.24);
    officeGroup.add(leftFin, rightFin);

    // Roofline glowing accent cap
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.4, 6.8), steelMat);
    roofCap.position.set(0, 17.6, 0);
    const roofGlow = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.14, 0.14), edgeStripMat);
    roofGlow.position.set(0, 17.48, 3.4);
    officeGroup.add(roofCap, roofGlow);

    // Lobby entrance vestibule (warm glowing orange interior sitting clearly in front of facade!)
    const lobbyBackMat = new THREE.MeshStandardMaterial({
      color: 0xff8a3d,
      emissive: 0xff5a00,
      emissiveIntensity: 0.95,
      roughness: 0.45,
    });
    const lobbyInterior = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.6), lobbyBackMat);
    lobbyInterior.position.set(0, 1.82, 3.24);
    officeGroup.add(lobbyInterior);

    // Overhead dark steel canopy with glowing orange soffit & portal sign
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.42, 3.4), steelMat);
    canopy.position.set(0, 3.95, 4.85);
    canopy.castShadow = !isSoftwareGl;
    officeGroup.add(canopy);

    const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.08, 0.14), edgeStripMat);
    canopyGlow.position.set(0, 3.74, 6.52);
    officeGroup.add(canopyGlow);

    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.35,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.82, 0.12), signMat);
    signBoard.position.set(0, 4.58, 6.38);
    officeGroup.add(signBoard);

    // Canopy support columns
    const colGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.9, 16);
    const colLeft = new THREE.Mesh(colGeo, steelMat);
    colLeft.position.set(-3.1, 1.95, 6.1);
    const colRight = new THREE.Mesh(colGeo, steelMat);
    colRight.position.set(3.1, 1.95, 6.1);
    officeGroup.add(colLeft, colRight);

    // Animated sliding glass lobby doors
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x160d07,
      metalness: 0.15,
      roughness: 0.1,
      transparent: true,
      opacity: 0.44,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const doorGeo = new THREE.BoxGeometry(1.45, 3.3, 0.08);
    const leftDoor = new THREE.Mesh(doorGeo, glassDoorMat);
    leftDoor.position.set(-0.74, 1.65, 3.45);
    leftDoor.renderOrder = 2;
    const rightDoor = new THREE.Mesh(doorGeo, glassDoorMat);
    rightDoor.position.set(0.74, 1.65, 3.45);
    rightDoor.renderOrder = 2;

    const doorFrameGeo = new THREE.BoxGeometry(0.1, 3.45, 0.22);
    const frameL = new THREE.Mesh(doorFrameGeo, steelMat);
    frameL.position.set(-2.95, 1.72, 3.45);
    const frameR = new THREE.Mesh(doorFrameGeo, steelMat);
    frameR.position.set(2.95, 1.72, 3.45);
    officeGroup.add(leftDoor, rightDoor, frameL, frameR);

    // Background skyline towers for deep city silhouette
    const bgTowerMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0e,
      roughness: 0.72,
      metalness: 0.35,
    });
    const skylineSpecs = [
      { x: -24, z: -22, w: 9, h: 24, d: 8 },
      { x: -12, z: -26, w: 10, h: 30, d: 9 },
      { x: 10, z: -24, w: 11, h: 26, d: 8 },
      { x: 22, z: -20, w: 8, h: 19, d: 8 },
      { x: -28, z: -10, w: 7, h: 13, d: 7 },
    ];
    skylineSpecs.forEach((s) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), bgTowerMat);
      mesh.position.set(s.x, s.h / 2, s.z);
      scene.add(mesh);
    });

    // Architectural glowing walkway bollards (InstancedMesh)
    const bollardCount = 10;
    const bollardBodyGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.85, 12);
    const bollardCapGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.12, 12);
    const bollardBodies = new THREE.InstancedMesh(bollardBodyGeo, steelMat, bollardCount);
    const bollardCaps = new THREE.InstancedMesh(bollardCapGeo, edgeStripMat, bollardCount);
    for (let i = 0; i < bollardCount; i += 1) {
      const side = i % 2 === 0 ? -5.85 : -0.15;
      const row = Math.floor(i / 2);
      const zPos = -0.2 + row * 3.1;
      _dummy.position.set(side, 0.425, zPos);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      bollardBodies.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(side, 0.82, zPos);
      _dummy.updateMatrix();
      bollardCaps.setMatrixAt(i, _dummy.matrix);
    }
    bollardBodies.instanceMatrix.needsUpdate = true;
    bollardCaps.instanceMatrix.needsUpdate = true;
    bollardBodies.computeBoundingSphere();
    bollardCaps.computeBoundingSphere();
    scene.add(bollardBodies, bollardCaps);

    // Courtyard planters with stylized trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x201815, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e2420, roughness: 0.82 });
    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.14, 1.5, 8);
    const foliageGeo = new THREE.DodecahedronGeometry(0.75, 0);
    scene.add(
      createTreeGroup(-8.2, 0.8, 1.05, trunkMat, foliageMat, trunkGeo, foliageGeo),
      createTreeGroup(-8.4, 7.6, 0.92, trunkMat, foliageMat, trunkGeo, foliageGeo),
      createTreeGroup(2.1, 0.6, 0.96, trunkMat, foliageMat, trunkGeo, foliageGeo),
    );

    // --- Shared geometry/material library for walking employees ---
    const sharedEmp = {
      shadows: !isSoftwareGl,
      legGeo: new THREE.CapsuleGeometry(0.085, 0.62, 6, 12),
      shoeGeo: new THREE.BoxGeometry(0.15, 0.08, 0.28),
      torsoGeo: new THREE.BoxGeometry(0.42, 0.62, 0.24),
      shirtGeo: new THREE.BoxGeometry(0.18, 0.24, 0.04),
      badgeGeo: new THREE.BoxGeometry(0.07, 0.1, 0.02),
      armGeo: new THREE.CapsuleGeometry(0.068, 0.42, 6, 10),
      handGeo: new THREE.SphereGeometry(0.068, 10, 10),
      bagGeo: new THREE.BoxGeometry(0.08, 0.3, 0.42),
      headGeo: new THREE.SphereGeometry(0.17, 16, 16),
      hairGeo: new THREE.SphereGeometry(0.178, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      shoeMat: new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.45 }),
      bagMat: new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.42, metalness: 0.25 }),
      bagOrangeMat: new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.42, metalness: 0.15 }),
      orangeAccentMat: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.7,
      }),
      shadowDiscGeo: new THREE.CircleGeometry(0.42, 16),
      shadowDiscMat: new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    };

    // Walking paths converging smoothly into the office lobby entrance (-3.0, 0, -4.35)
    const employeeConfigs = [
      {
        startProgress: 0.08,
        speed: 0.072,
        phase: 0.0,
        scale: 1.02,
        hasBag: true,
        bagOrange: false,
        suitColor: 0x27272a,
        shirtColor: 0xf4f4f5,
        pantsColor: 0x18181b,
        skinColor: 0xc68642,
        hairColor: 0x111111,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-4.0, 0, 14.5),
          new THREE.Vector3(-3.6, 0, 7.5),
          new THREE.Vector3(-3.2, 0, 1.0),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.26,
        speed: 0.068,
        phase: 1.8,
        scale: 0.96,
        hasBag: true,
        bagOrange: true,
        suitColor: 0xea580c,
        shirtColor: 0x18181b,
        pantsColor: 0x18181b,
        skinColor: 0x8d5524,
        hairColor: 0x09090b,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-12.5, 0, 10.5),
          new THREE.Vector3(-6.8, 0, 5.2),
          new THREE.Vector3(-4.0, 0, 0.2),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.48,
        speed: 0.078,
        phase: 3.1,
        scale: 1.0,
        hasBag: false,
        suitColor: 0x3f3f46,
        shirtColor: 0xe4e4e7,
        pantsColor: 0x09090b,
        skinColor: 0xe0ac69,
        hairColor: 0x1c1917,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-2.1, 0, 13.8),
          new THREE.Vector3(-2.2, 0, 7.0),
          new THREE.Vector3(-2.7, 0, 0.8),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.68,
        speed: 0.074,
        phase: 0.9,
        scale: 0.98,
        hasBag: true,
        bagOrange: false,
        suitColor: 0xd4d4d8,
        shirtColor: 0x27272a,
        pantsColor: 0x1f2937,
        skinColor: 0xc68642,
        hairColor: 0x141414,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-9.5, 0, 12.8),
          new THREE.Vector3(-5.0, 0, 6.2),
          new THREE.Vector3(-3.6, 0, 0.4),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.85,
        speed: 0.066,
        phase: 4.5,
        scale: 1.03,
        hasBag: true,
        bagOrange: false,
        suitColor: 0x18181b,
        shirtColor: 0xf97316,
        pantsColor: 0x27272a,
        skinColor: 0xf1c27d,
        hairColor: 0x271911,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-1.4, 0, 12.2),
          new THREE.Vector3(-1.8, 0, 5.5),
          new THREE.Vector3(-2.6, 0, -0.2),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.36,
        speed: 0.07,
        phase: 2.3,
        scale: 0.95,
        hasBag: false,
        suitColor: 0xc2410c,
        shirtColor: 0xf4f4f5,
        pantsColor: 0x18181b,
        skinColor: 0x8d5524,
        hairColor: 0x0a0a0a,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-14.0, 0, 6.5),
          new THREE.Vector3(-7.8, 0, 2.8),
          new THREE.Vector3(-4.2, 0, -0.6),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
      {
        startProgress: 0.58,
        speed: 0.064,
        phase: 5.1,
        scale: 1.01,
        hasBag: true,
        bagOrange: true,
        suitColor: 0x52525b,
        shirtColor: 0xf4f4f5,
        pantsColor: 0x18181b,
        skinColor: 0xe0ac69,
        hairColor: 0x171717,
        curve: new THREE.CatmullRomCurve3([
          new THREE.Vector3(-3.2, 0, 15.2),
          new THREE.Vector3(-3.8, 0, 8.6),
          new THREE.Vector3(-3.4, 0, 2.0),
          new THREE.Vector3(-3.0, 0, -4.7),
        ]),
      },
    ];

    const employees = employeeConfigs.map((cfg) => {
      const emp = createEmployeeFigure(cfg, sharedEmp);
      scene.add(emp.group);
      return emp;
    });

    // Reusable vectors for path updates (zero per-frame allocations)
    const _pos = new THREE.Vector3();
    const _nextPos = new THREE.Vector3();
    const _projVec = new THREE.Vector3();

    // Subtle floating ambient orange dust embers for atmospheric dusk depth
    const dustCount = 48;
    const dustGeo = new THREE.OctahedronGeometry(0.055, 0);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.55 });
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    dustMesh.frustumCulled = false;
    const dustSeeds = Array.from({ length: dustCount }, (_, i) => ({
      x: -18 + ((i * 29) % 100) / 100 * 28,
      y: 0.8 + ((i * 19) % 100) / 100 * 11,
      z: -10 + ((i * 43) % 100) / 100 * 24,
      speed: 0.15 + ((i * 13) % 100) / 100 * 0.25,
      phase: i * 0.9,
    }));
    scene.add(dustMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (event) => {
      pointerRef.current.x = THREE.MathUtils.clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let frameId = 0;
    let disposed = false;
    let doorOpenAmt = 0;
    let doorTriggered = false;

    const updateScene = (delta) => {
      elapsed += delta;
      let someoneNearDoor = false;

      for (let i = 0; i < employees.length; i += 1) {
        const emp = employees[i];
        emp.progress = (emp.progress + emp.speed * delta) % 1;

        emp.curve.getPointAt(emp.progress, _pos);
        const lookT = Math.min(emp.progress + 0.015, 1);
        emp.curve.getPointAt(lookT, _nextPos);

        emp.group.position.set(_pos.x, 0, _pos.z);
        if (_nextPos.distanceToSquared(_pos) > 0.0001) {
          emp.group.lookAt(_nextPos.x, 0, _nextPos.z);
        }

        // Smooth scale fade right at start of sidewalk & upon stepping inside doorway
        let visScale = 1;
        if (emp.progress < 0.05) visScale = emp.progress / 0.05;
        else if (emp.progress > 0.93) visScale = Math.max(0.01, (1 - emp.progress) / 0.07);
        const baseScale = employeeConfigs[i].scale || 1;
        emp.group.scale.setScalar(baseScale * visScale);

        // Trigger automatic glass lobby doors when employee approaches
        if (_pos.z < -1.0) someoneNearDoor = true;

        // Articulated stride cycle
        const stride = elapsed * (emp.speed * 86) + emp.stridePhase;
        const legSwing = Math.sin(stride) * 0.52;
        emp.leftLegPivot.rotation.x = legSwing;
        emp.rightLegPivot.rotation.x = -legSwing;
        emp.leftArmPivot.rotation.x = -legSwing * 0.72;
        emp.rightArmPivot.rotation.x = emp.hasBag ? legSwing * 0.22 : legSwing * 0.72;
        // Subtle vertical body bob per step
        emp.bodyRoot.position.y = Math.abs(Math.sin(stride)) * 0.045;

        // Emit subtle spatialized footstep aligned to each ground contact
        const stepIdx = Math.floor(stride / Math.PI);
        if (emp.lastStepIdx === null) {
          emp.lastStepIdx = stepIdx;
        } else if (stepIdx !== emp.lastStepIdx) {
          emp.lastStepIdx = stepIdx;
          if (soundEnabledRef.current && visScale > 0.3 && isOfficeAudioReady()) {
            const dist = _pos.distanceTo(camera.position);
            if (dist < 28) {
              _projVec.copy(_pos).project(camera);
              const pan = THREE.MathUtils.clamp(_projVec.x * 0.65, -0.75, 0.75);
              playAmbientFootstep({
                pan,
                distance: dist,
                toneShift: 0.9 + ((i * 7) % 5) * 0.045,
              });
            }
          }
        }
      }

      // Smoothly slide automatic office entrance doors open/closed
      if (someoneNearDoor && !doorTriggered && doorOpenAmt < 0.25) {
        doorTriggered = true;
        if (soundEnabledRef.current && isOfficeAudioReady()) {
          playSlidingLobbyDoorSound();
        }
      } else if (!someoneNearDoor && doorOpenAmt < 0.12) {
        doorTriggered = false;
      }
      doorOpenAmt = THREE.MathUtils.damp(doorOpenAmt, someoneNearDoor ? 1 : 0, 5.0, delta);
      leftDoor.position.x = -0.74 - doorOpenAmt * 1.1;
      rightDoor.position.x = 0.74 + doorOpenAmt * 1.1;

      // Floating warm ambient dusk particles
      for (let i = 0; i < dustCount; i += 1) {
        const p = dustSeeds[i];
        _dummy.position.set(
          p.x + Math.sin(elapsed * p.speed + p.phase) * 0.6,
          p.y + Math.cos(elapsed * p.speed * 1.1 + p.phase) * 0.45,
          p.z,
        );
        _dummy.rotation.set(elapsed * 0.4 + p.phase, elapsed * 0.3, 0);
        _dummy.scale.setScalar(0.6 + Math.sin(elapsed * 1.2 + p.phase) * 0.3);
        _dummy.updateMatrix();
        dustMesh.setMatrixAt(i, _dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;

      // Subtle camera parallax drift following pointer
      const targetX = baseCamPos.x + pointerRef.current.x * 1.15;
      const targetY = baseCamPos.y - pointerRef.current.y * 0.45;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 2.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 2.2, delta);
      camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
    };

    const afterDraw = (cb) => {
      const gl = renderer.getContext();
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      updateScene(delta);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      updateScene(0.5);
      renderer.render(scene, camera);
    } else {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      resizeObserver.disconnect();

      scene.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      facadeTex.dispose();
      facadeEmissiveTex.dispose();
      plazaTex.dispose();
      signTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <img
        src={authFallbackArtwork}
        alt="Obsidian office architecture illuminated with warm orange light"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
      />
    );
  }

  return <div ref={mountRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
