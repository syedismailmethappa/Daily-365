// Realistic Web Audio API sound engine for the 3D office entrance door & walking footsteps.
// Lives at module scope so audio unlocks synchronously on user gesture and sustains naturally
// across the route transition into Sign In without clipping or missing assets.

let sharedCtx = null;
let sharedPinkBuffer = null;
let sharedWhiteBuffer = null;
let sharedLobbyImpulse = null;
let sharedBuses = null;
let lastTriggerMs = 0;
let lastAmbientStepMs = 0;
let lastSlideDoorMs = 0;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
    sharedPinkBuffer = null;
    sharedWhiteBuffer = null;
    sharedLobbyImpulse = null;
    sharedBuses = null;
  }
  return sharedCtx;
}

function getSharedBuses(ctx) {
  if (sharedBuses && sharedBuses.ctx === ctx) {
    return sharedBuses;
  }
  const impulseBuf = getLobbyImpulseBuffer(ctx);

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.16;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.92;
  compressor.connect(masterGain).connect(ctx.destination);

  const dryBus = ctx.createGain();
  dryBus.gain.value = 0.88;
  dryBus.connect(compressor);

  const convolver = ctx.createConvolver();
  convolver.buffer = impulseBuf;
  const wetFilter = ctx.createBiquadFilter();
  wetFilter.type = 'lowpass';
  wetFilter.frequency.value = 3400;
  const wetBus = ctx.createGain();
  wetBus.gain.value = 0.42;
  wetBus.connect(convolver).connect(wetFilter).connect(compressor);

  sharedBuses = { ctx, compressor, masterGain, dryBus, wetBus };
  return sharedBuses;
}

export function unlockOfficeAudio() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    getSharedBuses(ctx);
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function isOfficeAudioReady() {
  return Boolean(sharedCtx && sharedCtx.state === 'running');
}

function getPinkNoiseBuffer(ctx) {
  if (sharedPinkBuffer && sharedPinkBuffer.sampleRate === ctx.sampleRate) {
    return sharedPinkBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, sample));
  }

  sharedPinkBuffer = buffer;
  return buffer;
}

function getWhiteNoiseBuffer(ctx) {
  if (sharedWhiteBuffer && sharedWhiteBuffer.sampleRate === ctx.sampleRate) {
    return sharedWhiteBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedWhiteBuffer = buffer;
  return buffer;
}

function getLobbyImpulseBuffer(ctx) {
  if (sharedLobbyImpulse && sharedLobbyImpulse.sampleRate === ctx.sampleRate) {
    return sharedLobbyImpulse;
  }
  const rate = ctx.sampleRate;
  const duration = 1.15;
  const length = Math.floor(rate * duration);
  const buffer = ctx.createBuffer(2, length, rate);

  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Early architectural reflections off glass, stone & reception walls
  const earlyTaps = [
    { ms: 15, l: 0.48, r: 0.34 },
    { ms: 27, l: 0.28, r: 0.44 },
    { ms: 43, l: 0.32, r: 0.24 },
    { ms: 64, l: 0.18, r: 0.26 },
  ];
  earlyTaps.forEach((tap) => {
    const idx = Math.floor((tap.ms / 1000) * rate);
    if (idx < length) {
      left[idx] += tap.l;
      right[idx] += tap.r;
    }
  });

  // Warm diffuse room tail with progressive high-frequency absorption
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / length;
    const decay = Math.pow(1 - t, 2.7) * 0.36;
    const rawL = (Math.random() * 2 - 1) * decay;
    const rawR = (Math.random() * 2 - 1) * decay;
    lpL = lpL * 0.58 + rawL * 0.42;
    lpR = lpR * 0.58 + rawR * 0.42;
    left[i] += lpL;
    right[i] += lpR;
  }

  sharedLobbyImpulse = buffer;
  return buffer;
}

function createPanner(ctx, panValue) {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = panValue;
    return panner;
  }
  const fallback = ctx.createGain();
  return fallback;
}

