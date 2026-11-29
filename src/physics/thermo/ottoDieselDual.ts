import { GAMMA_AIR } from '../core/constants';

export type AirCycleComparisonMode = 'sameCompression' | 'samePeakPressure';

export interface AirCycleSummary {
  name: 'Otto' | 'Diesel' | 'Dual';
  compressionRatio: number;
  cutoffRatio: number;
  explosionRatio: number;
  tMaxK: number;
  pMaxBar: number;
  etaThermal: number;
  wNetKjKg: number;
  tsLoop: Array<{ sRel: number; tK: number }>;
}

export interface OttoDieselDualResult {
  mode: AirCycleComparisonMode;
  rVal: number;
  qInKjKg: number;
  gamma: number;
  rankingText: string;
  otto: AirCycleSummary;
  diesel: AirCycleSummary;
  dual: AirCycleSummary;
}

const CP = 1.005;
const CV = CP / GAMMA_AIR;
const R_GAS = CP - CV;

function buildAirCycleTsLoop(
  t1: number,
  t2: number,
  t25: number,
  t3: number,
  t4: number,
  rv: number,
  rc: number,
): Array<{ sRel: number; tK: number }> {
  // 1->2 isentropic (ds=0), 2->2.5 isochoric (ds = cv ln(t25/t2)), 2.5->3 isobaric (ds = cp ln(t3/t25)), 3->4 isentropic
  const s25 = CV * Math.log(t25 / t2);
  const s3 = s25 + CP * Math.log(t3 / t25);
  const pts: Array<{ sRel: number; tK: number }> = [
    { sRel: 0, tK: t1 },
    { sRel: 0, tK: t2 },
  ];
  if (t25 > t2 + 1) {
    for (let i = 1; i <= 8; i++) {
      const f = i / 8;
      const t = t2 + f * (t25 - t2);
      pts.push({ sRel: CV * Math.log(t / t2), tK: t });
    }
  }
  if (rc > 1.005) {
    for (let i = 1; i <= 8; i++) {
      const f = i / 8;
      const t = t25 + f * (t3 - t25);
      pts.push({ sRel: s25 + CP * Math.log(t / t25), tK: t });
    }
  }
  pts.push({ sRel: s3, tK: t4 });
  for (let i = 1; i <= 10; i++) {
    const f = i / 10;
    const t = t4 + f * (t1 - t4);
    pts.push({ sRel: CV * Math.log(t / t1), tK: t });
  }
  void rv;
  return pts;
}

/**
 * Compares ideal Otto, Diesel, and Dual cycles under two standard GATE ME constraints:
 *  - 'sameCompression': identical r_v and heat added q_in => eta_Otto > eta_Dual > eta_Diesel
 *  - 'samePeakPressure': identical P_max and heat added q_in => eta_Diesel > eta_Dual > eta_Otto
 */
export function solveOttoDieselDual(
  mode: AirCycleComparisonMode,
  compressionRatioBase: number,
  qInKjKg: number,
): OttoDieselDualResult {
  const rBase = Math.max(6, Math.min(20, compressionRatioBase));
  const qIn = Math.max(400, Math.min(1800, qInKjKg));
  const g = GAMMA_AIR;
  const t1 = 300;
  const p1Bar = 1.01325;

  const solveOttoAtR = (r: number): AirCycleSummary => {
    const t2 = t1 * Math.pow(r, g - 1);
    const p2 = p1Bar * Math.pow(r, g);
    const t3 = t2 + qIn / CV;
    const p3 = p2 * (t3 / t2);
    const t4 = t3 * Math.pow(r, 1 - g);
    const qOut = CV * (t4 - t1);
    const eta = 1 - qOut / qIn;
    return {
      name: 'Otto',
      compressionRatio: r,
      cutoffRatio: 1,
      explosionRatio: t3 / t2,
      tMaxK: t3,
      pMaxBar: p3,
      etaThermal: eta,
      wNetKjKg: eta * qIn,
      tsLoop: buildAirCycleTsLoop(t1, t2, t3, t3, t4, r, 1),
    };
  };

  const solveDieselAtR = (r: number): AirCycleSummary => {
    const t2 = t1 * Math.pow(r, g - 1);
    const p2 = p1Bar * Math.pow(r, g);
    const t3 = t2 + qIn / CP;
    const rc = t3 / t2;
    const t4 = t3 * Math.pow(rc / r, g - 1);
    const qOut = CV * (t4 - t1);
    const eta = 1 - qOut / qIn;
    return {
      name: 'Diesel',
      compressionRatio: r,
      cutoffRatio: rc,
      explosionRatio: 1,
      tMaxK: t3,
      pMaxBar: p2,
      etaThermal: eta,
      wNetKjKg: eta * qIn,
      tsLoop: buildAirCycleTsLoop(t1, t2, t2, t3, t4, r, rc),
    };
  };

  const solveDualAtR = (r: number, fracIsochoric = 0.5): AirCycleSummary => {
    const t2 = t1 * Math.pow(r, g - 1);
    const p2 = p1Bar * Math.pow(r, g);
    const t25 = t2 + (fracIsochoric * qIn) / CV;
    const rp = t25 / t2;
    const p3 = p2 * rp;
    const t3 = t25 + ((1 - fracIsochoric) * qIn) / CP;
    const rc = t3 / t25;
    const t4 = t3 * Math.pow(rc / r, g - 1);
    const qOut = CV * (t4 - t1);
    const eta = 1 - qOut / qIn;
    return {
      name: 'Dual',
      compressionRatio: r,
      cutoffRatio: rc,
      explosionRatio: rp,
      tMaxK: t3,
      pMaxBar: p3,
      etaThermal: eta,
      wNetKjKg: eta * qIn,
      tsLoop: buildAirCycleTsLoop(t1, t2, t25, t3, t4, r, rc),
    };
  };

  if (mode === 'sameCompression') {
    const otto = solveOttoAtR(rBase);
    const diesel = solveDieselAtR(rBase);
    const dual = solveDualAtR(rBase, 0.5);
    return {
      mode,
      rVal: rBase,
      qInKjKg: qIn,
      gamma: g,
      rankingText: 'Same r_v & q_in: η_Otto > η_Dual > η_Diesel',
      otto,
      diesel,
      dual,
    };
  }

  // Same Peak Pressure: fix Otto at rBase -> find P_max = otto.pMaxBar, then raise Diesel & Dual r_v to match P_max
  const otto = solveOttoAtR(rBase);
  const pTarget = otto.pMaxBar;
  const rDiesel = Math.min(28, Math.pow(pTarget / p1Bar, 1 / g));
  const diesel = solveDieselAtR(rDiesel);

  // Dual matches same P_max with rp = sqrt(pTarget / p_after_r) or r_dual = ((pTarget/p1Bar) / rp)^(1/gamma)
  // Solve rp such that CV*(t2*(rp - 1)) = 0.5 * qIn -> binary search rDual so p3 == pTarget
  let lo = rBase;
  let hi = rDiesel;
  for (let iter = 0; iter < 30; iter++) {
    const mid = 0.5 * (lo + hi);
    const cand = solveDualAtR(mid, 0.5);
    if (cand.pMaxBar < pTarget) lo = mid;
    else hi = mid;
  }
  const dual = solveDualAtR(0.5 * (lo + hi), 0.5);
  void R_GAS;

  return {
    mode,
    rVal: rBase,
    qInKjKg: qIn,
    gamma: g,
    rankingText: 'Same P_max & q_in: η_Diesel > η_Dual > η_Otto',
    otto,
    diesel,
    dual,
  };
}
