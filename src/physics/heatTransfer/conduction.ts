export type RadialGeometry = 'cylinder' | 'sphere';

export interface InsulationSweepPoint {
  outerRadiusMm: number;
  rCondKW: number;
  rConvKW: number;
  rTotalKW: number;
  heatRateWm: number;
}

export interface ConductionResult {
  geometry: RadialGeometry;
  rInnerMm: number;
  rOuterMm: number;
  kInsWmK: number;
  hConvWm2K: number;
  tInnerC: number;
  tAmbientC: number;
  rCritMm: number;
  rCondPerUnit: number;
  rConvPerUnit: number;
  rTotalPerUnit: number;
  qBare: number;
  qInsulated: number;
  qAtCritical: number;
  tSurfaceC: number;
  heatIncreasesWithInsulation: boolean;
  sweep: InsulationSweepPoint[];
}

/**
 * Solves radial heat conduction + outer convection resistance network
 * and tracks Critical Radius of Insulation (r_c = k/h for cylinder, 2k/h for sphere).
 */
export function solveCriticalInsulation(
  geometry: RadialGeometry,
  rInnerMm: number,
  thicknessMm: number,
  kInsWmK: number,
  hConvWm2K: number,
  tInnerC: number,
  tAmbientC: number,
): ConductionResult {
  const r1M = Math.max(0.001, rInnerMm / 1000);
  const r2M = r1M + Math.max(0.0005, thicknessMm / 1000);
  const k = Math.max(0.02, kInsWmK);
  const h = Math.max(1.0, hConvWm2K);
  const dT = tInnerC - tAmbientC;

  const rCritM = geometry === 'cylinder' ? k / h : (2 * k) / h;

  const evalAtRadius = (rOutM: number): InsulationSweepPoint => {
    const rCond =
      geometry === 'cylinder'
        ? Math.log(rOutM / r1M) / (2 * Math.PI * k)
        : (1 / r1M - 1 / rOutM) / (4 * Math.PI * k);
    const areaOut = geometry === 'cylinder' ? 2 * Math.PI * rOutM : 4 * Math.PI * rOutM * rOutM;
    const rConv = 1 / (h * areaOut);
    const rTotal = rCond + rConv;
    return {
      outerRadiusMm: rOutM * 1000,
      rCondKW: rCond,
      rConvKW: rConv,
      rTotalKW: rTotal,
      heatRateWm: dT / rTotal,
    };
  };

  const bare = evalAtRadius(r1M);
  const active = evalAtRadius(r2M);
  const crit = rCritM >= r1M ? evalAtRadius(rCritM) : bare;

  const tSurfaceC = tAmbientC + active.heatRateWm * active.rConvKW;
  const maxSweepM = Math.max(r2M * 1.4, rCritM * 2.2, r1M * 4);
  const sweep: InsulationSweepPoint[] = [];
  const nPts = 55;
  for (let i = 0; i <= nPts; i++) {
    const r = r1M + (i / nPts) * (maxSweepM - r1M);
    sweep.push(evalAtRadius(r));
  }

  return {
    geometry,
    rInnerMm: r1M * 1000,
    rOuterMm: r2M * 1000,
    kInsWmK: k,
    hConvWm2K: h,
    tInnerC,
    tAmbientC,
    rCritMm: rCritM * 1000,
    rCondPerUnit: active.rCondKW,
    rConvPerUnit: active.rConvKW,
    rTotalPerUnit: active.rTotalKW,
    qBare: bare.heatRateWm,
    qInsulated: active.heatRateWm,
    qAtCritical: crit.heatRateWm,
    tSurfaceC,
    heatIncreasesWithInsulation: active.heatRateWm > bare.heatRateWm * 1.005,
    sweep,
  };
}
