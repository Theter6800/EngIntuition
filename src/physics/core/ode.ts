/**
 * Pure TypeScript ODE integrators (RK4 fixed-step and RK45 Dormand–Prince adaptive)
 * with zero React or DOM dependencies.
 */

export type OdeDerivative = (t: number, y: readonly number[]) => number[];

export interface OdeTrajectory {
  t: number[];
  y: number[][];
}

export interface Rk4Options {
  dt?: number;
  steps?: number;
}

export interface Rk45Options {
  rtol?: number;
  atol?: number;
  initialDt?: number;
  minDt?: number;
  maxDt?: number;
  maxSteps?: number;
}

/**
 * Performs a single classical 4th-order Runge–Kutta step from (t, y) with step size dt.
 */
export function rk4Step(
  deriv: OdeDerivative,
  t: number,
  y: readonly number[],
  dt: number,
): number[] {
  const n = y.length;
  const k1 = deriv(t, y);

  const y2 = new Array<number>(n);
  for (let i = 0; i < n; i += 1) y2[i] = y[i] + 0.5 * dt * k1[i];
  const k2 = deriv(t + 0.5 * dt, y2);

  const y3 = new Array<number>(n);
  for (let i = 0; i < n; i += 1) y3[i] = y[i] + 0.5 * dt * k2[i];
  const k3 = deriv(t + 0.5 * dt, y3);

  const y4 = new Array<number>(n);
  for (let i = 0; i < n; i += 1) y4[i] = y[i] + dt * k3[i];
  const k4 = deriv(t + dt, y4);

  const next = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    next[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return next;
}

/**
 * Integrates an ODE system y' = f(t, y) over [t0, tEnd] using fixed-step RK4.
 */
export function integrateRK4(
  deriv: OdeDerivative,
  t0: number,
  tEnd: number,
  y0: readonly number[],
  options: Rk4Options = {},
): OdeTrajectory {
  if (tEnd <= t0) {
    return { t: [t0], y: [[...y0]] };
  }

  const steps =
    options.steps ?? Math.max(1, Math.ceil((tEnd - t0) / (options.dt ?? (tEnd - t0) / 200)));
  const dt = (tEnd - t0) / steps;

  const tOut: number[] = [t0];
  const yOut: number[][] = [[...y0]];

  let t = t0;
  let y = [...y0];

  for (let i = 0; i < steps; i += 1) {
    y = rk4Step(deriv, t, y, dt);
    t = i === steps - 1 ? tEnd : t0 + (i + 1) * dt;
    tOut.push(t);
    yOut.push(y);
  }

  return { t: tOut, y: yOut };
}

/**
 * Integrates an ODE system y' = f(t, y) over [t0, tEnd] using adaptive
 * 5(4) Dormand–Prince Runge–Kutta with error-controlled step sizing.
 */
export function integrateRK45(
  deriv: OdeDerivative,
  t0: number,
  tEnd: number,
  y0: readonly number[],
  options: Rk45Options = {},
): OdeTrajectory {
  if (tEnd <= t0) {
    return { t: [t0], y: [[...y0]] };
  }

  const rtol = options.rtol ?? 1e-6;
  const atol = options.atol ?? 1e-9;
  const minDt = options.minDt ?? 1e-12;
  const maxDt = options.maxDt ?? (tEnd - t0) / 10;
  const maxSteps = options.maxSteps ?? 10_000;

  const n = y0.length;
  let t = t0;
  let y = [...y0];
  let dt = Math.min(options.initialDt ?? (tEnd - t0) / 100, tEnd - t0);

  const tOut: number[] = [t0];
  const yOut: number[][] = [[...y0]];

  // Dormand–Prince Butcher tableau coefficients
  const a21 = 1 / 5;
  const a31 = 3 / 40;
  const a32 = 9 / 40;
  const a41 = 44 / 45;
  const a42 = -56 / 15;
  const a43 = 32 / 9;
  const a51 = 19372 / 6561;
  const a52 = -25360 / 2187;
  const a53 = 64448 / 6561;
  const a54 = -212 / 729;
  const a61 = 9017 / 3168;
  const a62 = -355 / 33;
  const a63 = 46732 / 5247;
  const a64 = 49 / 176;
  const a65 = -5103 / 18656;

  // 5th-order weights
  const b1 = 35 / 384;
  const b3 = 500 / 1113;
  const b4 = 125 / 192;
  const b5 = -2187 / 6784;
  const b6 = 11 / 84;

  // Error coefficients (b_i - b_i*)
  const e1 = 71 / 57600;
  const e3 = -71 / 16695;
  const e4 = 71 / 1920;
  const e5 = -17253 / 339200;
  const e6 = 22 / 525;
  const e7 = -1 / 40;

  let k1 = deriv(t, y);
  let steps = 0;

  while (t < tEnd && steps < maxSteps) {
    steps += 1;
    if (t + dt > tEnd) dt = tEnd - t;

    const yTmp = new Array<number>(n);

    for (let i = 0; i < n; i += 1) yTmp[i] = y[i] + dt * a21 * k1[i];
    const k2 = deriv(t + (1 / 5) * dt, yTmp);

    for (let i = 0; i < n; i += 1) yTmp[i] = y[i] + dt * (a31 * k1[i] + a32 * k2[i]);
    const k3 = deriv(t + (3 / 10) * dt, yTmp);

    for (let i = 0; i < n; i += 1) {
      yTmp[i] = y[i] + dt * (a41 * k1[i] + a42 * k2[i] + a43 * k3[i]);
    }
    const k4 = deriv(t + (4 / 5) * dt, yTmp);

    for (let i = 0; i < n; i += 1) {
      yTmp[i] = y[i] + dt * (a51 * k1[i] + a52 * k2[i] + a53 * k3[i] + a54 * k4[i]);
    }
    const k5 = deriv(t + (8 / 9) * dt, yTmp);

    for (let i = 0; i < n; i += 1) {
      yTmp[i] = y[i] + dt * (a61 * k1[i] + a62 * k2[i] + a63 * k3[i] + a64 * k4[i] + a65 * k5[i]);
    }
    const k6 = deriv(t + dt, yTmp);

    const yNext = new Array<number>(n);
    for (let i = 0; i < n; i += 1) {
      yNext[i] = y[i] + dt * (b1 * k1[i] + b3 * k3[i] + b4 * k4[i] + b5 * k5[i] + b6 * k6[i]);
    }
    const k7 = deriv(t + dt, yNext);

    let errNormSq = 0;
    for (let i = 0; i < n; i += 1) {
      const err =
        dt * (e1 * k1[i] + e3 * k3[i] + e4 * k4[i] + e5 * k5[i] + e6 * k6[i] + e7 * k7[i]);
      const scale = atol + rtol * Math.max(Math.abs(y[i]), Math.abs(yNext[i]));
      const ratio = err / scale;
      errNormSq += ratio * ratio;
    }
    const errNorm = Math.sqrt(errNormSq / n);

    if (errNorm <= 1 || dt <= minDt) {
      t += dt;
      y = yNext;
      k1 = k7;
      tOut.push(t);
      yOut.push(y);
    }

    const factor = errNorm === 0 ? 5 : 0.9 * Math.pow(errNorm, -0.2);
    const clampedFactor = Math.min(5, Math.max(0.2, factor));
    dt = Math.min(maxDt, Math.max(minDt, dt * clampedFactor));
  }

  return { t: tOut, y: yOut };
}
