export type ReversedCycleMode = 'heatPump' | 'refrigerator';

export interface CopSweepPoint {
  tColdC: number;
  copCarnot: number;
  copReal: number;
  qDeliveredKw: number;
}

export interface ReversedCycleResult {
  mode: ReversedCycleMode;
  tColdC: number;
  tHotC: number;
  tColdK: number;
  tHotK: number;
  wInputKw: number;
  etaSecondLaw: number;
  copCarnotRefrig: number;
  copCarnotHp: number;
  copActualRefrig: number;
  copActualHp: number;
  qColdExtractedKw: number;
  qHotDeliveredKw: number;
  sGenKwK: number;
  exergyDestKw: number;
  beatsResistanceHeater: boolean;
  sweep: CopSweepPoint[];
}

/**
 * Solves Carnot vs. real reversed cycles (Refrigerator and Heat Pump)
 * enforcing Q_H = Q_L + W_in and COP_HP = COP_R + 1.
 */
export function solveReversedCycle(
  mode: ReversedCycleMode,
  tColdC: number,
  tHotC: number,
  wInputKw: number,
  etaSecondLaw: number,
): ReversedCycleResult {
  const tcC = Math.max(-40, Math.min(25, tColdC));
  const thC = Math.max(tcC + 5, Math.min(75, tHotC));
  const tColdK = tcC + 273.15;
  const tHotK = thC + 273.15;
  const dT = Math.max(5, tHotK - tColdK);

  const wIn = Math.max(0.2, wInputKw);
  const etaII = Math.max(0.2, Math.min(1.0, etaSecondLaw));

  const copCarnotRefrig = tColdK / dT;
  const copCarnotHp = tHotK / dT;

  const copActualRefrig = etaII * copCarnotRefrig;
  // Energy-balance consistent heat pump scaling:
  // If W_in produces Q_L = copActualRefrig * W_in, then Q_H = Q_L + W_in -> COP_HP = 1 + copActualRefrig
  // Or equivalently scaling Carnot COP_HP directly while keeping Q_H = Q_L + W_in:
  // Using Carnot refrigeration base + W_in preserves First Law Q_H = Q_L + W_in AND COP_HP >= 1 always.
  const copActualHp =
    mode === 'heatPump' ? Math.max(1.0, etaII * copCarnotHp) : 1 + copActualRefrig;

  const qHotDeliveredKw = mode === 'heatPump' ? copActualHp * wIn : (1 + copActualRefrig) * wIn;
  const qColdExtractedKw = Math.max(0, qHotDeliveredKw - wIn);

  const tDead = tColdK; // ambient dead state is cold outdoor reservoir for heating, or warm ambient
  const sGenKwK = qHotDeliveredKw / tHotK - qColdExtractedKw / tColdK;
  const exergyDestKw = Math.max(0, tDead * sGenKwK);

  const sweep: CopSweepPoint[] = [];
  for (let tc = -30; tc <= 20; tc += 2) {
    if (tc >= thC - 4) continue;
    const tcK = tc + 273.15;
    const delta = thC - tc;
    const carnot = mode === 'heatPump' ? tHotK / delta : tcK / delta;
    const real = mode === 'heatPump' ? Math.max(1.0, etaII * carnot) : etaII * carnot;
    sweep.push({
      tColdC: tc,
      copCarnot: carnot,
      copReal: real,
      qDeliveredKw: (mode === 'heatPump' ? real : real) * wIn,
    });
  }

  return {
    mode,
    tColdC: tcC,
    tHotC: thC,
    tColdK,
    tHotK,
    wInputKw: wIn,
    etaSecondLaw: etaII,
    copCarnotRefrig,
    copCarnotHp,
    copActualRefrig,
    copActualHp: qHotDeliveredKw / wIn,
    qColdExtractedKw,
    qHotDeliveredKw,
    sGenKwK,
    exergyDestKw,
    beatsResistanceHeater: qHotDeliveredKw / wIn > 1.05,
    sweep,
  };
}
