import { G0 } from '../core/constants';

export type StageCount = 1 | 2 | 3;

export interface StageBreakdown {
  stageNumber: number;
  stageTotalMassT: number;
  propellantMassT: number;
  structureMassT: number;
  initialMassAtIgnitionT: number;
  burnoutMassBeforeSepT: number;
  massRatio: number;
  ispSeconds: number;
  deltaVKms: number;
  burnTimeS: number;
}

export interface AscentPoint {
  timeS: number;
  velocityKms: number;
  massFractionRemaining: number;
  accelG: number;
}

export interface StageSplitPoint {
  stage1ShareFrac: number;
  deltaV2StageKms: number;
  deltaV3StageKms: number;
}

export interface MultistageRocketResult {
  stageCount: StageCount;
  totalLiftoffMassT: number;
  payloadMassT: number;
  structuralRatioEps: number;
  stage1ShareFrac: number;
  ispStage1S: number;
  ispUpperS: number;
  totalDeltaVKms: number;
  sstoDeltaVKms: number;
  theoreticalSstoZeroPayloadMaxKms: number;
  stagingGainKms: number;
  payloadFractionPct: number;
  droppedStructuralMassT: number;
  reachesLeoIdeal: boolean; // >= 9.3 km/s total delta-V (7.8 orbit + 1.5 losses)
  stages: StageBreakdown[];
  ascentTrace: AscentPoint[];
  splitOptimizationCurve: StageSplitPoint[];
  optimalStage1Share2Stage: number;
  maxPossible2StageDeltaVKms: number;
}

export const LEO_DELTA_V_TARGET_KMS = 9.3;

function computeMultiStage(
  stageCount: StageCount,
  totalMassT: number,
  payloadMassT: number,
  eps: number,
  stage1ShareFrac: number,
  isp1: number,
  ispUpper: number,
): { totalDeltaVKms: number; stages: StageBreakdown[]; droppedStructT: number } {
  const mBoosterPool = Math.max(5, totalMassT - payloadMassT);

  let weights: number[];
  if (stageCount === 1) {
    weights = [1.0];
  } else if (stageCount === 2) {
    weights = [stage1ShareFrac, 1 - stage1ShareFrac];
  } else {
    const rem = 1 - stage1ShareFrac;
    weights = [stage1ShareFrac, rem * 0.68, rem * 0.32];
  }

  const stages: StageBreakdown[] = [];
  let runningMassT = totalMassT;
  let totalDeltaVKms = 0;
  let droppedStructT = 0;

  for (let i = 0; i < weights.length; i++) {
    const stageTot = mBoosterPool * weights[i];
    const mStruct = stageTot * eps;
    const mProp = stageTot * (1 - eps);
    const mBurnout = Math.max(payloadMassT + 0.01, runningMassT - mProp);
    const mr = runningMassT / mBurnout;
    const isp = i === 0 ? isp1 : ispUpper;
    const dvKms = (isp * G0 * Math.log(mr)) / 1000;

    // Realistic stage T/W ~ 1.35 at ignition -> burn time from propellant & mass flow
    const thrustKN = runningMassT * G0 * 1.35;
    const mDotTS = thrustKN / (isp * G0);
    const burnTimeS = mProp / Math.max(1e-4, mDotTS);

    stages.push({
      stageNumber: i + 1,
      stageTotalMassT: stageTot,
      propellantMassT: mProp,
      structureMassT: mStruct,
      initialMassAtIgnitionT: runningMassT,
      burnoutMassBeforeSepT: mBurnout,
      massRatio: mr,
      ispSeconds: isp,
      deltaVKms: dvKms,
      burnTimeS,
    });

    totalDeltaVKms += dvKms;
    // Drop structural dead mass after every stage except final orbital payload delivery
    if (i < weights.length - 1) {
      droppedStructT += mStruct;
    }
    runningMassT = mBurnout - mStruct;
  }

  return { totalDeltaVKms, stages, droppedStructT };
}

/**
 * Computes Multistage Tsiolkovsky Rocket staging performance, dry-mass separation savings,
 * burn-time velocity staircase, and optimal booster split across 1-, 2-, and 3-stage rockets.
 */
