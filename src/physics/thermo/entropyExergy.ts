export interface CurzonSweepPoint {
  tWarmK: number;
  qHeatKw: number;
  powerKw: number;
  etaActual: number;
  sGenKwK: number;
  xDestKw: number;
}

export interface EntropyExergyResult {
  tSourceK: number;
  tDeadStateK: number;
  deltaTGapK: number;
  tWarmK: number;
  etaSecondLawEngine: number;
  qDotKw: number;
  exergySourceKw: number;
  wRevAtWarmKw: number;
  wActualKw: number;
  qRejectedKw: number;
  sGenHxKwK: number;
  sGenEngineKwK: number;
  sGenTotalKwK: number;
  exergyDestHxKw: number;
  exergyDestEngineKw: number;
  exergyDestTotalKw: number;
  etaThermalActual: number;
  etaCarnotSource: number;
  etaCurzonAhlborn: number;
  tCurzonOptimalK: number;
  sweep: CurzonSweepPoint[];
}

/**
 * Computes Second-Law entropy generation, Gouy-Stodola exergy destruction,
 * and finite-time Curzon-Ahlborn power optimization for heat transfer + engine work.
 */
export function solveEntropyExergy(
  tSourceK: number,
  tDeadStateK: number,
  deltaTGapK: number,
  conductanceKwK: number,
  etaSecondLawEngine: number,
): EntropyExergyResult {
  const tH = Math.max(400, tSourceK);
  const t0 = Math.max(250, Math.min(tH - 80, tDeadStateK));
  const maxGap = tH - t0 - 20;
  const gap = Math.max(0, Math.min(maxGap, deltaTGapK));
  const tW = tH - gap;
  const ua = Math.max(0.1, conductanceKwK);
  const etaII = Math.max(0.25, Math.min(1.0, etaSecondLawEngine));

  // Finite-rate heat flow Q_dot = UA * deltaT when gap > 0, or baseline reference if reversible limit gap=0
  const effectiveGap = gap < 1 ? 1 : gap;
  const qDotKw = gap === 0 ? 100 : ua * effectiveGap;

  const etaCarnotSource = 1 - t0 / tH;
  const etaCarnotWarm = 1 - t0 / tW;

  const exergySourceKw = qDotKw * etaCarnotSource;
  const wRevAtWarmKw = qDotKw * etaCarnotWarm;
  const wActualKw = etaII * wRevAtWarmKw;
  const qRejectedKw = qDotKw - wActualKw;
  const etaThermalActual = wActualKw / Math.max(1e-6, qDotKw);

  // Entropy generated across finite temperature drop T_H -> T_W
  const sGenHxKwK = qDotKw * (1 / tW - 1 / tH);
  // Entropy generated inside irreversible heat engine
  const sGenEngineKwK = (wRevAtWarmKw - wActualKw) / t0;
  const sGenTotalKwK = sGenHxKwK + sGenEngineKwK;

  // Gouy-Stodola Theorem: X_dest = T_0 * S_gen
  const exergyDestHxKw = t0 * sGenHxKwK;
  const exergyDestEngineKw = t0 * sGenEngineKwK;
  const exergyDestTotalKw = t0 * sGenTotalKwK;

  // Endoreversible Curzon-Ahlborn optimum: T_W* = sqrt(T_H * T_0), eta_CA = 1 - sqrt(T_0/T_H)
  const tCurzonOptimalK = Math.sqrt(tH * t0);
  const etaCurzonAhlborn = 1 - Math.sqrt(t0 / tH);

  const sweep: CurzonSweepPoint[] = [];
  const nPts = 50;
  for (let i = 1; i < nPts; i++) {
    const tw = t0 + 10 + (i / nPts) * (tH - t0 - 15);
    const q = ua * (tH - tw);
    const p = q * (1 - t0 / tw) * etaII;
    const sG = q * (1 / tw - 1 / tH) + (q * (1 - t0 / tw) * (1 - etaII)) / t0;
    sweep.push({
      tWarmK: tw,
      qHeatKw: q,
      powerKw: p,
      etaActual: p / Math.max(1e-6, q),
      sGenKwK: sG,
      xDestKw: t0 * sG,
    });
  }

  return {
    tSourceK: tH,
    tDeadStateK: t0,
    deltaTGapK: gap,
    tWarmK: tW,
    etaSecondLawEngine: etaII,
    qDotKw,
    exergySourceKw,
    wRevAtWarmKw,
    wActualKw,
    qRejectedKw,
    sGenHxKwK,
    sGenEngineKwK,
    sGenTotalKwK,
    exergyDestHxKw,
    exergyDestEngineKw,
    exergyDestTotalKw,
    etaThermalActual,
    etaCarnotSource,
    etaCurzonAhlborn,
    tCurzonOptimalK,
    sweep,
  };
}
