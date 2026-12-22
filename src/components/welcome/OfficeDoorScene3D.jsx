import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import fallbackArtwork from '../../assets/images/auth_orange_black_1797913368028.jpg';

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

function playDoorOpenSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Subtle metallic latch release click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(520, now);
    clickOsc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
    clickGain.gain.setValueAtTime(0.08, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.08);

    // Warm low pneumatic chime / swell as the lobby opens
    const swellOsc = ctx.createOscillator();
    const swellGain = ctx.createGain();
    swellOsc.type = 'sine';
    swellOsc.frequency.setValueAtTime(196, now + 0.06);
    swellOsc.frequency.exponentialRampToValueAtTime(293.66, now + 0.65);
    swellGain.gain.setValueAtTime(0.001, now + 0.06);
    swellGain.gain.linearRampToValueAtTime(0.045, now + 0.25);
    swellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    swellOsc.connect(swellGain).connect(ctx.destination);
    swellOsc.start(now + 0.06);
    swellOsc.stop(now + 0.95);

    window.setTimeout(() => {
      ctx.close?.().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

function createWallStoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0e0e11';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural stone panel seams
  const rowH = 128;
  const colW = 256;
  for (let r = 0; r < 4; r += 1) {
    const offset = r % 2 === 0 ? 0 : colW / 2;
    for (let c = -1; c < 3; c += 1) {
      const shade = 13 + ((r * 7 + c * 11 + 20) % 6);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 3})`;
      ctx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, r * rowH, 512, 2);
  }

  // Fine stone grain
  for (let i = 0; i < 1600; i += 1) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    const alpha = (i % 5) * 0.008;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createPlazaTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c0c0f';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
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

function createLobbySlatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#140b06';
  ctx.fillRect(0, 0, 512, 512);

  // Warm vertical walnut/bronze acoustic slats inside the lobby
  const slatCount = 32;
  const w = 512 / slatCount;
  for (let i = 0; i < slatCount; i += 1) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#4f240d');
    grad.addColorStop(0.55, '#7c320d');
    grad.addColorStop(1, '#291105');
    ctx.fillStyle = grad;
    ctx.fillRect(i * w + 2, 0, w - 5, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createHeaderSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#070709';
  ctx.fillRect(0, 0, 1024, 176);

  ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 160);

  ctx.fillStyle = '#f97316';
  ctx.font = '700 62px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMPLOYEE PORTAL', 512, 74);

  ctx.fillStyle = '#e4e4e7';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('MAIN ENTRANCE', 512, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorFrostedBandTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(249, 115, 22, 0.42)';
  ctx.fillRect(0, 56, 512, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 68, 512, 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightSpillTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 40, 12, 256, 120, 420);
  grad.addColorStop(0, 'rgba(255, 140, 50, 0.92)');
  grad.addColorStop(0.32, 'rgba(249, 115, 22, 0.48)');
  grad.addColorStop(0.7, 'rgba(234, 88, 12, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlanterGroup(x, z, trunkMat, foliageMat, stoneMat, glowMat) {
  const group = new THREE.Group();

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 1.18), stoneMat);
  box.position.y = 0.28;
  box.receiveShadow = true;

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.24), glowMat);
  trim.position.y = 0.56;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.35, 10), trunkMat);
  trunk.position.y = 1.24;

  const foliage1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), foliageMat);
  foliage1.position.y = 2.02;

  const foliage2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), foliageMat);
  foliage2.position.set(0.28, 2.38, -0.16);

  group.add(box, trim, trunk, foliage1, foliage2);
  group.position.set(x, 0, z);
  return group;
}

function buildDoorLeaf({ side, frameMat, glassMat, handleMat, accentMat, frostedMat, shadows }) {
  // side: -1 for left door (hinge on left edge, panel extends +X), +1 for right door (extends -X)
  const dir = side === -1 ? 1 : -1;
  const width = 1.56;
  const height = 3.16;
  const depth = 0.09;

  const pivot = new THREE.Group();
  const leaf = new THREE.Group();
  pivot.add(leaf);

  const stileW = 0.14;
  const topRailH = 0.16;
  const botRailH = 0.28;

  // Outer hinge stile
  const outerStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, height, depth), frameMat);
  outerStile.position.set(dir * (stileW / 2), height / 2, 0);
  outerStile.castShadow = shadows;
  outerStile.receiveShadow = true;

  // Inner meeting stile
  const innerStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, height, depth), frameMat);
  innerStile.position.set(dir * (width - stileW / 2), height / 2, 0);
  innerStile.castShadow = shadows;
  innerStile.receiveShadow = true;

  // Top rail
  const innerW = width - stileW * 2;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, topRailH, depth), frameMat);
  topRail.position.set(dir * (width / 2), height - topRailH / 2, 0);

  // Bottom kickplate rail
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, botRailH, depth + 0.012), frameMat);
  botRail.position.set(dir * (width / 2), botRailH / 2, 0);

  // Smoked architectural glass core
  const glassH = height - topRailH - botRailH;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(innerW, glassH, 0.025), glassMat);
  glass.position.set(dir * (width / 2), botRailH + glassH / 2, 0);
  glass.renderOrder = 2;

  // Subtle horizontal frosted accent band at eye level
  const frostedBand = new THREE.Mesh(new THREE.PlaneGeometry(innerW - 0.02, 0.28), frostedMat);
  frostedBand.position.set(dir * (width / 2), 1.56, 0.018);
  frostedBand.renderOrder = 3;

  // Illuminated thin orange inner edge strip framing the center seam
  const edgeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.022, height - 0.08, depth + 0.016), accentMat);
  edgeAccent.position.set(dir * (width - 0.012), height / 2, 0);

  // Mid push rail across glass
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.045, 0.055), frameMat);
  midRail.position.set(dir * (width / 2), 1.12, 0.01);

  // Tall architectural vertical pull handle on exterior side
  const handleX = dir * (width - 0.27);
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.18, 16), handleMat);
  handleBar.position.set(handleX, 1.38, 0.14);
  handleBar.castShadow = shadows;

  const standoffTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), handleMat);
  standoffTop.rotation.x = Math.PI / 2;
  standoffTop.position.set(handleX, 1.84, 0.078);

  const standoffBot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), handleMat);
  standoffBot.rotation.x = Math.PI / 2;
  standoffBot.position.set(handleX, 0.92, 0.078);

  // Interior matching handle bar (visible when swinging open)
  const innerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.04, 12), handleMat);
  innerBar.position.set(handleX, 1.38, -0.11);

  // Architectural hinge knuckles on outer stile
  const hingeGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10);
  [0.52, 1.58, 2.66].forEach((hy) => {
    const hinge = new THREE.Mesh(hingeGeo, handleMat);
    hinge.position.set(dir * 0.008, hy, 0.052);
    leaf.add(hinge);
  });

  leaf.add(
    outerStile,
    innerStile,
    topRail,
    botRail,
    glass,
    frostedBand,
    edgeAccent,
    midRail,
    handleBar,
    standoffTop,
    standoffBot,
    innerBar,
  );

  // Place pivot at hinge edge of the doorway frame
  pivot.position.set(side * 1.59, 0.08, 0);
  return pivot;
}

export default function OfficeDoorScene3D({ isOpening, onHoverChange, onDoorClick, onTransitionComplete }) {
  const mountRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const isOpeningRef = useRef(isOpening);
  const hoveredRef = useRef(false);
  const callbacksRef = useRef({ onHoverChange, onDoorClick, onTransitionComplete });
  const [webglFailed, setWebglFailed] = useState(false);

  callbacksRef.current = { onHoverChange, onDoorClick, onTransitionComplete };

  useEffect(() => {
    isOpeningRef.current = isOpening;
    if (isOpening) {
      playDoorOpenSound();
    }
  }, [isOpening]);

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
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x060608, 1);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060608);
    scene.fog = new THREE.FogExp2(0x060608, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    const baseCam = { x: 0, y: 1.92, z: 7.9 };
    const lookTarget = { x: 0, y: 1.98, z: -0.4 };
    camera.position.set(baseCam.x, baseCam.y, baseCam.z);
    camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);

    // Three-point architectural lighting rig + warm interior foyer illumination
    const hemi = new THREE.HemisphereLight(0xa1a1aa, 0x1a0b04, 0.62);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe1bc, 2.0);
    keyLight.position.set(4.5, 9.5, 8.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 9;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf97316, 0.85);
    rimLight.position.set(-7, 5.5, 5);
    scene.add(rimLight);

    const lobbyLightMain = new THREE.PointLight(0xff7e26, 26, 18, 1.45);
    lobbyLightMain.position.set(0, 3.1, -2.5);
    scene.add(lobbyLightMain);

    const lobbyLightWarm = new THREE.PointLight(0xffb464, 16, 14, 1.5);
    lobbyLightWarm.position.set(0, 1.8, -5.2);
    scene.add(lobbyLightWarm);

    const thresholdLight = new THREE.SpotLight(0xff7722, 18, 12, Math.PI / 3.4, 0.72, 1.2);
    thresholdLight.position.set(0, 3.55, 1.55);
    thresholdLight.target.position.set(0, 0, 1.6);
    scene.add(thresholdLight, thresholdLight.target);

    // Procedural textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const stoneTex = createWallStoneTexture();
    const plazaTex = createPlazaTileTexture();
    const slatTex = createLobbySlatTexture();
    const signTex = createHeaderSignTexture();
    const frostedTex = createDoorFrostedBandTexture();
    const spillTex = createLightSpillTexture();
    [stoneTex, plazaTex, slatTex, signTex, frostedTex, spillTex].forEach((t) => {
      t.anisotropy = maxAniso;
    });

    // Materials
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x16161a,
      roughness: 0.72,
      metalness: 0.16,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x111115,
      roughness: 0.32,
      metalness: 0.82,
    });

    const handleMat = new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.55,
    });

    const accentStripMat = new THREE.MeshStandardMaterial({
      color: 0xff7a29,
      emissive: 0xf97316,
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.2,
    });

    const seamAccentMat = new THREE.MeshStandardMaterial({
      color: 0xff8a3d,
      emissive: 0xf97316,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });

    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d120b,
      metalness: 0.18,
      roughness: 0.08,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });

    const frostedMat = new THREE.MeshBasicMaterial({
      map: frostedTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    // --- Exterior Plaza Ground ---
    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      color: 0x141418,
      roughness: 0.42,
      metalness: 0.28,
    });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.z = 12;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Raised granite entry walkway runner guiding straight into the door
    const runnerMat = new THREE.MeshStandardMaterial({
      color: 0x1d1d22,
      roughness: 0.34,
      metalness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runner = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 12.0), runnerMat);
    runner.position.set(0, 0.04, 5.9);
    runner.receiveShadow = true;
    scene.add(runner);

    // Orange leading walkway light strips flanking the runner
    const stripGeo = new THREE.BoxGeometry(0.06, 0.03, 11.4);
    const stripL = new THREE.Mesh(stripGeo, accentStripMat);
    stripL.position.set(-1.92, 0.06, 5.7);
    const stripR = new THREE.Mesh(stripGeo, accentStripMat);
    stripR.position.set(1.92, 0.06, 5.7);
    scene.add(stripL, stripR);

    // Dynamic golden-orange light spill across threshold when door opens
    const spillMat = new THREE.MeshBasicMaterial({
      map: spillTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const spillPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 8.6), spillMat);
    spillPlane.rotation.x = -Math.PI / 2;
    spillPlane.position.set(0, 0.092, 3.7);
    scene.add(spillPlane);

    // --- Architectural Facade & Recessed Entryway ---
    const facadeGroup = new THREE.Group();
    scene.add(facadeGroup);

    // Flanking stone facade walls leaving a clear 3.24m x 4.18m aperture
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 9.2, 0.9), stoneWallMat);
    leftWall.position.set(-6.64, 4.6, -0.35);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(10.0, 9.2, 0.9), stoneWallMat);
    rightWall.position.set(6.64, 4.6, -0.35);
    rightWall.receiveShadow = true;

    // Upper facade spandrel above transom
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(3.32, 4.94, 0.9), stoneWallMat);
    upperWall.position.set(0, 6.73, -0.35);
    facadeGroup.add(leftWall, rightWall, upperWall);

    // Vertical architectural orange light fins framing the portal
    const finGeo = new THREE.BoxGeometry(0.11, 5.6, 0.16);
    const leftFin = new THREE.Mesh(finGeo, accentStripMat);
    leftFin.position.set(-2.06, 2.8, 0.16);
    const rightFin = new THREE.Mesh(finGeo, accentStripMat);
    rightFin.position.set(2.06, 2.8, 0.16);
    facadeGroup.add(leftFin, rightFin);

    // Heavy brushed steel portal frame
    const jambGeo = new THREE.BoxGeometry(0.24, 4.38, 0.56);
    const leftJamb = new THREE.Mesh(jambGeo, steelMat);
    leftJamb.position.set(-1.72, 2.19, 0.04);
    const rightJamb = new THREE.Mesh(jambGeo, steelMat);
    rightJamb.position.set(1.72, 2.19, 0.04);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.2, 0.58), steelMat);
    lintel.position.set(0, 3.34, 0.04);

    const transomHeader = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.18, 0.58), steelMat);
    transomHeader.position.set(0, 4.28, 0.04);

    // Transom smoked glass above doors
    const transomGlass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 0.03), glassDoorMat);
    transomGlass.position.set(0, 3.81, 0.0);
    const transomMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), steelMat);
    transomMullion.position.set(0, 3.81, 0.0);

    facadeGroup.add(leftJamb, rightJamb, lintel, transomHeader, transomGlass, transomMullion);

    // Sleek cantilevered overhead entrance canopy + backlit portal sign
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.34, 2.2), steelMat);
    canopy.position.set(0, 4.54, 1.05);
    canopy.castShadow = !isSoftwareGl;
    const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.06, 0.09), accentStripMat);
    canopyGlow.position.set(0, 4.37, 2.12);
    const canopySoffit = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.65),
      new THREE.MeshBasicMaterial({ color: 0xff7a29, transparent: true, opacity: 0.14 }),
    );
    canopySoffit.rotation.x = Math.PI / 2;
    canopySoffit.position.set(0, 4.365, 1.02);

    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.78,
      roughness: 0.32,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.68, 0.12), signMat);
    signBoard.position.set(0, 5.14, 1.96);

    facadeGroup.add(canopy, canopyGlow, canopySoffit, signBoard);

    // --- Warm Executive Lobby Interior (visible behind glass & revealed when doors swing open!) ---
    const lobbyGroup = new THREE.Group();
    scene.add(lobbyGroup);

    const lobbyFloorMat = new THREE.MeshStandardMaterial({
      color: 0x1e130b,
      roughness: 0.22,
      metalness: 0.42,
    });
    const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 10.5), lobbyFloorMat);
    lobbyFloor.rotation.x = -Math.PI / 2;
    lobbyFloor.position.set(0, 0.08, -4.9);
    lobbyGroup.add(lobbyFloor);

    const lobbyCeilMat = new THREE.MeshStandardMaterial({ color: 0x140d09, roughness: 0.65 });
    const lobbyCeil = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 10.5), lobbyCeilMat);
    lobbyCeil.rotation.x = Math.PI / 2;
    lobbyCeil.position.set(0, 4.65, -4.9);
    lobbyGroup.add(lobbyCeil);

    // Warm backlit wood-slat reception back wall
    const lobbyBackMat = new THREE.MeshStandardMaterial({
      map: slatTex,
      emissiveMap: slatTex,
      emissive: new THREE.Color(0xff6b1a),
      emissiveIntensity: 0.72,
      roughness: 0.55,
      metalness: 0.18,
    });
    const lobbyBack = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 4.7), lobbyBackMat);
    lobbyBack.position.set(0, 2.38, -7.8);
    lobbyGroup.add(lobbyBack);

    const lobbySideMat = new THREE.MeshStandardMaterial({
      color: 0x1c120b,
      roughness: 0.62,
      metalness: 0.14,
    });
    const lobbySideL = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 4.7), lobbySideMat);
    lobbySideL.rotation.y = Math.PI / 2;
    lobbySideL.position.set(-4.6, 2.38, -4.1);
    const lobbySideR = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 4.7), lobbySideMat);
    lobbySideR.rotation.y = -Math.PI / 2;
    lobbySideR.position.set(4.6, 2.38, -4.1);
    lobbyGroup.add(lobbySideL, lobbySideR);

    // Minimalist reception desk glowing inside the open entrance
    const deskBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.04, 0.85), steelMat);
    deskBody.position.set(0, 0.6, -5.2);
    const deskReveal = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.08, 0.06), accentStripMat);
    deskReveal.position.set(0, 0.94, -4.75);
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.32, 0.08, 0.96),
      new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.25, metalness: 0.25 }),
    );
    deskTop.position.set(0, 1.16, -5.2);
    lobbyGroup.add(deskBody, deskReveal, deskTop);

    // Overhead warm linear ceiling lights leading inside
    const ceilLightGeo = new THREE.BoxGeometry(0.12, 0.05, 6.2);
    const ceilLightMat = new THREE.MeshStandardMaterial({
      color: 0xffd1a3,
      emissive: 0xff7a29,
      emissiveIntensity: 1.4,
    });
    [-1.4, 0, 1.4].forEach((lx) => {
      const strip = new THREE.Mesh(ceilLightGeo, ceilLightMat);
      strip.position.set(lx, 4.58, -4.0);
      lobbyGroup.add(strip);
    });

    // --- Hero Articulated Double Office Doors ---
    const leftDoorPivot = buildDoorLeaf({
      side: -1,
      frameMat: steelMat,
      glassMat: glassDoorMat,
      handleMat,
      accentMat: seamAccentMat,
      frostedMat,
      shadows: !isSoftwareGl,
    });
    const rightDoorPivot = buildDoorLeaf({
      side: 1,
      frameMat: steelMat,
      glassMat: glassDoorMat,
      handleMat,
      accentMat: seamAccentMat,
      frostedMat,
      shadows: !isSoftwareGl,
    });
    scene.add(leftDoorPivot, rightDoorPivot);

    // Invisible click/hover raycast proxy covering the double doorway
    const doorHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(3.35, 3.35, 0.45),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    doorHitbox.position.set(0, 1.68, 0.14);
    scene.add(doorHitbox);

    // --- Flanking Courtyard Framing (planters & bollards) ---
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241914, roughness: 0.9 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b231e, roughness: 0.85 });
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.65, metalness: 0.18 });
    scene.add(
      createPlanterGroup(-3.85, 1.25, trunkMat, foliageMat, planterMat, accentStripMat),
      createPlanterGroup(3.85, 1.25, trunkMat, foliageMat, planterMat, accentStripMat),
    );

    const bollardGeo = new THREE.CylinderGeometry(0.085, 0.1, 0.78, 12);
    const bollardCapGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12);
    const bollardCount = 6;
    const bollards = new THREE.InstancedMesh(bollardGeo, steelMat, bollardCount);
    const bollardCaps = new THREE.InstancedMesh(bollardCapGeo, accentStripMat, bollardCount);
    for (let i = 0; i < bollardCount; i += 1) {
      const side = i % 2 === 0 ? -2.42 : 2.42;
      const row = Math.floor(i / 2);
      const zPos = 1.6 + row * 2.25;
      _dummy.position.set(side, 0.39, zPos);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      bollards.setMatrixAt(i, _dummy.matrix);
      _dummy.position.set(side, 0.78, zPos);
      _dummy.updateMatrix();
      bollardCaps.setMatrixAt(i, _dummy.matrix);
    }
    bollards.computeBoundingSphere();
    bollardCaps.computeBoundingSphere();
    scene.add(bollards, bollardCaps);

    // Subtle floating warm amber dust motes around the entrance
    const dustCount = 34;
    const dustGeo = new THREE.OctahedronGeometry(0.032, 0);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.5 });
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    dustMesh.frustumCulled = false;
    const dustSeeds = Array.from({ length: dustCount }, (_, i) => ({
      x: -4.2 + ((i * 37) % 100) / 100 * 8.4,
      y: 0.6 + ((i * 23) % 100) / 100 * 3.8,
      z: -0.5 + ((i * 53) % 100) / 100 * 6.0,
      speed: 0.18 + ((i * 17) % 100) / 100 * 0.25,
      phase: i * 0.8,
    }));
    scene.add(dustMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for direct hover & click on the 3D door
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let lastRaycastAt = 0;

    const updateNdc = (event) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const hitDoor = (event) => {
      updateNdc(event);
      raycaster.setFromCamera(pointerNdc, camera);
      return raycaster.intersectObject(doorHitbox, false).length > 0;
    };

    const onPointerMove = (event) => {
      pointerRef.current.x = THREE.MathUtils.clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);

      if (isOpeningRef.current) {
        if (hoveredRef.current) {
          hoveredRef.current = false;
          renderer.domElement.style.cursor = 'default';
          callbacksRef.current.onHoverChange?.(false);
        }
        return;
      }

      const now = performance.now();
      if (now - lastRaycastAt < 45) return;
      lastRaycastAt = now;

      const over = hitDoor(event);
      if (over !== hoveredRef.current) {
        hoveredRef.current = over;
        renderer.domElement.style.cursor = over ? 'pointer' : 'default';
        callbacksRef.current.onHoverChange?.(over);
      }
    };

    const onPointerDown = (event) => {
      if (isOpeningRef.current) return;
      if (hitDoor(event)) {
        callbacksRef.current.onDoorClick?.();
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let openElapsed = 0;
    let doorAngle = 0;
    let glowBoost = 0;
    let finished = false;
    let frameId = 0;
    let disposed = false;

    const updateScene = (delta) => {
      elapsed += delta;

      const opening = isOpeningRef.current;
      const hovered = hoveredRef.current && !opening;

      if (opening) {
        openElapsed += delta;
      }

      // Target door swing: closed (0), slightly inviting crack on hover (0.11 rad), wide open when entered (1.72 rad)
      const targetAngle = opening ? 1.72 : hovered ? 0.11 : 0;
      const angleLambda = opening ? (prefersReducedMotion ? 14 : 3.9) : 5.5;
      doorAngle = THREE.MathUtils.damp(doorAngle, targetAngle, angleLambda, delta);

      // Symmetrical inward swing into the warm lobby
      leftDoorPivot.rotation.y = doorAngle;
      rightDoorPivot.rotation.y = -doorAngle;

      // Subtle tactile glow increase on hover & dramatic light spill when opening
      const targetGlow = opening ? 1.0 : hovered ? 0.42 : 0.0;
      glowBoost = THREE.MathUtils.damp(glowBoost, targetGlow, 4.5, delta);

      handleMat.emissiveIntensity = 0.25 + glowBoost * 0.85;
      seamAccentMat.emissiveIntensity = 0.9 + glowBoost * 1.15;
      lobbyLightMain.intensity = 26 + glowBoost * 34;
      lobbyLightWarm.intensity = 16 + glowBoost * 24;
      lobbyBackMat.emissiveIntensity = 0.72 + glowBoost * 0.48;
      spillMat.opacity = 0.28 + glowBoost * 0.56;
      spillPlane.scale.set(1 + glowBoost * 0.26, 1 + glowBoost * 0.35, 1);

      // Smooth camera motion: subtle parallax when idle -> glide straight through open door on enter
      if (!opening) {
        const camX = baseCam.x + pointerRef.current.x * 0.42;
        const camY = baseCam.y - pointerRef.current.y * 0.16;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camX, 2.8, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camY, 2.8, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, baseCam.z, 2.8, delta);
        camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
      } else {
        const glideDelay = prefersReducedMotion ? 0.05 : 0.22;
        const glideT = Math.max(0, openElapsed - glideDelay);
        const targetZ = glideT > 0 ? -1.45 : baseCam.z - 0.35;
        const targetY = glideT > 0 ? 1.72 : baseCam.y;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, 3.6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 2.6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, prefersReducedMotion ? 10 : 2.15, delta);
        camera.lookAt(0, 1.82, -5.2);

        const doneAt = prefersReducedMotion ? 0.45 : 1.38;
        if (!finished && openElapsed >= doneAt) {
          finished = true;
          callbacksRef.current.onTransitionComplete?.();
        }
      }

      // Gentle floating amber dust motes
      for (let i = 0; i < dustCount; i += 1) {
        const p = dustSeeds[i];
        _dummy.position.set(
          p.x + Math.sin(elapsed * p.speed + p.phase) * 0.28,
          p.y + Math.cos(elapsed * p.speed * 1.05 + p.phase) * 0.22,
          p.z,
        );
        _dummy.rotation.set(elapsed * 0.35 + p.phase, elapsed * 0.25, 0);
        _dummy.scale.setScalar(0.65 + Math.sin(elapsed * 1.3 + p.phase) * 0.28);
        _dummy.updateMatrix();
        dustMesh.setMatrixAt(i, _dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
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
      updateScene(0.02);
      renderer.render(scene, camera);
      const reducedTick = () => {
        if (disposed) return;
        if (isOpeningRef.current) {
          const delta = Math.min(clock.getDelta(), 0.05);
          updateScene(delta);
          renderer.render(scene, camera);
        }
        frameId = requestAnimationFrame(reducedTick);
      };
      frameId = requestAnimationFrame(reducedTick);
    } else {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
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
      stoneTex.dispose();
      plazaTex.dispose();
      slatTex.dispose();
      signTex.dispose();
      frostedTex.dispose();
      spillTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <button
        type="button"
        onClick={() => callbacksRef.current.onDoorClick?.()}
        aria-label="Open office door to sign in"
        className="absolute inset-0 h-full w-full cursor-pointer border-0 bg-[#060608] p-0"
      >
        <img
          src={fallbackArtwork}
          alt="Employee Portal office entrance illuminated in orange and black"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-75"
        />
      </button>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
