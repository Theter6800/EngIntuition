import { GAMMA_AIR, R_AIR_SPECIFIC } from '../core/constants';

export type CompressorType =
  | 'reciprocating-single'
  | 'reciprocating-two-stage'
  | 'roots-blower'
  | 'vane-blower'
  | 'centrifugal-dynamic';

export interface PvPoint {
  vRatio: number; // V / Vs (includes clearance offset c for reciprocating)
  pKpa: number;
}

export interface CompressorTypeRow {
  type: CompressorType;
  label: string;
  category: 'Positive Displacement' | 'Dynamic (Rotodynamic)';
  workProcess: string;
  specificWorkKjKg: number;
  efficiencyName: string;
  efficiencyPct: number;
  deliveryTempK: number;
  volumetricNote: string;
}

export interface ClearanceSweepPoint {
  clearancePct: number;
  etaVPct: number;
  specificWorkKjKg: number;
  indicatedWorkCycleJ: number;
}

export interface RpWorkPoint {
  rp: number;
  isothermalKjKg: number;
  twoStageKjKg: number;
  singlePolyKjKg: number;
  vaneKjKg: number;
  rootsKjKg: number;
}

export interface CompressorResult {
  compressorType: CompressorType;
  p1Kpa: number;
  p2Kpa: number;
  pressureRatio: number;
  t1K: number;
  polytropicN: number;
  clearanceFrac: number;
  sweptVolL: number;
  intercoolerRatioFrac: number; // 0.5 = optimal geometric mean Pi = sqrt(P1*P2)
  specificWorkKjKg: number;
  isothermalWorkKjKg: number;
  isentropicWorkKjKg: number;
  singleStagePolyWorkKjKg: number;
  volumetricEfficiencyPct: number | null; // null for continuous-flow dynamic / clearance-free idealization notes
  clearanceSensitivityNote: string;
  indicatedWorkCycleJ: number;
  deliveredMassPerCycleG: number;
  deliveryTempK: number;
  intermediatePressureKpa: number | null;
  efficiencyName: string;
  efficiencyPct: number;
  pvLoop: PvPoint[];
  zeroClearancePvLoop: PvPoint[];
  clearanceSweep: ClearanceSweepPoint[];
  rpWorkComparison: RpWorkPoint[];
  allTypesTable: CompressorTypeRow[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function polytropicSpecificWorkKjKg(t1K: number, rp: number, n: number): number {
  const rAirKjKgK = R_AIR_SPECIFIC / 1000; // 0.287 kJ/(kg·K)
  if (Math.abs(n - 1) < 1e-4) {
    return rAirKjKgK * t1K * Math.log(rp);
  }
  return (n / (n - 1)) * rAirKjKgK * t1K * (Math.pow(rp, (n - 1) / n) - 1);
}

function rootsSpecificWorkKjKg(t1K: number, rp: number): number {
  const rAirKjKgK = R_AIR_SPECIFIC / 1000;
  return rAirKjKgK * t1K * (rp - 1);
}

function vaneSpecificWorkKjKg(t1K: number, rp: number, gamma: number): number {
  // Vane compressor performs partial reversible internal compression (up to ~50% pressure rise or min(rp, 1 + 0.5*(rp-1)))
  // followed by constant-volume external compression to delivery pressure P2.
  const rInt = Math.min(rp, 1 + 0.45 * (rp - 1));
  const wInt = polytropicSpecificWorkKjKg(t1K, rInt, gamma);
  const tInt = t1K * Math.pow(rInt, (gamma - 1) / gamma);
  const rAirKjKgK = R_AIR_SPECIFIC / 1000;
  const wBackflow = rAirKjKgK * tInt * (rp / rInt - 1);
  return wInt + wBackflow;
}

function buildReciprocatingPvLoop(p1Kpa: number, p2Kpa: number, n: number, c: number): PvPoint[] {
  const rp = p2Kpa / p1Kpa;
  const v3 = c;
  const v1 = 1 + c;
  const v2 = v1 * Math.pow(1 / rp, 1 / n);
  const v4 = v3 * Math.pow(rp, 1 / n);

  const pts: PvPoint[] = [];
  // 1 -> 2 Compression
  const seg = 22;
  for (let i = 0; i <= seg; i++) {
    const f = i / seg;
    const v = v1 + (v2 - v1) * f;
    const p = p1Kpa * Math.pow(v1 / v, n);
    pts.push({ vRatio: v, pKpa: p });
  }
  // 2 -> 3 Constant pressure delivery
  pts.push({ vRatio: v3, pKpa: p2Kpa });
  // 3 -> 4 Clearance re-expansion (only when c > 0)
  if (c > 1e-5) {
    for (let i = 1; i <= seg; i++) {
      const f = i / seg;
      const v = v3 + (v4 - v3) * f;
      const p = p2Kpa * Math.pow(v3 / v, n);
      pts.push({ vRatio: v, pKpa: p });
    }
  } else {
    pts.push({ vRatio: 0, pKpa: p1Kpa });
  }
  // 4 -> 1 Constant pressure suction
  pts.push({ vRatio: v1, pKpa: p1Kpa });
  return pts;
}

function buildTwoStagePvLoop(
  p1Kpa: number,
  piKpa: number,
  p2Kpa: number,
  n: number,
  c: number,
): PvPoint[] {
  // Show outer single-stage bounding envelope or composite 2-stage stepped loop with intercooling drop
  const rp1 = piKpa / p1Kpa;
  const rp2 = p2Kpa / piKpa;
  const v1 = 1 + c;
  const v2 = v1 * Math.pow(1 / rp1, 1 / n); // enters intercooler at Pi
  // Intercooling cools T -> T1, shrinking volume at constant Pi from v2 to v2_cooled = v1 / rp1
  const v2Cooled = v1 / rp1;
  const v3Hp = v2Cooled * Math.pow(1 / rp2, 1 / n);
  const vTdc = c;
  const vReexp = c * Math.pow(rp1, 1 / n);

  const pts: PvPoint[] = [];
  const seg = 16;
  for (let i = 0; i <= seg; i++) {
    const f = i / seg;
    const v = v1 + (v2 - v1) * f;
    pts.push({ vRatio: v, pKpa: p1Kpa * Math.pow(v1 / v, n) });
  }
  // Intercooling horizontal shrinkage at Pi
  pts.push({ vRatio: v2Cooled, pKpa: piKpa });
  // HP compression from v2Cooled to v3Hp
  for (let i = 1; i <= seg; i++) {
    const f = i / seg;
    const v = v2Cooled + (v3Hp - v2Cooled) * f;
    pts.push({ vRatio: v, pKpa: piKpa * Math.pow(v2Cooled / v, n) });
  }
  pts.push({ vRatio: vTdc, pKpa: p2Kpa });
  if (c > 1e-5) {
    for (let i = 1; i <= seg; i++) {
      const f = i / seg;
      const v = vTdc + (vReexp - vTdc) * f;
      pts.push({ vRatio: v, pKpa: p2Kpa * Math.pow(vTdc / v, n) });
    }
  } else {
    pts.push({ vRatio: 0, pKpa: p1Kpa });
  }
  pts.push({ vRatio: v1, pKpa: p1Kpa });
  return pts;
}

function buildRootsPvLoop(p1Kpa: number, p2Kpa: number): PvPoint[] {
  return [
    { vRatio: 1, pKpa: p1Kpa },
    { vRatio: 1, pKpa: p2Kpa },
    { vRatio: 0, pKpa: p2Kpa },
    { vRatio: 0, pKpa: p1Kpa },
    { vRatio: 1, pKpa: p1Kpa },
  ];
}

function buildVanePvLoop(p1Kpa: number, p2Kpa: number, gamma: number): PvPoint[] {
  const rp = p2Kpa / p1Kpa;
  const rInt = Math.min(rp, 1 + 0.45 * (rp - 1));
  const vInt = Math.pow(1 / rInt, 1 / gamma);
  const pts: PvPoint[] = [];
  for (let i = 0; i <= 14; i++) {
    const v = 1 + (vInt - 1) * (i / 14);
    pts.push({ vRatio: v, pKpa: p1Kpa * Math.pow(1 / v, gamma) });
  }
  pts.push({ vRatio: vInt, pKpa: p2Kpa });
  pts.push({ vRatio: 0, pKpa: p2Kpa });
  pts.push({ vRatio: 0, pKpa: p1Kpa });
  pts.push({ vRatio: 1, pKpa: p1Kpa });
  return pts;
}

/**
 * Computes ATD Compressor thermodynamics across Single-Stage Reciprocating (with clearance),
 * Two-Stage Intercooled Reciprocating, Roots Blower, Sliding Vane, and Centrifugal Compressors.
 */
export function solveCompressor(
  compressorType: CompressorType,
  p1Kpa = 100,
  pressureRatio = 6,
  t1K = 300,
  polytropicN = 1.3,
  clearancePct = 5,
  sweptVolL = 2.0,
  isentropicEffDynamic = 0.82,
): CompressorResult {
  const p1 = clamp(p1Kpa, 50, 200);
  const rp = clamp(pressureRatio, 1.4, 14);
  const p2 = p1 * rp;
  const t1 = clamp(t1K, 250, 360);
  const n = clamp(polytropicN, 1.0, 1.45);
  const c = clamp(clearancePct / 100, 0, 0.16);
  const vsL = clamp(sweptVolL, 0.5, 10);
  const etaDyn = clamp(isentropicEffDynamic, 0.65, 0.94);

  const wIso = polytropicSpecificWorkKjKg(t1, rp, 1.0);
  const wIsen = polytropicSpecificWorkKjKg(t1, rp, GAMMA_AIR);
  const wSinglePoly = polytropicSpecificWorkKjKg(t1, rp, n);
  const piKpa = Math.sqrt(p1 * p2);
  const wTwoStage =
    polytropicSpecificWorkKjKg(t1, piKpa / p1, n) + polytropicSpecificWorkKjKg(t1, p2 / piKpa, n);
  const wRoots = rootsSpecificWorkKjKg(t1, rp);
  const wVane = vaneSpecificWorkKjKg(t1, rp, GAMMA_AIR);
  const wDynamic = wIsen / etaDyn;

  const etaVSingleRaw = 1 + c - c * Math.pow(rp, 1 / n);
  const etaVSingle = clamp(etaVSingleRaw, 0, 1);
  const etaVStage1 = clamp(1 + c - c * Math.pow(piKpa / p1, 1 / n), 0, 1);

  const rho1KgM3 = (p1 * 1000) / (R_AIR_SPECIFIC * t1);
  const vsM3 = vsL * 1e-3;
  const cpKjKgK = (GAMMA_AIR / (GAMMA_AIR - 1)) * (R_AIR_SPECIFIC / 1000);

  let specificWorkKjKg = wSinglePoly;
  let volumetricEfficiencyPct: number | null = etaVSingle * 100;
  let deliveryTempK = t1 * Math.pow(rp, (n - 1) / n);
  let intermediatePressureKpa: number | null = null;
  let efficiencyName = 'Isothermal Efficiency';
  let efficiencyPct = (wIso / wSinglePoly) * 100;
  let pvLoop = buildReciprocatingPvLoop(p1, p2, n, c);
  let clearanceSensitivityNote =
    'Increasing clearance c reduces η_v linearly, while ideal specific work (kJ/kg) remains unchanged!';

  if (compressorType === 'reciprocating-two-stage') {
    specificWorkKjKg = wTwoStage;
    volumetricEfficiencyPct = etaVStage1 * 100;
    deliveryTempK = t1 * Math.pow(p2 / piKpa, (n - 1) / n);
    intermediatePressureKpa = piKpa;
    efficiencyName = 'Isothermal Efficiency';
    efficiencyPct = (wIso / wTwoStage) * 100;
    pvLoop = buildTwoStagePvLoop(p1, piKpa, p2, n, c);
    clearanceSensitivityNote =
      'Optimal intercooling Pi = √(P₁P₂) cuts pressure ratio per cylinder to √r_p, boosting η_v AND cutting work.';
  } else if (compressorType === 'roots-blower') {
    specificWorkKjKg = wRoots;
    volumetricEfficiencyPct = null;
    deliveryTempK = t1 + wRoots / cpKjKgK;
    efficiencyName = 'Roots Efficiency';
    efficiencyPct = (wIsen / wRoots) * 100;
    pvLoop = buildRootsPvLoop(p1, p2);
    clearanceSensitivityNote =
      'No internal compression: trapped P₁ pocket suffers sudden irreversible backflow from P₂ receiver (rectangular P–V loop).';
  } else if (compressorType === 'vane-blower') {
    specificWorkKjKg = wVane;
    volumetricEfficiencyPct = null;
    deliveryTempK = t1 + wVane / cpKjKgK;
    efficiencyName = 'Isentropic Efficiency';
    efficiencyPct = (wIsen / wVane) * 100;
    pvLoop = buildVanePvLoop(p1, p2, GAMMA_AIR);
    clearanceSensitivityNote =
      'Partial internal compression before discharge reduces backflow shock compared to a Roots blower.';
  } else if (compressorType === 'centrifugal-dynamic') {
    specificWorkKjKg = wDynamic;
    volumetricEfficiencyPct = null;
    deliveryTempK = t1 + wDynamic / cpKjKgK;
    efficiencyName = 'Isentropic Eff. (η_c)';
    efficiencyPct = etaDyn * 100;
    pvLoop = buildReciprocatingPvLoop(p1, p2, GAMMA_AIR, 0);
    clearanceSensitivityNote =
      'Continuous steady-flow impeller + diffuser compression (high flow rate, low pressure ratio per stage, no clearance re-expansion).';
  }

  const etaVolFrac = (volumetricEfficiencyPct ?? 100) / 100;
  const deliveredMassKgCycle = rho1KgM3 * vsM3 * etaVolFrac;
  const indicatedWorkCycleJ = deliveredMassKgCycle * specificWorkKjKg * 1000;

  const zeroClearancePvLoop =
    compressorType === 'reciprocating-two-stage'
      ? buildTwoStagePvLoop(p1, piKpa, p2, n, 0)
      : buildReciprocatingPvLoop(p1, p2, n, 0);

  // Clearance sweep (0% to 15%) proving eta_v drops while w_spec stays strictly horizontal!
  const clearanceSweep: ClearanceSweepPoint[] = [];
  for (let cPct = 0; cPct <= 15; cPct += 1) {
    const cFrac = cPct / 100;
    const rpEff = compressorType === 'reciprocating-two-stage' ? piKpa / p1 : rp;
    const ev = clamp(1 + cFrac - cFrac * Math.pow(rpEff, 1 / n), 0, 1);
    const wSpec =
      compressorType === 'reciprocating-two-stage'
        ? wTwoStage
        : compressorType === 'reciprocating-single'
          ? wSinglePoly
          : specificWorkKjKg;
    clearanceSweep.push({
      clearancePct: cPct,
      etaVPct: (compressorType.startsWith('reciprocating') ? ev : 1) * 100,
      specificWorkKjKg: wSpec,
      indicatedWorkCycleJ: rho1KgM3 * vsM3 * ev * wSpec * 1000,
    });
  }

  // Work vs Pressure Ratio across all types (rp = 1.5 to 10)
  const rpWorkComparison: RpWorkPoint[] = [];
  for (let r = 1.5; r <= 10.0 + 1e-6; r += 0.5) {
    const pMid = Math.sqrt(r);
    rpWorkComparison.push({
      rp: r,
      isothermalKjKg: polytropicSpecificWorkKjKg(t1, r, 1.0),
      twoStageKjKg: 2 * polytropicSpecificWorkKjKg(t1, pMid, n),
      singlePolyKjKg: polytropicSpecificWorkKjKg(t1, r, n),
      vaneKjKg: vaneSpecificWorkKjKg(t1, r, GAMMA_AIR),
      rootsKjKg: rootsSpecificWorkKjKg(t1, r),
    });
  }

  const allTypesTable: CompressorTypeRow[] = [
    {
      type: 'reciprocating-two-stage',
      label: '2-Stage Recip. (Intercooled)',
      category: 'Positive Displacement',
      workProcess: `2 × Polytropic (n=${n.toFixed(2)}, Pi=${piKpa.toFixed(0)} kPa)`,
      specificWorkKjKg: wTwoStage,
      efficiencyName: 'Isothermal η',
      efficiencyPct: (wIso / wTwoStage) * 100,
      deliveryTempK: t1 * Math.pow(p2 / piKpa, (n - 1) / n),
      volumetricNote: `η_v = ${(etaVStage1 * 100).toFixed(1)}% (uses √r_p)`,
    },
    {
      type: 'reciprocating-single',
      label: '1-Stage Reciprocating',
      category: 'Positive Displacement',
      workProcess: `Polytropic (n=${n.toFixed(2)}) + Re-expansion`,
      specificWorkKjKg: wSinglePoly,
      efficiencyName: 'Isothermal η',
      efficiencyPct: (wIso / wSinglePoly) * 100,
      deliveryTempK: t1 * Math.pow(rp, (n - 1) / n),
      volumetricNote: `η_v = ${(etaVSingle * 100).toFixed(1)}% (c=${clearancePct.toFixed(0)}%)`,
    },
    {
      type: 'centrifugal-dynamic',
      label: 'Centrifugal / Axial Dynamic',
      category: 'Dynamic (Rotodynamic)',
      workProcess: `Steady-flow Adiabatic (η_c=${(etaDyn * 100).toFixed(0)}%)`,
      specificWorkKjKg: wDynamic,
      efficiencyName: 'Isentropic η_c',
      efficiencyPct: etaDyn * 100,
      deliveryTempK: t1 + wDynamic / cpKjKgK,
      volumetricNote: 'Continuous flow (no clearance drop)',
    },
    {
      type: 'vane-blower',
      label: 'Sliding Vane Blower',
      category: 'Positive Displacement',
      workProcess: 'Partial internal isentropic + backflow',
      specificWorkKjKg: wVane,
      efficiencyName: 'Isentropic η',
      efficiencyPct: (wIsen / wVane) * 100,
      deliveryTempK: t1 + wVane / cpKjKgK,
      volumetricNote: 'Compact moderate-pressure rotary',
    },
    {
      type: 'roots-blower',
      label: 'Roots Blower (2-Lobe)',
      category: 'Positive Displacement',
      workProcess: 'Isochoric receiver backflow v₁(P₂−P₁)',
      specificWorkKjKg: wRoots,
      efficiencyName: 'Roots η',
      efficiencyPct: (wIsen / wRoots) * 100,
      deliveryTempK: t1 + wRoots / cpKjKgK,
      volumetricNote: 'Best only for low r_p (< 2.0)',
    },
  ];

  return {
    compressorType,
    p1Kpa: p1,
    p2Kpa: p2,
    pressureRatio: rp,
    t1K: t1,
    polytropicN: n,
    clearanceFrac: c,
    sweptVolL: vsL,
    intercoolerRatioFrac: 0.5,
    specificWorkKjKg,
    isothermalWorkKjKg: wIso,
    isentropicWorkKjKg: wIsen,
    singleStagePolyWorkKjKg: wSinglePoly,
    volumetricEfficiencyPct,
    clearanceSensitivityNote,
    indicatedWorkCycleJ,
    deliveredMassPerCycleG: deliveredMassKgCycle * 1000,
    deliveryTempK,
    intermediatePressureKpa,
    efficiencyName,
    efficiencyPct,
    pvLoop,
    zeroClearancePvLoop,
    clearanceSweep,
    rpWorkComparison,
    allTypesTable,
  };
}