function scheduleDoorLatch(ctx, dryBus, wetBus, startTime, whiteBuf, pinkBuf) {
  // 1. Handle lever thumb/press micro-click
  const handleNoise = ctx.createBufferSource();
  handleNoise.buffer = whiteBuf;
  const handleFilter = ctx.createBiquadFilter();
  handleFilter.type = 'bandpass';
  handleFilter.frequency.setValueAtTime(2350, startTime);
  handleFilter.Q.setValueAtTime(2.4, startTime);
  const handleGain = ctx.createGain();
  handleGain.gain.setValueAtTime(0.0001, startTime);
  handleGain.gain.linearRampToValueAtTime(0.24, startTime + 0.003);
  handleGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.024);
  handleNoise.connect(handleFilter).connect(handleGain);
  handleGain.connect(dryBus);
  handleGain.connect(wetBus);
  handleNoise.start(startTime);
  handleNoise.stop(startTime + 0.03);

  // Subtle handle housing thud
  const thumpOsc = ctx.createOscillator();
  thumpOsc.type = 'triangle';
  thumpOsc.frequency.setValueAtTime(185, startTime);
  thumpOsc.frequency.exponentialRampToValueAtTime(72, startTime + 0.036);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.14, startTime);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.042);
  thumpOsc.connect(thumpGain).connect(dryBus);
  thumpOsc.start(startTime);
  thumpOsc.stop(startTime + 0.048);

  // 2. Heavy steel latch bolt retract clack (+46ms)
  const latchTime = startTime + 0.046;
  const latchNoise = ctx.createBufferSource();
  latchNoise.buffer = whiteBuf;
  const latchFilter = ctx.createBiquadFilter();
  latchFilter.type = 'bandpass';
  latchFilter.frequency.setValueAtTime(1580, latchTime);
  latchFilter.Q.setValueAtTime(1.7, latchTime);
  const latchGain = ctx.createGain();
  latchGain.gain.setValueAtTime(0.0001, latchTime);
  latchGain.gain.linearRampToValueAtTime(0.32, latchTime + 0.003);
  latchGain.gain.exponentialRampToValueAtTime(0.0001, latchTime + 0.038);
  latchNoise.connect(latchFilter).connect(latchGain);
  latchGain.connect(dryBus);
  latchGain.connect(wetBus);
  latchNoise.start(latchTime);
  latchNoise.stop(latchTime + 0.045);

  // Steel frame latch resonance
  const bodyNoise = ctx.createBufferSource();
  bodyNoise.buffer = pinkBuf;
  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'bandpass';
  bodyFilter.frequency.setValueAtTime(340, latchTime);
  bodyFilter.Q.setValueAtTime(2.6, latchTime);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.0001, latchTime);
  bodyGain.gain.linearRampToValueAtTime(0.28, latchTime + 0.005);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, latchTime + 0.075);
  bodyNoise.connect(bodyFilter).connect(bodyGain);
  bodyGain.connect(dryBus);
  bodyGain.connect(wetBus);
  bodyNoise.start(latchTime);
  bodyNoise.stop(latchTime + 0.085);
}

