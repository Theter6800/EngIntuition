export type GrashofClass =
  | 'Crank-Rocker'
  | 'Double-Crank (Drag-Link)'
  | 'Double-Rocker'
  | 'Change-Point Linkage'
  | 'Non-Grashof Triple-Rocker';

export interface FourBarResult {
  l1Ground: number;
  l2Input: number;
  l3Coupler: number;
  l4Output: number;
  theta2Deg: number;
  isAssembled: boolean;
  isGrashof: boolean;
  classification: GrashofClass;
  transmissionAngleDeg: number;
  theta4Deg: number;
  pts: {
    o2: { x: number; y: number };
    a: { x: number; y: number };
    b: { x: number; y: number };
    o4: { x: number; y: number };
  };
  muCurve: Array<{ theta2Deg: number; muDeg: number }>;
}

export type PlanetaryFixedMember = 'ring' | 'carrier' | 'sun';

export interface EpicyclicResult {
  zSun: number;
  zPlanet: number;
  zRing: number;
  fixedMember: PlanetaryFixedMember;
  omegaInputRpm: number;
  omegaSunRpm: number;
  omegaCarrierRpm: number;
  omegaRingRpm: number;
  speedRatioOutOverIn: number;
  pressureAngleDeg: number;
  minTeethNoInterference: number;
  ringCompatible: boolean;
}

export interface FlywheelGyroResult {
  meanSpeedRpm: number;
  omegaRadS: number;
  csCoeff: number;
  meanTorqueNm: number;
  rippleAmpNm: number;
  deltaEnergyJ: number;
  requiredInertiaKgM2: number;
  diskSpinRpm: number;
  precessionRadS: number;
  gyroCoupleNm: number;
  tmCurve: Array<{ thetaDeg: number; torqueNm: number; energyExcessJ: number }>;
}

/**
 * Solves planar 4-bar linkage closure, Grashof classification, and transmission angle mu.
 */
export function solveFourBar(
  l1Ground: number,
  l2Input: number,
  l3Coupler: number,
  l4Output: number,
  theta2Deg: number,
): FourBarResult {
  const sorted = [l1Ground, l2Input, l3Coupler, l4Output].sort((a, b) => a - b);
  const s = sorted[0];
  const l = sorted[3];
  const pq = sorted[1] + sorted[2];
  const sl = s + l;
  const isGrashof = sl <= pq + 1e-6;

  let classification: GrashofClass = 'Non-Grashof Triple-Rocker';
  if (Math.abs(sl - pq) < 1e-3) {
    classification = 'Change-Point Linkage';
  } else if (sl < pq) {
    if (Math.abs(l1Ground - s) < 1e-6) classification = 'Double-Crank (Drag-Link)';
    else if (Math.abs(l3Coupler - s) < 1e-6) classification = 'Double-Rocker';
    else classification = 'Crank-Rocker';
  }

  const evalAtAngle = (thDeg: number) => {
    const thRad = (thDeg * Math.PI) / 180;
    const ax = l2Input * Math.cos(thRad);
    const ay = l2Input * Math.sin(thRad);
    const dx = l1Ground - ax;
    const dy = -ay;
    const d = Math.hypot(dx, dy);
    const cosMu =
      (l3Coupler * l3Coupler + l4Output * l4Output - d * d) / (2 * l3Coupler * l4Output);
    const assembled = d <= l3Coupler + l4Output && d >= Math.abs(l3Coupler - l4Output);
    const muDeg = (Math.acos(Math.max(-1, Math.min(1, cosMu))) * 180) / Math.PI;

    // Triangle law for coupler-rocker intersection B
    const alpha = Math.atan2(dy, dx);
    const cosBeta =
      (d * d + l3Coupler * l3Coupler - l4Output * l4Output) / Math.max(1e-6, 2 * d * l3Coupler);
    const beta = Math.acos(Math.max(-1, Math.min(1, cosBeta)));
    const theta3 = alpha + beta;
    const bx = ax + l3Coupler * Math.cos(theta3);
    const by = ay + l3Coupler * Math.sin(theta3);
    const theta4Deg = (Math.atan2(by, bx - l1Ground) * 180) / Math.PI;

    return { assembled, muDeg, ax, ay, bx, by, theta4Deg };
  };

  const cur = evalAtAngle(theta2Deg);
  const muCurve: Array<{ theta2Deg: number; muDeg: number }> = [];
  for (let a = 0; a <= 360; a += 10) {
    const r = evalAtAngle(a);
    if (r.assembled) muCurve.push({ theta2Deg: a, muDeg: r.muDeg });
  }

  return {
    l1Ground,
    l2Input,
    l3Coupler,
    l4Output,
    theta2Deg,
    isAssembled: cur.assembled,
    isGrashof,
    classification,
    transmissionAngleDeg: cur.muDeg,
    theta4Deg: cur.theta4Deg,
    pts: {
      o2: { x: 0, y: 0 },
      a: { x: cur.ax, y: cur.ay },
      b: { x: cur.bx, y: cur.by },
      o4: { x: l1Ground, y: 0 },
    },
    muCurve,
  };
}

