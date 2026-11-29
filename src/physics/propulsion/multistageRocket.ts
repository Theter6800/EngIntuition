import { G0 } from '../core/constants';

export type StageCount = 1 | 2 | 3;

export interface StageSpecInput {
  propellantMassT: number;
  structureMassT: number;
  veMs: number;
}

export interface StageBreakdown {
  stageNumber: number;
  stageTotalMassT: number;
  propellantMassT: number;
  structureMassT: number;
  stageStructuralRatioEps: number;
  initialMassAtIgnitionT: number;
  burnoutMassBeforeSepT: number;
  massRatio: number;
  lnMassRatio: number;
  ispSeconds: number;
  effectiveExhaustVelMs: number;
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

function computeBurnLedger(
  stageSpecs: StageSpecInput[],
  payloadMassT: number,
): {
  totalMassT: number;
  totalDeltaVKms: number;
  stages: StageBreakdown[];
  droppedStructT: number;
} {
  const totalStageMassT = stageSpecs.reduce(
    (sum, s) => sum + s.propellantMassT + s.structureMassT,
    0,
  );
  const totalMassT = totalStageMassT + payloadMassT;

  const stages: StageBreakdown[] = [];
  let runningMassT = totalMassT;
  let totalDeltaVKms = 0;
  let droppedStructT = 0;

  for (let i = 0; i < stageSpecs.length; i++) {
    const spec = stageSpecs[i];
    const mProp = Math.max(0.001, spec.propellantMassT);
    const mStruct = Math.max(0, spec.structureMassT);
    const stageTot = mProp + mStruct;
    const veMs = Math.max(100, spec.veMs);
    const isp = veMs / G0;

    const mBurnout = Math.max(payloadMassT + mStruct, runningMassT - mProp);
    const mr = runningMassT / mBurnout;
    const lnMr = Math.log(mr);
    const dvKms = (veMs * lnMr) / 1000;

    // Nominal initial T/W ~ 1.35 -> burn time from propellant & mass flow
    const thrustKN = runningMassT * G0 * 1.35;
    const mDotTS = thrustKN / veMs;
    const burnTimeS = mProp / Math.max(1e-5, mDotTS);

    stages.push({
      stageNumber: i + 1,
      stageTotalMassT: stageTot,
      propellantMassT: mProp,
      structureMassT: mStruct,
      stageStructuralRatioEps: stageTot > 0 ? mStruct / stageTot : 0,
      initialMassAtIgnitionT: runningMassT,
      burnoutMassBeforeSepT: mBurnout,
      massRatio: mr,
      lnMassRatio: lnMr,
      ispSeconds: isp,
      effectiveExhaustVelMs: veMs,
      deltaVKms: dvKms,
      burnTimeS,
    });

    totalDeltaVKms += dvKms;
    if (i < stageSpecs.length - 1) {
      droppedStructT += mStruct;
    }
    runningMassT = mBurnout - mStruct;
  }

  return { totalMassT, totalDeltaVKms, stages, droppedStructT };
}

function buildAscentTrace(stages: StageBreakdown[], totalMassT: number): AscentPoint[] {
  const ascentTrace: AscentPoint[] = [
    { timeS: 0, velocityKms: 0, massFractionRemaining: 1, accelG: 1.35 },
  ];
  let tAccum = 0;
  let vAccum = 0;
  for (const st of stages) {
    const nSeg = 18;
    const mDot = st.propellantMassT / Math.max(1e-5, st.burnTimeS);
    const thrustWeightInitG = 1.35;
    for (let k = 1; k <= nSeg; k++) {
      const f = k / nSeg;
      const tLocal = f * st.burnTimeS;
      const mNow = Math.max(st.burnoutMassBeforeSepT, st.initialMassAtIgnitionT - mDot * tLocal);
      const dvNow = (st.effectiveExhaustVelMs * Math.log(st.initialMassAtIgnitionT / mNow)) / 1000;
      const accelG = thrustWeightInitG * (st.initialMassAtIgnitionT / mNow);
      ascentTrace.push({
        timeS: tAccum + tLocal,
        velocityKms: vAccum + dvNow,
        massFractionRemaining: mNow / totalMassT,
        accelG,
      });
    }
    tAccum += st.burnTimeS;
    vAccum += st.deltaVKms;
    if (st.stageNumber < stages.length) {
      ascentTrace.push({
        timeS: tAccum + 0.5,
        velocityKms: vAccum,
        massFractionRemaining: (st.burnoutMassBeforeSepT - st.structureMassT) / totalMassT,
        accelG: 1.35,
      });
      tAccum += 0.5;
    }
  }
  return ascentTrace;
}

function parametricSpecs(
  stageCount: StageCount,
  totalMassT: number,
  payloadMassT: number,
  eps: number,
  stage1ShareFrac: number,
  ve1Ms: number,
  veUpperMs: number,
): StageSpecInput[] {
  const mBoosterPool = Math.max(0.05, totalMassT - payloadMassT);
  const weights =
    stageCount === 1
      ? [1.0]
      : stageCount === 2
        ? [stage1ShareFrac, 1 - stage1ShareFrac]
        : [stage1ShareFrac, (1 - stage1ShareFrac) * 0.68, (1 - stage1ShareFrac) * 0.32];

  return weights.map((w, idx) => {
    const stageTot = mBoosterPool * w;
    return {
      propellantMassT: stageTot * (1 - eps),
      structureMassT: stageTot * eps,
      veMs: idx === 0 ? ve1Ms : veUpperMs,
    };
  });
}

function finalizeResult(
  stageSpecs: StageSpecInput[],
  payloadMassT: number,
  explicitEps?: number,
): MultistageRocketResult {
  const stageCount = Math.max(1, Math.min(3, stageSpecs.length)) as StageCount;
  const main = computeBurnLedger(stageSpecs, payloadMassT);

  const totalPropT = stageSpecs.reduce((s, x) => s + x.propellantMassT, 0);
  const totalStructT = stageSpecs.reduce((s, x) => s + x.structureMassT, 0);
  const totalClusterT = totalPropT + totalStructT;
  const effEps = explicitEps ?? (totalClusterT > 0 ? totalStructT / totalClusterT : 0.08);
  const stage1ShareFrac = totalClusterT > 0 ? main.stages[0].stageTotalMassT / totalClusterT : 1.0;

  const ve1Ms = stageSpecs[0].veMs;
  const veUpMs = stageSpecs.length > 1 ? stageSpecs[stageSpecs.length - 1].veMs : ve1Ms;

  const ssto = computeBurnLedger(
    [{ propellantMassT: totalPropT, structureMassT: totalStructT, veMs: ve1Ms }],
    payloadMassT,
  );
  const theoreticalSstoZeroPayloadMaxKms = (ve1Ms * Math.log(1 / Math.max(0.005, effEps))) / 1000;

  const ascentTrace = buildAscentTrace(main.stages, main.totalMassT);

  const splitOptimizationCurve: StageSplitPoint[] = [];
  let optimalStage1Share2Stage = stage1ShareFrac;
  let maxPossible2StageDeltaVKms = 0;

  for (let share = 0.35; share <= 0.92 + 1e-6; share += 0.03) {
    const twoSt = computeBurnLedger(
      parametricSpecs(2, main.totalMassT, payloadMassT, effEps, share, ve1Ms, veUpMs),
      payloadMassT,
    );
    const threeSt = computeBurnLedger(
      parametricSpecs(3, main.totalMassT, payloadMassT, effEps, share, ve1Ms, veUpMs),
      payloadMassT,
    );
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
    totalLiftoffMassT: main.totalMassT,
    payloadMassT,
    structuralRatioEps: effEps,
    stage1ShareFrac,
    ispStage1S: ve1Ms / G0,
    ispUpperS: veUpMs / G0,
    totalDeltaVKms: main.totalDeltaVKms,
    sstoDeltaVKms: ssto.totalDeltaVKms,
    theoreticalSstoZeroPayloadMaxKms,
    stagingGainKms: main.totalDeltaVKms - ssto.totalDeltaVKms,
    payloadFractionPct: (payloadMassT / main.totalMassT) * 100,
    droppedStructuralMassT: main.droppedStructT,
    reachesLeoIdeal: main.totalDeltaVKms >= LEO_DELTA_V_TARGET_KMS,
    stages: main.stages,
    ascentTrace,
    splitOptimizationCurve,
    optimalStage1Share2Stage,
    maxPossible2StageDeltaVKms,
  };
}

/**
 * Computes Multistage Tsiolkovsky Rocket performance from parametric vehicle ratios
 * (m0, payload, uniform structural fraction epsilon, Stage-1 share f1, and Isp).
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

  const specs = parametricSpecs(stageCount, m0, mp, eps, f1, isp1 * G0, ispUp * G0);
  return finalizeResult(specs, mp, eps);
}

/**
 * Computes Multistage Tsiolkovsky Rocket performance directly from explicit stage
 * propellant/structure masses (kg or t converted cleanly) and effective exhaust velocities.
 */
export function solveMultistageMassTable(
  stages: StageSpecInput[],
  payloadMassT: number,
): MultistageRocketResult {
  const sanitized = stages.slice(0, 3).map((s) => ({
    propellantMassT: Math.max(0.05, s.propellantMassT),
    structureMassT: Math.max(0.01, s.structureMassT),
    veMs: Math.max(500, s.veMs),
  }));
  const mp = Math.max(0.01, payloadMassT);
  return finalizeResult(sanitized, mp);
}