export function solveMultistageRocket(
  stageCount: StageCount,
  totalMassT: number,
  payloadMassT: number,
  structuralRatioEps: number,
  stage1ShareFrac: number,
  ispStage1S: number,
  ispUpperS: number,
): MultistageRocketResult {
  const m0 = Math.max(payloadMassT + 20, totalMassT);
  const mp = Math.max(0.5, Math.min(m0 * 0.25, payloadMassT));
  const eps = Math.max(0.04, Math.min(0.2, structuralRatioEps));
  const f1 = Math.max(0.35, Math.min(0.92, stage1ShareFrac));
  const isp1 = Math.max(220, Math.min(460, ispStage1S));
  const ispUp = Math.max(250, Math.min(470, ispUpperS));

  const main = computeMultiStage(stageCount, m0, mp, eps, f1, isp1, ispUp);
  const ssto = computeMultiStage(1, m0, mp, eps, 1.0, isp1, ispUp);
  const theoreticalSstoZeroPayloadMaxKms = (isp1 * G0 * Math.log(1 / eps)) / 1000;

  // Build continuous ascent velocity & mass staircase across burn stages
  const ascentTrace: AscentPoint[] = [
    { timeS: 0, velocityKms: 0, massFractionRemaining: 1, accelG: 1.35 },
  ];
  let tAccum = 0;
  let vAccum = 0;
  for (const st of main.stages) {
    const nSeg = 18;
    const mDot = st.propellantMassT / Math.max(1e-3, st.burnTimeS);
    const thrustWeightInitG = 1.35;
    for (let k = 1; k <= nSeg; k++) {
      const f = k / nSeg;
      const tLocal = f * st.burnTimeS;
      const mNow = st.initialMassAtIgnitionT - mDot * tLocal;
      const dvNow = (st.ispSeconds * G0 * Math.log(st.initialMassAtIgnitionT / mNow)) / 1000;
      const accelG = thrustWeightInitG * (st.initialMassAtIgnitionT / mNow);
      ascentTrace.push({
        timeS: tAccum + tLocal,
        velocityKms: vAccum + dvNow,
        massFractionRemaining: mNow / m0,
        accelG,
      });
    }
    tAccum += st.burnTimeS;
    vAccum += st.deltaVKms;
    // Stage separation drop: velocity holds constant while mass steps down cleanly
    if (st.stageNumber < main.stages.length) {
      ascentTrace.push({
        timeS: tAccum + 0.5,
        velocityKms: vAccum,
        massFractionRemaining: (st.burnoutMassBeforeSepT - st.structureMassT) / m0,
        accelG: 1.35,
      });
      tAccum += 0.5;
    }
  }

  // Sweep Stage-1 booster fraction f1 to locate optimal staging allocation
  const splitOptimizationCurve: StageSplitPoint[] = [];
  let optimalStage1Share2Stage = f1;
  let maxPossible2StageDeltaVKms = 0;

  for (let share = 0.35; share <= 0.92 + 1e-6; share += 0.03) {
    const twoSt = computeMultiStage(2, m0, mp, eps, share, isp1, ispUp);
    const threeSt = computeMultiStage(3, m0, mp, eps, share, isp1, ispUp);
    if (twoSt.totalDeltaVKms > maxPossible2StageDeltaVKms) {
      maxPossible2StageDeltaVKms = twoSt.totalDeltaVKms;
      optimalStage1Share2Stage = share;
    }
    splitOptimizationCurve.push({
      stage1ShareFrac: share,
      deltaV2StageKms: twoSt.totalDeltaVKms,
      deltaV3StageKms: threeSt.totalDeltaVKms,
    });
  }

  return {
    stageCount,
    totalLiftoffMassT: m0,
    payloadMassT: mp,
    structuralRatioEps: eps,
    stage1ShareFrac: f1,
    ispStage1S: isp1,
    ispUpperS: ispUp,
    totalDeltaVKms: main.totalDeltaVKms,
    sstoDeltaVKms: ssto.totalDeltaVKms,
    theoreticalSstoZeroPayloadMaxKms,
    stagingGainKms: main.totalDeltaVKms - ssto.totalDeltaVKms,
    payloadFractionPct: (mp / m0) * 100,
    droppedStructuralMassT: main.droppedStructT,
    reachesLeoIdeal: main.totalDeltaVKms >= LEO_DELTA_V_TARGET_KMS,
    stages: main.stages,
    ascentTrace,
    splitOptimizationCurve,
    optimalStage1Share2Stage,
    maxPossible2StageDeltaVKms,
  };
}
