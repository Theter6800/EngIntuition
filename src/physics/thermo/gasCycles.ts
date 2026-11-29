import { GAMMA_AIR, P_STD, R_AIR_SPECIFIC } from '../core/constants';

export type GasCycleType = 'carnot' | 'otto' | 'brayton';

export interface ThermoStatePoint {
  state: string;
  pKpa: number;
  vM3Kg: number;
  tK: number;
  sKjKgK: number;
}

export interface CyclePathPoint {
  pKpa: number;
  vM3Kg: number;
  tK: number;
  sKjKgK: number;
}

export interface GasCycleResult {
  cycle: GasCycleType;
  ratio: number; // r_v for Otto/Carnot, r_p for Brayton
  tMaxK: number;
  tMinK: number;
  gamma: number;
  etaCycle: number;
  etaCarnot: number;
  qInKjKg: number;
  qOutKjKg: number;
  wNetKjKg: number;
  backWorkRatio: number;
  meanEffectivePressureKpa: number;
  states: [ThermoStatePoint, ThermoStatePoint, ThermoStatePoint, ThermoStatePoint];
  loopPoints: CyclePathPoint[];
}

function specificEntropyRel(
  tK: number,
  pKpa: number,
  tRefK: number,
  pRefKpa: number,
  cpKjKgK: number,
  rKjKgK: number,
): number {
  return cpKjKgK * Math.log(tK / tRefK) - rKjKgK * Math.log(pKpa / pRefKpa);
}

/**
 * Solves air-standard ideal gas power cycles (Carnot, Otto, Brayton)
 * and builds continuous P-v and T-s state paths.
 */
