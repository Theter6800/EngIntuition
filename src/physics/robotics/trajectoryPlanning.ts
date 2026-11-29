export type TrajectoryProfileType = 'trapezoid' | 'minimumJerk' | 'scurve';

export interface TrajectorySample {
  timeS: number;
  posM: number;
  velMs: number;
  accelMs2: number;
  jerkMs3: number;
}

export interface TrajectoryResult {
  profile: TrajectoryProfileType;
  distanceM: number;
  vMaxLimitMs: number;
  aMaxLimitMs2: number;
  totalTimeS: number;
  vPeakActualMs: number;
  aPeakActualMs2: number;
  jPeakActualMs3: number;
  isTriangular: boolean;
  isJerkFinite: boolean;
  samples: TrajectorySample[];
}

/**
 * Generates kinematic robot motion trajectories comparing Trapezoidal (bang-coast-bang),
 * Minimum-Jerk Quintic (C^2 smooth), and Jerk-Limited S-Curve (sinusoidal ramp).
 */
export function solveTrajectoryProfile(
  profile: TrajectoryProfileType,
  distanceM: number,
  vMaxLimitMs: number,
  aMaxLimitMs2: number,
  nSamples = 120,
): TrajectoryResult {
  const d = Math.max(0.5, distanceM);
  const vLim = Math.max(0.4, vMaxLimitMs);
  const aLim = Math.max(0.4, aMaxLimitMs2);

  let totalTimeS = 1;
  let isTriangular = false;
  const samples: TrajectorySample[] = [];

  if (profile === 'trapezoid') {
    const tAccelFull = vLim / aLim;
    const distMinForTrap = aLim * tAccelFull * tAccelFull;

    let tAccel = tAccelFull;
    let tCoast = 0;
    let vPeak = vLim;

    if (d < distMinForTrap) {
      isTriangular = true;
      tAccel = Math.sqrt(d / aLim);
      vPeak = aLim * tAccel;
      tCoast = 0;
    } else {
      tCoast = (d - distMinForTrap) / vLim;
    }
    totalTimeS = 2 * tAccel + tCoast;

    for (let i = 0; i <= nSamples; i++) {
      const t = (i / nSamples) * totalTimeS;
      let pos = 0;
      let vel = 0;
      let accel = 0;

      if (t < tAccel) {
        accel = aLim;
        vel = aLim * t;
        pos = 0.5 * aLim * t * t;
      } else if (t < tAccel + tCoast) {
        const dtC = t - tAccel;
        accel = 0;
        vel = vPeak;
        pos = 0.5 * aLim * tAccel * tAccel + vPeak * dtC;
      } else {
        const dtD = Math.min(tAccel, t - tAccel - tCoast);
        accel = -aLim;
        vel = Math.max(0, vPeak - aLim * dtD);
        pos = 0.5 * aLim * tAccel * tAccel + vPeak * tCoast + vPeak * dtD - 0.5 * aLim * dtD * dtD;
      }

      const nearSwitch =
        Math.abs(t) < 0.02 ||
        Math.abs(t - tAccel) < 0.02 ||
        Math.abs(t - tAccel - tCoast) < 0.02 ||
        Math.abs(t - totalTimeS) < 0.02;

      samples.push({
        timeS: t,
        posM: Math.min(d, Math.max(0, pos)),
        velMs: vel,
        accelMs2: accel,
        jerkMs3: nearSwitch ? aLim * 40 : 0,
      });
    }

    return {
      profile,
      distanceM: d,
      vMaxLimitMs: vLim,
      aMaxLimitMs2: aLim,
      totalTimeS,
      vPeakActualMs: vPeak,
      aPeakActualMs2: aLim,
      jPeakActualMs3: Infinity,
      isTriangular,
      isJerkFinite: false,
      samples,
    };
  }

  if (profile === 'minimumJerk') {
    // s(tau) = 10 tau^3 - 15 tau^4 + 6 tau^5
    const tFromV = (15 * d) / (8 * vLim);
    const tFromA = Math.sqrt((10 * d) / (Math.sqrt(3) * aLim));
    totalTimeS = Math.max(tFromV, tFromA);

    for (let i = 0; i <= nSamples; i++) {
      const t = (i / nSamples) * totalTimeS;
      const tau = t / totalTimeS;
      const pos = d * (10 * Math.pow(tau, 3) - 15 * Math.pow(tau, 4) + 6 * Math.pow(tau, 5));
      const vel = (d / totalTimeS) * (30 * tau * tau * Math.pow(1 - tau, 2));
      const accel = (d / (totalTimeS * totalTimeS)) * (60 * tau * (1 - tau) * (1 - 2 * tau));
      const jerk = (d / Math.pow(totalTimeS, 3)) * (60 * (1 - 6 * tau + 6 * tau * tau));

      samples.push({
        timeS: t,
        posM: pos,
        velMs: vel,
        accelMs2: accel,
        jerkMs3: jerk,
      });
    }

    return {
      profile,
      distanceM: d,
      vMaxLimitMs: vLim,
      aMaxLimitMs2: aLim,
      totalTimeS,
      vPeakActualMs: (15 * d) / (8 * totalTimeS),
      aPeakActualMs2: (10 * d) / (Math.sqrt(3) * totalTimeS * totalTimeS),
      jPeakActualMs3: (60 * d) / Math.pow(totalTimeS, 3),
      isTriangular: false,
      isJerkFinite: true,
      samples,
    };
  }

  // Harmonic S-Curve (7-phase equivalent via smooth half-sine accel/decel ramps + constant velocity coast)
  // Accel segment t_a = pi * v / (2 * aLim) => distance covered during accel+decel = v * t_a
  const tAccelMin = (Math.PI * vLim) / (2 * aLim);
  const distAccel = vLim * tAccelMin;
  let tAccel = tAccelMin;
  let tCoast = 0;
  let vPeak = vLim;

  if (d < distAccel) {
    isTriangular = true;
    tAccel = Math.sqrt((Math.PI * d) / (2 * aLim));
    vPeak = (2 * aLim * tAccel) / Math.PI;
    tCoast = 0;
  } else {
    tCoast = (d - distAccel) / vLim;
  }
  totalTimeS = 2 * tAccel + tCoast;

  // Integrate via exact closed form for harmonic ramp a(t) = aLim * sin(pi * t / tAccel) during [0, tAccel]
  for (let i = 0; i <= nSamples; i++) {
    const t = (i / nSamples) * totalTimeS;
    const w = Math.PI / tAccel;
    let pos = 0;
    let vel = 0;
    let accel = 0;
    let jerk = 0;

    if (t < tAccel) {
      accel = aLim * Math.sin(w * t);
      jerk = aLim * w * Math.cos(w * t);
      vel = (aLim / w) * (1 - Math.cos(w * t));
      pos = (aLim / w) * (t - Math.sin(w * t) / w);
    } else if (t < tAccel + tCoast) {
      const dtC = t - tAccel;
      accel = 0;
      jerk = 0;
      vel = vPeak;
      pos = 0.5 * vPeak * tAccel + vPeak * dtC;
    } else {
      const dtD = Math.min(tAccel, t - tAccel - tCoast);
      accel = -aLim * Math.sin(w * dtD);
      jerk = -aLim * w * Math.cos(w * dtD);
      vel = Math.max(0, vPeak - (aLim / w) * (1 - Math.cos(w * dtD)));
      pos =
        0.5 * vPeak * tAccel +
        vPeak * tCoast +
        vPeak * dtD -
        (aLim / w) * (dtD - Math.sin(w * dtD) / w);
    }

    samples.push({
      timeS: t,
      posM: Math.min(d, Math.max(0, pos)),
      velMs: vel,
      accelMs2: accel,
      jerkMs3: jerk,
    });
  }

  return {
    profile,
    distanceM: d,
    vMaxLimitMs: vLim,
    aMaxLimitMs2: aLim,
    totalTimeS,
    vPeakActualMs: vPeak,
    aPeakActualMs2: aLim,
    jPeakActualMs3: aLim * (Math.PI / tAccel),
    isTriangular,
    isJerkFinite: true,
    samples,
  };
}