function scheduleDoorSwing(ctx, dryBus, wetBus, startTime, pinkBuf) {
  // 1. Weatherstrip seal break & threshold air release
  const sealTime = startTime + 0.065;
  const sealSrc = ctx.createBufferSource();
  sealSrc.buffer = pinkBuf;
  const sealFilter = ctx.createBiquadFilter();
  sealFilter.type = 'bandpass';
  sealFilter.frequency.setValueAtTime(520, sealTime);
  sealFilter.frequency.exponentialRampToValueAtTime(210, sealTime + 0.22);
  sealFilter.Q.setValueAtTime(1.3, sealTime);

  const sealGain = ctx.createGain();
  sealGain.gain.setValueAtTime(0.0001, sealTime);
  sealGain.gain.linearRampToValueAtTime(0.18, sealTime + 0.035);
  sealGain.gain.exponentialRampToValueAtTime(0.0001, sealTime + 0.26);

  sealSrc.connect(sealFilter).connect(sealGain);
  sealGain.connect(dryBus);
  sealGain.connect(wetBus);
  sealSrc.start(sealTime);
  sealSrc.stop(sealTime + 0.28);

  // 2. Heavy double-door air whoosh & pneumatic closer sweep
  const swingTime = startTime + 0.09;
  const swingSrc = ctx.createBufferSource();
  swingSrc.buffer = pinkBuf;
  const swingFilter = ctx.createBiquadFilter();
  swingFilter.type = 'lowpass';
  swingFilter.frequency.setValueAtTime(160, swingTime);
  swingFilter.frequency.exponentialRampToValueAtTime(490, swingTime + 0.24);
  swingFilter.frequency.exponentialRampToValueAtTime(135, swingTime + 0.78);
  swingFilter.Q.setValueAtTime(0.85, swingTime);

  const swingGain = ctx.createGain();
  swingGain.gain.setValueAtTime(0.0001, swingTime);
  swingGain.gain.linearRampToValueAtTime(0.24, swingTime + 0.14);
  swingGain.gain.linearRampToValueAtTime(0.14, swingTime + 0.42);
  swingGain.gain.exponentialRampToValueAtTime(0.0001, swingTime + 0.82);

  swingSrc.connect(swingFilter).connect(swingGain);
  swingGain.connect(dryBus);
  swingGain.connect(wetBus);
  swingSrc.start(swingTime);
  swingSrc.stop(swingTime + 0.86);

  // 3. Subtle brushed-steel hinge / closer arm tension
  const hingeSrc = ctx.createBufferSource();
  hingeSrc.buffer = pinkBuf;
  const hingeFilter = ctx.createBiquadFilter();
  hingeFilter.type = 'bandpass';
  hingeFilter.frequency.setValueAtTime(270, swingTime + 0.04);
  hingeFilter.frequency.linearRampToValueAtTime(340, swingTime + 0.46);
  hingeFilter.Q.setValueAtTime(6.0, swingTime + 0.04);

  const hingeGain = ctx.createGain();
  hingeGain.gain.setValueAtTime(0.0001, swingTime + 0.04);
  hingeGain.gain.linearRampToValueAtTime(0.045, swingTime + 0.18);
  hingeGain.gain.exponentialRampToValueAtTime(0.0001, swingTime + 0.62);

  hingeSrc.connect(hingeFilter).connect(hingeGain);
  hingeGain.connect(dryBus);
  hingeGain.connect(wetBus);
  hingeSrc.start(swingTime + 0.04);
  hingeSrc.stop(swingTime + 0.66);
}

