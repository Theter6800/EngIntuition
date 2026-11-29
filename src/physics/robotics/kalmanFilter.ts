export interface KalmanSample {
  step: number;
  timeS: number;
  truePosM: number;
  trueVelMs: number;
  measPosM: number;
  openLoopPosM: number;
  estPosM: number;
  estVelMs: number;
  sigmaPosM: number;
  upperBandM: number;
  lowerBandM: number;
  kalmanGainPos: number;
}

export interface KalmanFilterResult {
  processNoiseQ: number;
  measNoiseStdM: number;
  dtS: number;
  finalGainPos: number;
  finalSigmaPosM: number;
  rawSensorRmsM: number;
  kalmanRmsM: number;
  noiseReductionPct: number;
  samples: KalmanSample[];
}

function seededGaussian(seed: number): () => number {
  let state = seed >>> 0;
  const nextUniform = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return Math.max(1e-7, state / 4294967296);
  };
  return () => {
    const u1 = nextUniform();
    const u2 = nextUniform();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
}

/**
 * Runs a deterministic 1D constant-velocity discrete Kalman Filter
 * (state = [position, velocity]^T) fusing noisy position sensors with dynamic prediction.
 */
export function solveKalmanFilter(
  processNoiseQ: number,
  measNoiseStdM: number,
  maneuverAmplitude = 1.0,
  nSteps = 60,
): KalmanFilterResult {
  const dt = 0.2;
  const qScale = Math.max(0.01, processNoiseQ);
  const sigmaMeas = Math.max(0.1, measNoiseStdM);
  const rVar = sigmaMeas * sigmaMeas;
  const randn = seededGaussian(20261129);

  // Discrete white-noise acceleration process covariance Q
  const q00 = 0.25 * Math.pow(dt, 4) * qScale;
  const q01 = 0.5 * Math.pow(dt, 3) * qScale;
  const q11 = Math.pow(dt, 2) * qScale;

  // True motion: accelerating + sinusoidal maneuver
  let truePos = 0;
  let trueVel = 2.0;

  // Open-loop dead reckoning (ignores noisy position updates)
  let olPos = 0;
  const olVel = 2.0;

  // Kalman state estimate [p, v] and covariance 2x2 symmetric [p00, p01, p11]
  let xPos = 0;
  let xVel = 2.0;
  let p00 = 4.0;
  let p01 = 0.0;
  let p11 = 2.0;

  const samples: KalmanSample[] = [];
  let sumSqRaw = 0;
  let sumSqKf = 0;
  let finalGainPos = 0;
  let finalSigmaPosM = 0;

  for (let k = 0; k < nSteps; k++) {
    const t = k * dt;
    if (k > 0) {
      const accelTrue = maneuverAmplitude * (0.9 * Math.sin(0.8 * t) + 0.15);
      truePos += trueVel * dt + 0.5 * accelTrue * dt * dt;
      trueVel += accelTrue * dt;
      olPos += olVel * dt;
    }

    const zMeas = truePos + sigmaMeas * randn();

    // 1. Predict: x^- = F x, P^- = F P F^T + Q
    const predPos = xPos + dt * xVel;
    const predVel = xVel;

    const fp00 = p00 + dt * p01;
    const fp01 = p01 + dt * p11;
    const fp10 = p01;
    const fp11 = p11;

    const pPred00 = fp00 + dt * fp01 + q00;
    const pPred01 = fp01 + q01;
    const pPred11 = fp11 + (fp10 - fp01) * 0 + q11;

    // 2. Innovation & Kalman Gain: S = P_00^- + R, K = [P_00^-, P_10^-]^T / S
    const sInnov = pPred00 + rVar;
    const kPos = pPred00 / sInnov;
    const kVel = pPred01 / sInnov;
    const innov = zMeas - predPos;

    // 3. Posterior Update
    xPos = predPos + kPos * innov;
    xVel = predVel + kVel * innov;

    p00 = (1 - kPos) * pPred00;
    p01 = (1 - kPos) * pPred01;
    p11 = Math.max(1e-6, pPred11 - kVel * pPred01);

    const sigmaPos = Math.sqrt(Math.max(1e-8, p00));
    sumSqRaw += Math.pow(zMeas - truePos, 2);
    sumSqKf += Math.pow(xPos - truePos, 2);
    finalGainPos = kPos;
    finalSigmaPosM = sigmaPos;

    samples.push({
      step: k,
      timeS: t,
      truePosM: truePos,
      trueVelMs: trueVel,
      measPosM: zMeas,
      openLoopPosM: olPos,
      estPosM: xPos,
      estVelMs: xVel,
      sigmaPosM: sigmaPos,
      upperBandM: xPos + 2 * sigmaPos,
      lowerBandM: xPos - 2 * sigmaPos,
      kalmanGainPos: kPos,
    });
  }

  const rawSensorRmsM = Math.sqrt(sumSqRaw / nSteps);
  const kalmanRmsM = Math.sqrt(sumSqKf / nSteps);
  const noiseReductionPct =
    rawSensorRmsM > 1e-6 ? ((rawSensorRmsM - kalmanRmsM) / rawSensorRmsM) * 100 : 0;

  return {
    processNoiseQ: qScale,
    measNoiseStdM: sigmaMeas,
    dtS: dt,
    finalGainPos,
    finalSigmaPosM,
    rawSensorRmsM,
    kalmanRmsM,
    noiseReductionPct,
    samples,
  };
}
