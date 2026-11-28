/**
 * Pure TypeScript Fourier series partial-sum, spectrum, and Gibbs phenomenon solver.
 * Zero React or DOM dependencies.
 */

export type FourierWaveformId = 'square' | 'sawtooth' | 'triangle' | 'rectified';

export interface FourierHarmonic {
  n: number;
  an: number; // cos(n * theta) coefficient
  bn: number; // sin(n * theta) coefficient
  amplitude: number;
}

export interface FourierSample {
  theta: number; // in [-pi, pi]
  exact: number;
  approx: number;
}

export interface FourierResult {
  waveform: FourierWaveformId;
  maxHarmonicN: number;
  dcOffset: number;
  harmonics: FourierHarmonic[];
  samples: FourierSample[];
  rmsError: number;
  peakApprox: number;
  gibbsOvershootPct: number;
}

export function evaluateExactWaveform(waveform: FourierWaveformId, theta: number): number {
  const wrapped = Math.atan2(Math.sin(theta), Math.cos(theta)); // in (-pi, pi]
  if (waveform === 'square') {
    if (Math.abs(wrapped) < 1e-9 || Math.abs(Math.abs(wrapped) - Math.PI) < 1e-9) return 0;
    return wrapped > 0 ? 1 : -1;
  }
  if (waveform === 'sawtooth') {
    return wrapped / Math.PI;
  }
  if (waveform === 'triangle') {
    return 1 - (2 * Math.abs(wrapped)) / Math.PI;
  }
  // full-wave rectified |sin(theta)|
  return Math.abs(Math.sin(wrapped));
}

export function solveFourierSeries(
  waveform: FourierWaveformId,
  maxHarmonicN: number,
  numSamples = 240,
): FourierResult {
  const N = Math.max(1, Math.min(60, Math.round(maxHarmonicN)));
  const dcOffset = waveform === 'rectified' ? 2 / Math.PI : 0;

  const harmonics: FourierHarmonic[] = [];
  for (let n = 1; n <= N; n += 1) {
    let an = 0;
    let bn = 0;

    if (waveform === 'square') {
      if (n % 2 === 1) bn = 4 / (n * Math.PI);
    } else if (waveform === 'sawtooth') {
      bn = (2 * (n % 2 === 1 ? 1 : -1)) / (n * Math.PI);
    } else if (waveform === 'triangle') {
      if (n % 2 === 1) an = 8 / (Math.PI * Math.PI * n * n);
    } else if (waveform === 'rectified') {
      if (n % 2 === 0) an = -4 / (Math.PI * (n * n - 1));
    }

    harmonics.push({ n, an, bn, amplitude: Math.hypot(an, bn) });
  }

  const samples: FourierSample[] = [];
  let sumSqErr = 0;
  let peakApprox = -Infinity;

  for (let i = 0; i <= numSamples; i += 1) {
    const theta = -Math.PI + (i / numSamples) * (2 * Math.PI);
    const exact = evaluateExactWaveform(waveform, theta);
    let approx = dcOffset;
    for (const h of harmonics) {
      approx += h.an * Math.cos(h.n * theta) + h.bn * Math.sin(h.n * theta);
    }
    const err = approx - exact;
    sumSqErr += err * err;
    if (approx > peakApprox) peakApprox = approx;
    samples.push({ theta, exact, approx });
  }

  const rmsError = Math.sqrt(sumSqErr / (numSamples + 1));
  // Square & sawtooth both jump by Δf = 2 (-1 to +1); Wilbraham–Gibbs overshoot is ~8.95% of jump height
  const gibbsOvershootPct =
    waveform === 'square' || waveform === 'sawtooth'
      ? Math.max(0, ((peakApprox - 1) / 2) * 100)
      : 0;

  return {
    waveform,
    maxHarmonicN: N,
    dcOffset,
    harmonics,
    samples,
    rmsError,
    peakApprox,
    gibbsOvershootPct,
  };
}