function scheduleFootstep(
  ctx,
  dryBus,
  wetBus,
  stepTime,
  whiteBuf,
  pinkBuf,
  { pan = 0, gain = 0.85, wetRatio = 0.3, toneShift = 1.0 },
) {
  const stepDry = ctx.createGain();
  const stepWet = ctx.createGain();
  stepDry.gain.value = gain;
  stepWet.gain.value = gain * wetRatio;

  const panner = createPanner(ctx, pan);
  panner.connect(stepDry);
  panner.connect(stepWet);
  stepDry.connect(dryBus);
  stepWet.connect(wetBus);

  // --- A. HEEL STRIKE ---
  // 1) Low stone/granite structural impact thud
  const heelOsc = ctx.createOscillator();
  heelOsc.type = 'sine';
  heelOsc.frequency.setValueAtTime(118 * toneShift, stepTime);
  heelOsc.frequency.exponentialRampToValueAtTime(46, stepTime + 0.048);
  const heelOscGain = ctx.createGain();
  heelOscGain.gain.setValueAtTime(0.0001, stepTime);
  heelOscGain.gain.linearRampToValueAtTime(0.28, stepTime + 0.004);
  heelOscGain.gain.exponentialRampToValueAtTime(0.0001, stepTime + 0.062);
  heelOsc.connect(heelOscGain).connect(panner);
  heelOsc.start(stepTime);
  heelOsc.stop(stepTime + 0.07);

  // 2) Low-mid floor mass impact burst
  const heelBody = ctx.createBufferSource();
  heelBody.buffer = pinkBuf;
  const heelBodyLp = ctx.createBiquadFilter();
  heelBodyLp.type = 'lowpass';
  heelBodyLp.frequency.setValueAtTime(280 * toneShift, stepTime);
  const heelBodyGain = ctx.createGain();
  heelBodyGain.gain.setValueAtTime(0.0001, stepTime);
  heelBodyGain.gain.linearRampToValueAtTime(0.42, stepTime + 0.004);
  heelBodyGain.gain.exponentialRampToValueAtTime(0.0001, stepTime + 0.068);
  heelBody.connect(heelBodyLp).connect(heelBodyGain).connect(panner);
  heelBody.start(stepTime, (Math.random() * 0.8));
  heelBody.stop(stepTime + 0.078);

  // 3) Crisp dress-shoe heel clack against stone tile
  const heelTap = ctx.createBufferSource();
  heelTap.buffer = whiteBuf;
  const heelTapBp = ctx.createBiquadFilter();
  heelTapBp.type = 'bandpass';
  heelTapBp.frequency.setValueAtTime(1020 * toneShift, stepTime);
  heelTapBp.Q.setValueAtTime(1.5, stepTime);
  const heelTapShelf = ctx.createBiquadFilter();
  heelTapShelf.type = 'lowpass';
  heelTapShelf.frequency.setValueAtTime(3200, stepTime);
  const heelTapGain = ctx.createGain();
  heelTapGain.gain.setValueAtTime(0.0001, stepTime);
  heelTapGain.gain.linearRampToValueAtTime(0.24, stepTime + 0.002);
  heelTapGain.gain.exponentialRampToValueAtTime(0.0001, stepTime + 0.026);
  heelTap.connect(heelTapBp).connect(heelTapShelf).connect(heelTapGain).connect(panner);
  heelTap.start(stepTime, Math.random() * 0.3);
  heelTap.stop(stepTime + 0.034);

  // --- B. TOE / SOLE ROLL (+56ms) ---
  const toeTime = stepTime + 0.056;

  const toeBody = ctx.createBufferSource();
  toeBody.buffer = pinkBuf;
  const toeBodyLp = ctx.createBiquadFilter();
  toeBodyLp.type = 'lowpass';
  toeBodyLp.frequency.setValueAtTime(360 * toneShift, toeTime);
  const toeBodyGain = ctx.createGain();
  toeBodyGain.gain.setValueAtTime(0.0001, toeTime);
  toeBodyGain.gain.linearRampToValueAtTime(0.22, toeTime + 0.005);
  toeBodyGain.gain.exponentialRampToValueAtTime(0.0001, toeTime + 0.052);
  toeBody.connect(toeBodyLp).connect(toeBodyGain).connect(panner);
  toeBody.start(toeTime, Math.random() * 0.8);
  toeBody.stop(toeTime + 0.062);

  // Subtle sole leather brush
  const toeBrush = ctx.createBufferSource();
  toeBrush.buffer = pinkBuf;
  const toeBrushBp = ctx.createBiquadFilter();
  toeBrushBp.type = 'bandpass';
  toeBrushBp.frequency.setValueAtTime(1420 * toneShift, toeTime);
  toeBrushBp.Q.setValueAtTime(1.15, toeTime);
  const toeBrushGain = ctx.createGain();
  toeBrushGain.gain.setValueAtTime(0.0001, toeTime);
  toeBrushGain.gain.linearRampToValueAtTime(0.11, toeTime + 0.006);
  toeBrushGain.gain.exponentialRampToValueAtTime(0.0001, toeTime + 0.042);
  toeBrush.connect(toeBrushBp).connect(toeBrushGain).connect(panner);
  toeBrush.start(toeTime, Math.random() * 0.8);
  toeBrush.stop(toeTime + 0.05);
}

