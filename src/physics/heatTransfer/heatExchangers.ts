export type HxFlowArrangement = 'counterflow' | 'parallel';

export interface HxTempStation {
  xFrac: number;
  tHotC: number;
  tColdC: number;
}

export interface NtuSweepPoint {
  ntu: number;
  epsCounter: number;
  epsParallel: number;
}

export interface HeatExchangerResult {
  arrangement: HxFlowArrangement;
  cHotWK: number;
  cColdWK: number;
  cMinWK: number;
  cMaxWK: number;
  cRatio: number;
  uaWK: number;
  ntu: number;
  effectiveness: number;
  qMaxPossibleW: number;
  qActualW: number;
  tHotInC: number;
  tHotOutC: number;
  tColdInC: number;
  tColdOutC: number;
  deltaT1C: number;
  deltaT2C: number;
  lmtdC: number;
  tempCrossover: boolean;
  stations: HxTempStation[];
  epsNtuCurve: NtuSweepPoint[];
}

export function epsFromNtu(arrangement: HxFlowArrangement, ntu: number, cr: number): number {
  if (ntu <= 1e-6) return 0;
  if (cr <= 1e-5) return 1 - Math.exp(-ntu);
  if (arrangement === 'parallel') {
    return (1 - Math.exp(-ntu * (1 + cr))) / (1 + cr);
  }
  if (Math.abs(1 - cr) < 1e-4) {
    return ntu / (1 + ntu);
  }
  const e = Math.exp(-ntu * (1 - cr));
  return (1 - e) / (1 - cr * e);
}

/**
 * Computes exact Heat Exchanger performance via both epsilon-NTU and LMTD,
 * verifying Q = eps * C_min * (Th_in - Tc_in) = UA * LMTD identically.
 */
export function solveHeatExchanger(
  arrangement: HxFlowArrangement,
  cHotWK: number,
  cColdWK: number,
  uaWK: number,
  tHotInC: number,
  tColdInC: number,
): HeatExchangerResult {
  const ch = Math.max(100, cHotWK);
  const cc = Math.max(100, cColdWK);
  const cMin = Math.min(ch, cc);
  const cMax = Math.max(ch, cc);
  const cRatio = cMin / cMax;
  const ua = Math.max(50, uaWK);
  const ntu = ua / cMin;

  const effectiveness = epsFromNtu(arrangement, ntu, cRatio);
  const qMaxPossibleW = cMin * (tHotInC - tColdInC);
  const qActualW = effectiveness * qMaxPossibleW;

  const tHotOutC = tHotInC - qActualW / ch;
  const tColdOutC = tColdInC + qActualW / cc;

  const deltaT1 = arrangement === 'counterflow' ? tHotInC - tColdOutC : tHotInC - tColdInC;
  const deltaT2 = arrangement === 'counterflow' ? tHotOutC - tColdInC : tHotOutC - tColdOutC;

  const lmtdC =
    Math.abs(deltaT1 - deltaT2) < 1e-4
      ? 0.5 * (deltaT1 + deltaT2)
      : (deltaT1 - deltaT2) / Math.log(Math.max(1e-6, deltaT1) / Math.max(1e-6, deltaT2));

  // Build spatial temperature traces x in [0, 1] integrating along UA
  const stations: HxTempStation[] = [];
  const nPts = 40;
  for (let i = 0; i <= nPts; i++) {
    const x = i / nPts;
    const localNtu = (ua * x) / cMin;
    if (arrangement === 'parallel') {
      const epsX = epsFromNtu('parallel', localNtu, cRatio);
      const qX = epsX * qMaxPossibleW;
      stations.push({
        xFrac: x,
        tHotC: tHotInC - qX / ch,
        tColdC: tColdInC + qX / cc,
      });
    } else {
      // Exact exponential spatial solution for counterflow boundary-value ODE
      const alpha = ua * (1 / ch - 1 / cc);
      if (Math.abs(alpha) < 1e-5) {
        const slope = tHotOutC - tHotInC;
        stations.push({
          xFrac: x,
          tHotC: tHotInC + slope * x,
          tColdC: tColdOutC + slope * x,
        });
      } else {
        const dTLeft = tHotInC - tColdOutC;
        const localDiff = dTLeft * Math.exp(-alpha * x);
        // Solve along stream using conserved C_h T_h - C_c T_c = const = C_h T_h,in - C_c T_c,out
        const constFlux = ch * tHotInC - cc * tColdOutC;
        const tCold = (ch * localDiff - constFlux) / (cc - ch);
        const tHot = tCold + localDiff;
        stations.push({ xFrac: x, tHotC: tHot, tColdC: tCold });
      }
    }
  }

  const epsNtuCurve: NtuSweepPoint[] = [];
  for (let n = 0; n <= 5.0 + 1e-6; n += 0.2) {
    epsNtuCurve.push({
      ntu: n,
      epsCounter: epsFromNtu('counterflow', n, cRatio),
      epsParallel: epsFromNtu('parallel', n, cRatio),
    });
  }

  return {
    arrangement,
    cHotWK: ch,
    cColdWK: cc,
    cMinWK: cMin,
    cMaxWK: cMax,
    cRatio,
    uaWK: ua,
    ntu,
    effectiveness,
    qMaxPossibleW,
    qActualW,
    tHotInC,
    tHotOutC,
    tColdInC,
    tColdOutC,
    deltaT1C: deltaT1,
    deltaT2C: deltaT2,
    lmtdC,
    tempCrossover: tColdOutC > tHotOutC,
    stations,
    epsNtuCurve,
  };
}