export function solveGasCycle(
  cycle: GasCycleType,
  ratio: number,
  tMaxK: number,
  tMinK = 300,
  gamma = GAMMA_AIR,
  etaTurbomachinery = 1.0,
): GasCycleResult {
  const rKjKgK = R_AIR_SPECIFIC / 1000;
  const g = Math.max(1.2, Math.min(1.67, gamma));
  const cv = rKjKgK / (g - 1);
  const cp = (g * rKjKgK) / (g - 1);
  const t1 = Math.max(250, Math.min(400, tMinK));
  const p1 = P_STD / 1000; // kPa
  const v1 = (rKjKgK * t1) / p1;
  const t3Target = Math.max(t1 + 350, tMaxK);
  const etaMach = Math.max(0.7, Math.min(1.0, etaTurbomachinery));

  const states: ThermoStatePoint[] = [];
  const loopPoints: CyclePathPoint[] = [];
  const pushPoint = (t: number, p: number, v: number) => {
    loopPoints.push({
      tK: t,
      pKpa: p,
      vM3Kg: v,
      sKjKgK: specificEntropyRel(t, p, t1, p1, cp, rKjKgK),
    });
  };

  let qIn = 0;
  let qOut = 0;
  let wNet = 0;
  let bwr = 0;
  let mep = 0;
  const nSeg = 18;

  if (cycle === 'otto') {
    const rv = Math.max(4, Math.min(16, ratio));
    const v2 = v1 / rv;
    const t2 = t1 * Math.pow(rv, g - 1);
    const p2 = p1 * Math.pow(rv, g);
    const t3 = Math.max(t2 + 150, t3Target);
    const p3 = p2 * (t3 / t2);
    const v3 = v2;
    const t4 = t3 * Math.pow(rv, 1 - g);
    const p4 = p3 * Math.pow(rv, -g);
    const v4 = v1;

    states.push(
      { state: '1 (BDC)', pKpa: p1, vM3Kg: v1, tK: t1, sKjKgK: 0 },
      {
        state: '2 (TDC)',
        pKpa: p2,
        vM3Kg: v2,
        tK: t2,
        sKjKgK: specificEntropyRel(t2, p2, t1, p1, cp, rKjKgK),
      },
      {
        state: '3 (Peak)',
        pKpa: p3,
        vM3Kg: v3,
        tK: t3,
        sKjKgK: specificEntropyRel(t3, p3, t1, p1, cp, rKjKgK),
      },
      {
        state: '4 (Expand)',
        pKpa: p4,
        vM3Kg: v4,
        tK: t4,
        sKjKgK: specificEntropyRel(t4, p4, t1, p1, cp, rKjKgK),
      },
    );

    // 1 -> 2 isentropic compression
    for (let i = 0; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v1 + f * (v2 - v1);
      const p = p1 * Math.pow(v1 / v, g);
      const t = (p * v) / rKjKgK;
      pushPoint(t, p, v);
    }
    // 2 -> 3 isochoric heat add
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const t = t2 + f * (t3 - t2);
      const p = (rKjKgK * t) / v2;
      pushPoint(t, p, v2);
    }
    // 3 -> 4 isentropic expansion
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v3 + f * (v4 - v3);
      const p = p3 * Math.pow(v3 / v, g);
      const t = (p * v) / rKjKgK;
      pushPoint(t, p, v);
    }
    // 4 -> 1 isochoric heat rejection
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const t = t4 + f * (t1 - t4);
      const p = (rKjKgK * t) / v1;
      pushPoint(t, p, v1);
    }

    qIn = cv * (t3 - t2);
    qOut = cv * (t4 - t1);
    wNet = qIn - qOut;
    const wComp = cv * (t2 - t1);
    const wExp = cv * (t3 - t4);
    bwr = wComp / Math.max(1e-6, wExp);
    mep = wNet / Math.max(1e-6, v1 - v2);
  } else if (cycle === 'brayton') {
    const rp = Math.max(3, Math.min(35, ratio));
    const p2 = p1 * rp;
    const t2s = t1 * Math.pow(rp, (g - 1) / g);
    const t2 = t1 + (t2s - t1) / etaMach;
    const v2 = (rKjKgK * t2) / p2;
    const t3 = Math.max(t2 + 200, t3Target);
    const p3 = p2;
    const v3 = (rKjKgK * t3) / p3;
    const p4 = p1;
    const t4s = t3 * Math.pow(rp, -(g - 1) / g);
    const t4 = t3 - etaMach * (t3 - t4s);
    const v4 = (rKjKgK * t4) / p4;

    states.push(
      { state: '1 (Comp In)', pKpa: p1, vM3Kg: v1, tK: t1, sKjKgK: 0 },
      {
        state: '2 (Comp Out)',
        pKpa: p2,
        vM3Kg: v2,
        tK: t2,
        sKjKgK: specificEntropyRel(t2, p2, t1, p1, cp, rKjKgK),
      },
      {
        state: '3 (Turb In)',
        pKpa: p3,
        vM3Kg: v3,
        tK: t3,
        sKjKgK: specificEntropyRel(t3, p3, t1, p1, cp, rKjKgK),
      },
      {
        state: '4 (Exhaust)',
        pKpa: p4,
        vM3Kg: v4,
        tK: t4,
        sKjKgK: specificEntropyRel(t4, p4, t1, p1, cp, rKjKgK),
      },
    );

    // 1 -> 2 compression
    for (let i = 0; i <= nSeg; i++) {
      const f = i / nSeg;
      const p = p1 * Math.pow(rp, f);
      const t = t1 + (t1 * Math.pow(p / p1, (g - 1) / g) - t1) / etaMach;
      pushPoint(t, p, (rKjKgK * t) / p);
    }
    // 2 -> 3 isobaric combustion
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const t = t2 + f * (t3 - t2);
      pushPoint(t, p2, (rKjKgK * t) / p2);
    }
    // 3 -> 4 expansion
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const p = p3 * Math.pow(p4 / p3, f);
      const t = t3 - etaMach * (t3 - t3 * Math.pow(p / p3, (g - 1) / g));
      pushPoint(t, p, (rKjKgK * t) / p);
    }
    // 4 -> 1 isobaric cooling
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const t = t4 + f * (t1 - t4);
      pushPoint(t, p1, (rKjKgK * t) / p1);
    }

    qIn = cp * (t3 - t2);
    qOut = cp * (t4 - t1);
    wNet = qIn - qOut;
    bwr = (cp * (t2 - t1)) / Math.max(1e-6, cp * (t3 - t4));
    mep = wNet / Math.max(1e-6, v4 - v2);
  } else {
    // Carnot cycle: 1->2 isothermal compression at T_L, 2->3 isentropic to T_H, 3->4 isothermal exp, 4->1 isentropic
    const rIso = Math.max(1.5, Math.min(5.0, ratio * 0.25 + 1.0));
    const t2 = t1;
    const v2 = v1 / rIso;
    const p2 = (rKjKgK * t2) / v2;

    const t3 = t3Target;
    const tRatio = t3 / t2;
    const v3 = v2 / Math.pow(tRatio, 1 / (g - 1));
    const p3 = (rKjKgK * t3) / v3;

    const t4 = t3;
    const v4 = v3 * rIso;
    const p4 = (rKjKgK * t4) / v4;

    states.push(
      { state: '1 (Iso Out End)', pKpa: p1, vM3Kg: v1, tK: t1, sKjKgK: 0 },
      {
        state: '2 (Iso Comp End)',
        pKpa: p2,
        vM3Kg: v2,
        tK: t2,
        sKjKgK: specificEntropyRel(t2, p2, t1, p1, cp, rKjKgK),
      },
      {
        state: '3 (Isentropic Peak)',
        pKpa: p3,
        vM3Kg: v3,
        tK: t3,
        sKjKgK: specificEntropyRel(t3, p3, t1, p1, cp, rKjKgK),
      },
      {
        state: '4 (Iso Exp End)',
        pKpa: p4,
        vM3Kg: v4,
        tK: t4,
        sKjKgK: specificEntropyRel(t4, p4, t1, p1, cp, rKjKgK),
      },
    );

    // 1 -> 2 isothermal at t1
    for (let i = 0; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v1 * Math.pow(v2 / v1, f);
      pushPoint(t1, (rKjKgK * t1) / v, v);
    }
    // 2 -> 3 isentropic
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v2 * Math.pow(v3 / v2, f);
      const p = p2 * Math.pow(v2 / v, g);
      pushPoint((p * v) / rKjKgK, p, v);
    }
    // 3 -> 4 isothermal at t3
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v3 * Math.pow(v4 / v3, f);
      pushPoint(t3, (rKjKgK * t3) / v, v);
    }
    // 4 -> 1 isentropic
    for (let i = 1; i <= nSeg; i++) {
      const f = i / nSeg;
      const v = v4 * Math.pow(v1 / v4, f);
      const p = p4 * Math.pow(v4 / v, g);
      pushPoint((p * v) / rKjKgK, p, v);
    }

    const deltaS = rKjKgK * Math.log(rIso);
    qIn = t3 * deltaS;
    qOut = t1 * deltaS;
    wNet = qIn - qOut;
    bwr = (t1 * deltaS + cv * (t3 - t1)) / Math.max(1e-6, t3 * deltaS + cv * (t3 - t1));
    mep = wNet / Math.max(1e-6, v1 - v3);
  }

  const maxTempObserved = Math.max(...states.map((s) => s.tK));
  const etaCarnot = 1 - t1 / maxTempObserved;
  const etaCycle = wNet / Math.max(1e-6, qIn);

  return {
    cycle,
    ratio,
    tMaxK: maxTempObserved,
    tMinK: t1,
    gamma: g,
    etaCycle,
    etaCarnot,
    qInKjKg: qIn,
    qOutKjKg: qOut,
    wNetKjKg: wNet,
    backWorkRatio: bwr,
    meanEffectivePressureKpa: mep,
    states: states as [ThermoStatePoint, ThermoStatePoint, ThermoStatePoint, ThermoStatePoint],
    loopPoints,
  };
}