export function playDoorAndWalkSound({ reducedMotion = false } = {}) {
  try {
    const nowMs = performance.now();
    if (nowMs - lastTriggerMs < 400) return;
    lastTriggerMs = nowMs;

    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const pinkBuf = getPinkNoiseBuffer(ctx);
    const whiteBuf = getWhiteNoiseBuffer(ctx);
    const { dryBus, wetBus } = getSharedBuses(ctx);

    // Slight offset so initial transient plays cleanly after resume()
    const t0 = ctx.currentTime + 0.02;

    // 1. Mechanical door handle & latch release
    scheduleDoorLatch(ctx, dryBus, wetBus, t0, whiteBuf, pinkBuf);

    // 2. Heavy glass & steel double doors swinging open
    scheduleDoorSwing(ctx, dryBus, wetBus, t0, pinkBuf);

    // 3. Synchronized walking footsteps crossing threshold into the office lobby
    const steps = reducedMotion
      ? [
          { offset: 0.18, pan: -0.12, gain: 0.78, wetRatio: 0.28, toneShift: 1.04 },
          { offset: 0.44, pan: 0.12, gain: 0.82, wetRatio: 0.48, toneShift: 0.95 },
        ]
      : [
          // Step 1 (Left): Exterior granite walkway
          { offset: 0.26, pan: -0.15, gain: 0.74, wetRatio: 0.22, toneShift: 1.06 },
          // Step 2 (Right): Stepping onto threshold
          { offset: 0.61, pan: 0.15, gain: 0.88, wetRatio: 0.34, toneShift: 0.98 },
          // Step 3 (Left): Inside main office foyer
          { offset: 0.96, pan: -0.11, gain: 0.96, wetRatio: 0.52, toneShift: 0.92 },
          // Step 4 (Right): Striding into lobby
          { offset: 1.31, pan: 0.11, gain: 0.88, wetRatio: 0.58, toneShift: 0.89 },
          // Step 5 (Left): Settling step upon arrival
          { offset: 1.66, pan: -0.06, gain: 0.62, wetRatio: 0.62, toneShift: 0.86 },
        ];

    steps.forEach((step) => {
      scheduleFootstep(ctx, dryBus, wetBus, t0 + step.offset, whiteBuf, pinkBuf, step);
    });
  } catch {
    // Ignore audio failures on locked-down or headless browsers
  }
}

export function playAmbientFootstep({ pan = 0, distance = 14, toneShift = 1.0 } = {}) {
  try {
    if (!sharedCtx || sharedCtx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - lastAmbientStepMs < 115) return;
    lastAmbientStepMs = nowMs;

    const ctx = sharedCtx;
    const pinkBuf = getPinkNoiseBuffer(ctx);
    const whiteBuf = getWhiteNoiseBuffer(ctx);
    const { dryBus, wetBus } = getSharedBuses(ctx);

    // Distance attenuation across plaza (closest ~7m, farthest ~28m)
    const closeness = Math.max(0, Math.min(1, 1 - (distance - 7) / 22));
    const gain = 0.08 + closeness * closeness * 0.34;
    const wetRatio = 0.28 + (1 - closeness) * 0.28;

    scheduleFootstep(ctx, dryBus, wetBus, ctx.currentTime + 0.005, whiteBuf, pinkBuf, {
      pan: Math.max(-0.75, Math.min(0.75, pan)),
      gain,
      wetRatio,
      toneShift: toneShift * (0.94 + closeness * 0.1),
    });
  } catch {
    // Ignore audio errors
  }
}

export function playSlidingLobbyDoorSound() {
  try {
    if (!sharedCtx || sharedCtx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - lastSlideDoorMs < 1100) return;
    lastSlideDoorMs = nowMs;

    const ctx = sharedCtx;
    const pinkBuf = getPinkNoiseBuffer(ctx);
    const { dryBus, wetBus } = getSharedBuses(ctx);

    const startTime = ctx.currentTime + 0.01;
    const panner = createPanner(ctx, -0.22);
    const doorOut = ctx.createGain();
    doorOut.gain.value = 0.32;
    panner.connect(doorOut);
    doorOut.connect(dryBus);
    doorOut.connect(wetBus);

    // Smooth electric sliding glass door track whisper
    const slideSrc = ctx.createBufferSource();
    slideSrc.buffer = pinkBuf;
    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(240, startTime);
    slideFilter.frequency.exponentialRampToValueAtTime(560, startTime + 0.22);
    slideFilter.frequency.exponentialRampToValueAtTime(210, startTime + 0.52);
    slideFilter.Q.setValueAtTime(1.8, startTime);

    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.0001, startTime);
    slideGain.gain.linearRampToValueAtTime(0.26, startTime + 0.09);
    slideGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.54);

    slideSrc.connect(slideFilter).connect(slideGain).connect(panner);
    slideSrc.start(startTime);
    slideSrc.stop(startTime + 0.58);
  } catch {
    // Ignore audio errors
  }
}
