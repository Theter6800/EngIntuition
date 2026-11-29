import { GAMMA_AIR, P_STD, R_AIR_SPECIFIC } from '../core/constants';
import { interpSteam, STEAM_TABLE } from './rankineVcr';

// ============================================================================
// 1. BRAYTON GAS TURBINE CYCLE MODIFICATIONS (Regen, Reheat, Intercooling, ICRR)
// ============================================================================

export type BraytonModType = 'simple' | 'regen' | 'reheat' | 'intercool' | 'icrr';

export interface BraytonTsPoint {
  sKjKgK: number;
  tK: number;
}

export interface BraytonRpSweepPoint {
  rp: number;
  simpleEtaPct: number;
  regenEtaPct: number;
  reheatEtaPct: number;
  icrrEtaPct: number;
}

export interface BraytonModResult {
  modType: BraytonModType;
  pressureRatio: number;
  tMinK: number;
  tMaxK: number;
  regenEffectiveness: number;
  etaTurbomachinery: number;
  etaThermalPct: number;
  simpleBaselineEtaPct: number;
  etaCarnotPct: number;
  wNetKjKg: number;
  simpleBaselineWNetKjKg: number;
  wCompKjKg: number;
  wTurbKjKg: number;
  qInKjKg: number;
  qRegenSavedKjKg: number;
  backWorkRatio: number;
  tCompOutK: number;
  tCombustorInK: number;
  tTurbOutK: number;
  regenerationViable: boolean;
  crossoverRp: number;
  tsLoop: BraytonTsPoint[];
  simpleRefTsLoop: BraytonTsPoint[];
  etaVsRpCurve: BraytonRpSweepPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function solveBraytonCase(
  modType: BraytonModType,
  rp: number,
  t1: number,
  t3: number,
  regenEff: number,
  etaMach: number,
): {
  etaPct: number;
  wNet: number;
  wComp: number;
  wTurb: number;
  qIn: number;
  qRegen: number;
  bwr: number;
  tCompOut: number;
  tCombIn: number;
  tTurbOut: number;
  regenViable: boolean;
  tsLoop: BraytonTsPoint[];
} {
  const rAir = R_AIR_SPECIFIC / 1000;
  const g = GAMMA_AIR;
  const cp = (g * rAir) / (g - 1);
  const exp = (g - 1) / g;

  const hasIntercool = modType === 'intercool' || modType === 'icrr';
  const hasReheat = modType === 'reheat' || modType === 'icrr';
  const hasRegen = modType === 'regen' || modType === 'icrr';

  const p1 = P_STD / 1000;
  const p2 = p1 * rp;
  const sRel = (tK: number, pKpa: number) => cp * Math.log(tK / t1) - rAir * Math.log(pKpa / p1);

  const compStages = hasIntercool ? 2 : 1;
  const rpCompStage = hasIntercool ? Math.sqrt(rp) : rp;
  const tCompIsen = t1 * Math.pow(rpCompStage, exp);
  const tCompOut = t1 + (tCompIsen - t1) / etaMach;
  const wComp = compStages * cp * (tCompOut - t1);

  const turbStages = hasReheat ? 2 : 1;
  const rpTurbStage = hasReheat ? Math.sqrt(rp) : rp;
  const tTurbIsen = t3 * Math.pow(rpTurbStage, -exp);
  const tTurbOut = t3 - etaMach * (t3 - tTurbIsen);
  const wTurb = turbStages * cp * (t3 - tTurbOut);

  const regenViable = tTurbOut > tCompOut + 1;
  const tCombIn = hasRegen && regenViable ? tCompOut + regenEff * (tTurbOut - tCompOut) : tCompOut;
  const qRegen = cp * Math.max(0, tCombIn - tCompOut);
  const qCombustor = cp * Math.max(10, t3 - tCombIn);
  const qReheat = hasReheat ? cp * (t3 - tTurbOut) : 0;
  const qIn = qCombustor + qReheat;

  const wNet = wTurb - wComp;
  const etaPct = (wNet / Math.max(1e-6, qIn)) * 100;
  const bwr = wComp / Math.max(1e-6, wTurb);

  // Build crisp T-s loop trace
  const tsLoop: BraytonTsPoint[] = [];
  const pushIsobar = (tStart: number, tEnd: number, pKpa: number, steps = 10) => {
    for (let i = 0; i <= steps; i++) {
      const t = tStart + (tEnd - tStart) * (i / steps);
      tsLoop.push({ sKjKgK: sRel(t, pKpa), tK: t });
    }
  };
  const pushAdiabatic = (tStart: number, pStart: number, tEnd: number, pEnd: number) => {
    tsLoop.push({ sKjKgK: sRel(tStart, pStart), tK: tStart });
    tsLoop.push({ sKjKgK: sRel(tEnd, pEnd), tK: tEnd });
  };

  if (hasIntercool) {
    const pMid = p1 * rpCompStage;
    pushAdiabatic(t1, p1, tCompOut, pMid);
    pushIsobar(tCompOut, t1, pMid, 6);
    pushAdiabatic(t1, pMid, tCompOut, p2);
  } else {
    pushAdiabatic(t1, p1, tCompOut, p2);
  }

  pushIsobar(tCompOut, t3, p2, 12);

  if (hasReheat) {
    const pMid = p1 * rpTurbStage;
    pushAdiabatic(t3, p2, tTurbOut, pMid);
    pushIsobar(tTurbOut, t3, pMid, 6);
    pushAdiabatic(t3, pMid, tTurbOut, p1);
  } else {
    pushAdiabatic(t3, p2, tTurbOut, p1);
  }

  pushIsobar(tTurbOut, t1, p1, 10);

  return {
    etaPct,
    wNet,
    wComp,
    wTurb,
    qIn,
    qRegen,
    bwr,
    tCompOut,
    tCombIn,
    tTurbOut,
    regenViable,
    tsLoop,
  };
}

/**
 * Computes Brayton Gas Turbine Cycle Modifications (Regeneration, Reheat, Intercooling, ICRR).
 */
export function solveBraytonModified(
  modType: BraytonModType,
  pressureRatio = 8,
  tMaxK = 1400,
  tMinK = 300,
  regenEffectiveness = 0.85,
  etaTurbomachinery = 1.0,
): BraytonModResult {
  const rp = clamp(pressureRatio, 2, 24);
  const t1 = clamp(tMinK, 250, 360);
  const t3 = clamp(tMaxK, t1 + 450, 1850);
  const regenEff = clamp(regenEffectiveness, 0.5, 1.0);
  const etaMach = clamp(etaTurbomachinery, 0.72, 1.0);

  const g = GAMMA_AIR;
  const crossoverRp = Math.pow(t3 / t1, g / (2 * (g - 1)));

  const active = solveBraytonCase(modType, rp, t1, t3, regenEff, etaMach);
  const simple = solveBraytonCase('simple', rp, t1, t3, regenEff, etaMach);

  const etaVsRpCurve: BraytonRpSweepPoint[] = [];
  for (let r = 2; r <= 24; r += 1) {
    etaVsRpCurve.push({
      rp: r,
      simpleEtaPct: solveBraytonCase('simple', r, t1, t3, regenEff, etaMach).etaPct,
      regenEtaPct: solveBraytonCase('regen', r, t1, t3, regenEff, etaMach).etaPct,
      reheatEtaPct: solveBraytonCase('reheat', r, t1, t3, regenEff, etaMach).etaPct,
      icrrEtaPct: solveBraytonCase('icrr', r, t1, t3, regenEff, etaMach).etaPct,
    });
  }

  return {
    modType,
    pressureRatio: rp,
    tMinK: t1,
    tMaxK: t3,
    regenEffectiveness: regenEff,
    etaTurbomachinery: etaMach,
    etaThermalPct: active.etaPct,
    simpleBaselineEtaPct: simple.etaPct,
    etaCarnotPct: (1 - t1 / t3) * 100,
    wNetKjKg: active.wNet,
    simpleBaselineWNetKjKg: simple.wNet,
    wCompKjKg: active.wComp,
    wTurbKjKg: active.wTurb,
    qInKjKg: active.qIn,
    qRegenSavedKjKg: active.qRegen,
    backWorkRatio: active.bwr,
    tCompOutK: active.tCompOut,
    tCombustorInK: active.tCombIn,
    tTurbOutK: active.tTurbOut,
    regenerationViable: active.regenViable,
    crossoverRp,
    tsLoop: active.tsLoop,
    simpleRefTsLoop: simple.tsLoop,
    etaVsRpCurve,
  };
}

// ============================================================================
// 2. RANKINE VAPOR CYCLE MODIFICATIONS (Simple, Reheat, Open FWH, Reheat+OFWH)
// ============================================================================

export type RankineModType = 'simple' | 'reheat' | 'regen-ofwh' | 'reheat-regen';

export interface RankineSweepPoint {
  pIntMpa: number;
  etaThermalPct: number;
  xExit: number;
}

export interface RankineModResult {
  modType: RankineModType;
  pBoilerMpa: number;
  pCondKpa: number;
  pIntMpa: number;
  tMaxC: number;
  etaTurbine: number;
  etaThermalPct: number;
  simpleBaselineEtaPct: number;
  etaCarnotPct: number;
  wNetKjKg: number;
  simpleBaselineWNetKjKg: number;
  qInKjKg: number;
  xExit: number;
  simpleBaselineXExit: number;
  bleedFractionY: number;
  meanTempHeatAddK: number;
  simpleBaselineMeanTempK: number;
  tsLoop: Array<{ sKjKgK: number; tC: number }>;
  simpleTsLoop: Array<{ sKjKgK: number; tC: number }>;
  satDome: Array<{ sKjKgK: number; tC: number }>;
  pIntSweepCurve: RankineSweepPoint[];
}

function expandTurbine(
  hStart: number,
  sStart: number,
  targetPKpa: number,
  etaT: number,
): { h: number; s: number; tC: number; drynessX: number } {
  const row = interpSteam(targetPKpa);
  const cpV = 2.05;
  let hs: number;
  if (sStart <= row.sg) {
    const xs = clamp((sStart - row.sf) / Math.max(1e-5, row.sg - row.sf), 0, 1);
    hs = row.hf + xs * (row.hg - row.hf);
  } else {
    const tsK = (row.tSatC + 273.15) * Math.exp((sStart - row.sg) / cpV);
    hs = row.hg + cpV * (tsK - (row.tSatC + 273.15));
  }

  const h = hStart - etaT * (hStart - hs);
  if (h <= row.hg) {
    const x = clamp((h - row.hf) / Math.max(1e-5, row.hg - row.hf), 0, 1);
    const s = row.sf + x * (row.sg - row.sf);
    return { h, s, tC: row.tSatC, drynessX: x };
  }
  const tC = row.tSatC + (h - row.hg) / cpV;
  const s = row.sg + cpV * Math.log((tC + 273.15) / (row.tSatC + 273.15));
  return { h, s, tC, drynessX: 1.0 + Math.min(0.15, (tC - row.tSatC) / 500) };
}

function solveRankineCase(
  modType: RankineModType,
  pBKpa: number,
  pCKpa: number,
  pIntKpa: number,
  tMaxC: number,
  etaT: number,
): {
  etaPct: number;
  wNet: number;
  qIn: number;
  xExit: number;
  bleedY: number;
  tMeanAddK: number;
  tsLoop: Array<{ sKjKgK: number; tC: number }>;
} {
  const cond = interpSteam(pCKpa);
  const boil = interpSteam(pBKpa);
  const mid = interpSteam(clamp(pIntKpa, pCKpa * 2, pBKpa * 0.85));

  const safeTMax = Math.max(boil.tSatC + 20, Math.min(650, tMaxC));
  const cpSuper = 2.25;
  const hBoil = boil.hg + cpSuper * (safeTMax - boil.tSatC);
  const sBoil = boil.sg + cpSuper * Math.log((safeTMax + 273.15) / (boil.tSatC + 273.15));

  const hasReheat = modType === 'reheat' || modType === 'reheat-regen';
  const hasRegen = modType === 'regen-ofwh' || modType === 'reheat-regen';

  const h1 = cond.hf;
  const s1 = cond.sf;

  if (!hasReheat && !hasRegen) {
    const wPump = cond.vf * (pBKpa - pCKpa);
    const h2 = h1 + wPump;
    const ex = expandTurbine(hBoil, sBoil, pCKpa, etaT);
    const wTurb = hBoil - ex.h;
    const wNet = wTurb - wPump;
    const qIn = hBoil - h2;
    const tMean = qIn / Math.max(1e-5, sBoil - s1);
    return {
      etaPct: (wNet / qIn) * 100,
      wNet,
      qIn,
      xExit: ex.drynessX,
      bleedY: 0,
      tMeanAddK: tMean,
      tsLoop: [
        { sKjKgK: s1, tC: cond.tSatC },
        { sKjKgK: s1, tC: cond.tSatC + 2 },
        { sKjKgK: boil.sf, tC: boil.tSatC },
        { sKjKgK: boil.sg, tC: boil.tSatC },
        { sKjKgK: sBoil, tC: safeTMax },
        { sKjKgK: ex.s, tC: ex.tC },
        { sKjKgK: s1, tC: cond.tSatC },
      ],
    };
  }

  // First expansion from boiler to intermediate pressure
  const hpOut = expandTurbine(hBoil, sBoil, mid.pKpa, etaT);

  if (modType === 'reheat') {
    const wPump = cond.vf * (pBKpa - pCKpa);
    const h2 = h1 + wPump;
    const hRh = mid.hg + cpSuper * (safeTMax - mid.tSatC);
    const sRh = mid.sg + cpSuper * Math.log((safeTMax + 273.15) / (mid.tSatC + 273.15));
    const lpOut = expandTurbine(hRh, sRh, pCKpa, etaT);

    const wTurb = hBoil - hpOut.h + (hRh - lpOut.h);
    const wNet = wTurb - wPump;
    const qIn = hBoil - h2 + (hRh - hpOut.h);
    const tMean = qIn / Math.max(1e-5, sBoil - s1 + (sRh - hpOut.s));
    return {
      etaPct: (wNet / qIn) * 100,
      wNet,
      qIn,
      xExit: lpOut.drynessX,
      bleedY: 0,
      tMeanAddK: tMean,
      tsLoop: [
        { sKjKgK: s1, tC: cond.tSatC },
        { sKjKgK: s1, tC: cond.tSatC + 2 },
        { sKjKgK: boil.sf, tC: boil.tSatC },
        { sKjKgK: boil.sg, tC: boil.tSatC },
        { sKjKgK: sBoil, tC: safeTMax },
        { sKjKgK: hpOut.s, tC: hpOut.tC },
        { sKjKgK: sRh, tC: safeTMax },
        { sKjKgK: lpOut.s, tC: lpOut.tC },
        { sKjKgK: s1, tC: cond.tSatC },
      ],
    };
  }

  // Regenerative OFWH (optionally with Reheat)
  const wPump1 = cond.vf * (mid.pKpa - pCKpa);
  const h2 = h1 + wPump1;
  const hFeedOut = mid.hf;
  const bleedY = clamp((hFeedOut - h2) / Math.max(1, hpOut.h - h2), 0.02, 0.45);
  const wPump2 = mid.vf * (pBKpa - mid.pKpa);
  const hBoilerIn = hFeedOut + wPump2;
  const wPumpTotal = (1 - bleedY) * wPump1 + wPump2;

  if (modType === 'regen-ofwh') {
    const lpOut = expandTurbine(hpOut.h, hpOut.s, pCKpa, etaT);
    const wTurb = hBoil - hpOut.h + (1 - bleedY) * (hpOut.h - lpOut.h);
    const wNet = wTurb - wPumpTotal;
    const qIn = hBoil - hBoilerIn;
    const tMean = qIn / Math.max(1e-5, sBoil - mid.sf);
    return {
      etaPct: (wNet / qIn) * 100,
      wNet,
      qIn,
      xExit: lpOut.drynessX,
      bleedY,
      tMeanAddK: tMean,
      tsLoop: [
        { sKjKgK: mid.sf, tC: mid.tSatC },
        { sKjKgK: boil.sf, tC: boil.tSatC },
        { sKjKgK: boil.sg, tC: boil.tSatC },
        { sKjKgK: sBoil, tC: safeTMax },
        { sKjKgK: hpOut.s, tC: hpOut.tC },
        { sKjKgK: lpOut.s, tC: lpOut.tC },
        { sKjKgK: s1, tC: cond.tSatC },
        { sKjKgK: mid.sf, tC: mid.tSatC },
      ],
    };
  }

  // Combined Reheat + Regenerative OFWH
  const hRh = mid.hg + cpSuper * (safeTMax - mid.tSatC);
  const sRh = mid.sg + cpSuper * Math.log((safeTMax + 273.15) / (mid.tSatC + 273.15));
  const lpOut = expandTurbine(hRh, sRh, pCKpa, etaT);

  const wTurb = hBoil - hpOut.h + (1 - bleedY) * (hRh - lpOut.h);
  const wNet = wTurb - wPumpTotal;
  const qIn = hBoil - hBoilerIn + (1 - bleedY) * (hRh - hpOut.h);
  const tMean = qIn / Math.max(1e-5, sBoil - mid.sf + (1 - bleedY) * (sRh - hpOut.s));

  return {
    etaPct: (wNet / qIn) * 100,
    wNet,
    qIn,
    xExit: lpOut.drynessX,
    bleedY,
    tMeanAddK: tMean,
    tsLoop: [
      { sKjKgK: mid.sf, tC: mid.tSatC },
      { sKjKgK: boil.sf, tC: boil.tSatC },
      { sKjKgK: boil.sg, tC: boil.tSatC },
      { sKjKgK: sBoil, tC: safeTMax },
      { sKjKgK: hpOut.s, tC: hpOut.tC },
      { sKjKgK: sRh, tC: safeTMax },
      { sKjKgK: lpOut.s, tC: lpOut.tC },
      { sKjKgK: s1, tC: cond.tSatC },
      { sKjKgK: mid.sf, tC: mid.tSatC },
    ],
  };
}

/**
 * Computes Rankine Steam Cycle Modifications (Simple, Reheat, Open Feedwater Heater Regeneration,
 * and Combined Reheat + Regeneration) reusing the calibrated steam saturation table.
 */
export function solveRankineModified(
  modType: RankineModType,
  pBoilerMpa = 8.0,
  pCondKpa = 10,
  pIntMpa = 1.0,
  tMaxC = 500,
  etaTurbine = 1.0,
): RankineModResult {
  const pBKpa = clamp(pBoilerMpa * 1000, 1500, 16000);
  const pCKpa = clamp(pCondKpa, 5, 100);
  const pIntKpa = clamp(pIntMpa * 1000, Math.max(pCKpa * 4, 150), pBKpa * 0.75);
  const etaT = clamp(etaTurbine, 0.75, 1.0);

  const cond = interpSteam(pCKpa);
  const boil = interpSteam(pBKpa);
  const safeTMax = Math.max(boil.tSatC + 20, Math.min(650, tMaxC));

  const active = solveRankineCase(modType, pBKpa, pCKpa, pIntKpa, safeTMax, etaT);
  const simple = solveRankineCase('simple', pBKpa, pCKpa, pIntKpa, safeTMax, etaT);

  const satDome: Array<{ sKjKgK: number; tC: number }> = [
    ...STEAM_TABLE.map((r) => ({ sKjKgK: r.sf, tC: r.tSatC })),
    ...[...STEAM_TABLE].reverse().map((r) => ({ sKjKgK: r.sg, tC: r.tSatC })),
  ];

  // Sweep intermediate reheat / extraction pressure from 0.2 MPa to 0.7 * pBoilerMpa
  const pIntSweepCurve: RankineSweepPoint[] = [];
  const pMinSweep = Math.max(0.2, (pCKpa * 4) / 1000);
  const pMaxSweep = (pBKpa * 0.7) / 1000;
  for (let i = 0; i <= 14; i++) {
    const pMid = pMinSweep + (pMaxSweep - pMinSweep) * (i / 14);
    const res = solveRankineCase(modType, pBKpa, pCKpa, pMid * 1000, safeTMax, etaT);
    pIntSweepCurve.push({ pIntMpa: pMid, etaThermalPct: res.etaPct, xExit: res.xExit });
  }

  return {
    modType,
    pBoilerMpa: pBKpa / 1000,
    pCondKpa: pCKpa,
    pIntMpa: pIntKpa / 1000,
    tMaxC: safeTMax,
    etaTurbine: etaT,
    etaThermalPct: active.etaPct,
    simpleBaselineEtaPct: simple.etaPct,
    etaCarnotPct: (1 - (cond.tSatC + 273.15) / (safeTMax + 273.15)) * 100,
    wNetKjKg: active.wNet,
    simpleBaselineWNetKjKg: simple.wNet,
    qInKjKg: active.qIn,
    xExit: active.xExit,
    simpleBaselineXExit: simple.xExit,
    bleedFractionY: active.bleedY,
    meanTempHeatAddK: active.tMeanAddK,
    simpleBaselineMeanTempK: simple.tMeanAddK,
    tsLoop: active.tsLoop,
    simpleTsLoop: simple.tsLoop,
    satDome,
    pIntSweepCurve,
  };
}