/**
 * Solves Epicyclic Planetary Gear Train via Willis equation + involute minimum teeth T_min.
 */
export function solveEpicyclicGearTrain(
  zSun: number,
  zPlanet: number,
  fixedMember: PlanetaryFixedMember,
  omegaInputRpm: number,
  pressureAngleDeg = 20,
): EpicyclicResult {
  const zs = Math.max(12, Math.round(zSun));
  const zp = Math.max(10, Math.round(zPlanet));
  const zr = zs + 2 * zp; // Exact pitch diameter compatibility

  let omegaSun = 0;
  let omegaCarrier = 0;
  let omegaRing = 0;

  // Willis relation: (omega_r - omega_c) / (omega_s - omega_c) = -zs / zr
  if (fixedMember === 'ring') {
    omegaRing = 0;
    omegaSun = omegaInputRpm;
    omegaCarrier = omegaSun * (zs / (zs + zr));
  } else if (fixedMember === 'carrier') {
    omegaCarrier = 0;
    omegaSun = omegaInputRpm;
    omegaRing = -omegaSun * (zs / zr);
  } else {
    omegaSun = 0;
    omegaRing = omegaInputRpm;
    omegaCarrier = omegaRing * (zr / (zs + zr));
  }

  const outSpeed =
    fixedMember === 'ring' ? omegaCarrier : fixedMember === 'carrier' ? omegaRing : omegaCarrier;
  const speedRatioOutOverIn = outSpeed / Math.max(1e-6, Math.abs(omegaInputRpm));

  // Minimum pinion teeth to avoid involute interference with planet/gear (G = zp / zs >= 1 or 1/G)
  const phiRad = (pressureAngleDeg * Math.PI) / 180;
  const gRatio = Math.max(zs, zp) / Math.min(zs, zp);
  const sinPhi = Math.sin(phiRad);
  const minTeethNoInterference = Math.ceil(
    2 / (Math.sqrt(1 + gRatio * (gRatio + 2) * sinPhi * sinPhi) - 1),
  );

  return {
    zSun: zs,
    zPlanet: zp,
    zRing: zr,
    fixedMember,
    omegaInputRpm,
    omegaSunRpm: omegaSun,
    omegaCarrierRpm: omegaCarrier,
    omegaRingRpm: omegaRing,
    speedRatioOutOverIn,
    pressureAngleDeg,
    minTeethNoInterference,
    ringCompatible: zr === zs + 2 * zp,
  };
}

/**
 * Solves Flywheel Turning-Moment energy fluctuation (Delta E = E_max - E_min, I = DeltaE / (omega^2 Cs))
 * plus Rotor Gyroscopic Couple C = I * omega * omega_p.
 */
export function solveFlywheelAndGyro(
  meanSpeedRpm: number,
  csCoeff: number,
  meanTorqueNm: number,
  rippleAmpNm: number,
  diskSpinRpm: number,
  precessionRadS: number,
): FlywheelGyroResult {
  const omega = (2 * Math.PI * Math.max(50, meanSpeedRpm)) / 60;
  const cs = Math.max(0.005, csCoeff);

  // Turning moment T(theta) = T_mean + A*sin(theta) + 0.55*A*sin(2*theta)
  const nPts = 72;
  const dTheta = (2 * Math.PI) / nPts;
  const tmCurve: Array<{ thetaDeg: number; torqueNm: number; energyExcessJ: number }> = [];
  let eRunning = 0;
  let eMin = 0;
  let eMax = 0;

  for (let i = 0; i <= nPts; i++) {
    const theta = (i / nPts) * 2 * Math.PI;
    const ripple = rippleAmpNm * (Math.sin(theta) + 0.55 * Math.sin(2 * theta));
    if (i > 0) {
      const thPrev = ((i - 1) / nPts) * 2 * Math.PI;
      const rPrev = rippleAmpNm * (Math.sin(thPrev) + 0.55 * Math.sin(2 * thPrev));
      eRunning += 0.5 * (ripple + rPrev) * dTheta;
      if (eRunning < eMin) eMin = eRunning;
      if (eRunning > eMax) eMax = eRunning;
    }
    tmCurve.push({
      thetaDeg: (theta * 180) / Math.PI,
      torqueNm: meanTorqueNm + ripple,
      energyExcessJ: eRunning,
    });
  }

  const deltaEnergyJ = eMax - eMin;
  const requiredInertiaKgM2 = deltaEnergyJ / (omega * omega * cs);

  const rotorInertia = 1.8; // baseline ship/aircraft rotor I = 1.8 kg*m^2
  const omegaSpin = (2 * Math.PI * diskSpinRpm) / 60;
  const gyroCoupleNm = rotorInertia * omegaSpin * precessionRadS;

  return {
    meanSpeedRpm,
    omegaRadS: omega,
    csCoeff: cs,
    meanTorqueNm,
    rippleAmpNm,
    deltaEnergyJ,
    requiredInertiaKgM2,
    diskSpinRpm,
    precessionRadS,
    gyroCoupleNm,
    tmCurve,
  };
}
