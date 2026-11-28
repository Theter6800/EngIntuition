/**
 * Pure TypeScript Euler–Bernoulli beam bending, shear force V(x), bending moment M(x),
 * and analytical elastic deflection v(x) solver.
 * Zero React or DOM dependencies.
 */

export type BeamSupportType = 'simply_supported' | 'cantilever';

export interface BeamInput {
  supportType: BeamSupportType;
  lengthM: number;
  pointLoadKn: number; // downward positive [kN]
  pointLoadFrac: number; // a / L in [0.05, 0.98]
  udlKnPerM: number; // downward positive [kN/m]
  eiMnM2: number; // Flexural rigidity E*I [MN * m^2]
  sectionHeightMm: number; // full depth h for bending stress M*c/I [mm]
  inertiaCm4: number; // Second moment of area I [cm^4]
}

export interface BeamSample {
  xM: number;
  shearKn: number;
  momentKnm: number;
  deflectionMm: number; // downward positive [mm]
}

export interface BeamResult {
  reactionLeftKn: number;
  reactionRightKn: number;
  wallMomentKnm: number;
  maxAbsShearKn: number;
  maxAbsMomentKnm: number;
  maxMomentLocationM: number;
  maxDeflectionMm: number;
  maxBendingStressMpa: number;
  samples: BeamSample[];
}

export function solveBeamBending(input: BeamInput, numPoints = 120): BeamResult {
  const L = Math.max(0.5, input.lengthM);
  const P = input.pointLoadKn;
  const a = Math.min(0.98, Math.max(0.05, input.pointLoadFrac)) * L;
  const b = L - a;
  const w = input.udlKnPerM;
  const EI_kNm2 = Math.max(0.05, input.eiMnM2) * 1000; // 1 MN*m^2 = 1000 kN*m^2

  let reactionLeftKn = 0;
  let reactionRightKn = 0;
  let wallMomentKnm = 0;

  if (input.supportType === 'simply_supported') {
    reactionRightKn = (P * a) / L + (w * L) / 2;
    reactionLeftKn = P + w * L - reactionRightKn;
  } else {
    reactionLeftKn = P + w * L;
    reactionRightKn = 0;
    wallMomentKnm = -(P * a + 0.5 * w * L * L);
  }

  const samples: BeamSample[] = [];
  let maxAbsShearKn = 0;
  let maxAbsMomentKnm = 0;
  let maxMomentLocationM = 0;
  let maxDeflectionMm = 0;

  for (let i = 0; i <= numPoints; i += 1) {
    const x = (i / numPoints) * L;
    const pastLoad = x >= a - 1e-9;

    const shearKn = reactionLeftKn - w * x - (pastLoad ? P : 0);
    const momentKnm =
      wallMomentKnm + reactionLeftKn * x - 0.5 * w * x * x - (pastLoad ? P * (x - a) : 0);

    let vMeters = 0;
    if (input.supportType === 'simply_supported') {
      const vUdl = ((w * x) / (24 * EI_kNm2)) * (L * L * L - 2 * L * x * x + x * x * x);
      const vPoint =
        x <= a
          ? ((P * b * x) / (6 * L * EI_kNm2)) * (L * L - b * b - x * x)
          : ((P * a * (L - x)) / (6 * L * EI_kNm2)) * (2 * L * x - x * x - a * a);
      vMeters = vUdl + vPoint;
    } else {
      const vUdl = ((w * x * x) / (24 * EI_kNm2)) * (6 * L * L - 4 * L * x + x * x);
      const vPoint =
        x <= a
          ? ((P * x * x) / (6 * EI_kNm2)) * (3 * a - x)
          : ((P * a * a) / (6 * EI_kNm2)) * (3 * x - a);
      vMeters = vUdl + vPoint;
    }

    const deflectionMm = vMeters * 1000;
    if (Math.abs(shearKn) > maxAbsShearKn) maxAbsShearKn = Math.abs(shearKn);
    if (Math.abs(momentKnm) > maxAbsMomentKnm) {
      maxAbsMomentKnm = Math.abs(momentKnm);
      maxMomentLocationM = x;
    }
    if (Math.abs(deflectionMm) > Math.abs(maxDeflectionMm)) {
      maxDeflectionMm = deflectionMm;
    }

    samples.push({ xM: x, shearKn, momentKnm, deflectionMm });
  }

  // sigma_max = M_max * c / I: M [kN*m = 1e3 N*m], c [m], I [cm^4 = 1e-8 m^4] => Pa -> MPa
  const cMeters = (Math.max(20, input.sectionHeightMm) * 0.5) / 1000;
  const iM4 = Math.max(10, input.inertiaCm4) * 1e-8;
  const maxBendingStressMpa = (maxAbsMomentKnm * 1000 * cMeters) / iM4 / 1e6;

  return {
    reactionLeftKn,
    reactionRightKn,
    wallMomentKnm,
    maxAbsShearKn,
    maxAbsMomentKnm,
    maxMomentLocationM,
    maxDeflectionMm,
    maxBendingStressMpa,
    samples,
  };
}
