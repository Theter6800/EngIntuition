/**
 * Pure TypeScript closed-loop PID controller simulator with selectable plants,
 * load disturbance injection, actuator saturation, and anti-windup clamping.
 * Zero React or DOM dependencies.
 */

import { rk4Step } from '../core/ode';

export type PidPlantId = 'first_order' | 'second_order' | 'double_integrator' | 'unstable';

export interface PidPlantMeta {
  id: PidPlantId;
  label: string;
  latex: string;
  order: 1 | 2;
}

export const PID_PLANTS: Record<PidPlantId, PidPlantMeta> = {
  first_order: {
    id: 'first_order',
    label: '1st-Order Thermal / Velocity (1/(s+1))',
    latex: 'P(s) = \\frac{1}{s + 1}',
    order: 1,
  },
  second_order: {
    id: 'second_order',
    label: '2nd-Order Mechanical (1/(s²+0.8s+1))',
    latex: 'P(s) = \\frac{1}{s^2 + 0.8s + 1}',
    order: 2,
  },
  double_integrator: {
    id: 'double_integrator',
    label: 'Spacecraft Attitude (1/s²)',
    latex: 'P(s) = \\frac{1}{s^2}',
    order: 2,
  },
  unstable: {
    id: 'unstable',
    label: 'Unstable Inverted Pendulum (1/(s²−1))',
    latex: 'P(s) = \\frac{1}{s^2 - 1}',
    order: 2,
  },
};

export interface PidSimInput {
  plantId: PidPlantId;
  kp: number;
  ki: number;
  kd: number;
  setpoint?: number;
  disturbanceTimeS?: number | null;
  disturbanceAmplitude?: number;
  enableSaturation?: boolean;
  saturationLimit?: number;
  enableAntiWindup?: boolean;
  tEnd?: number;
  dt?: number;
}

export interface PidSample {
  t: number;
  r: number;
  y: number;
  u: number;
  uUnsat: number;
  pTerm: number;
  iTerm: number;
  dTerm: number;
  saturated: boolean;
}

export interface PidSimResult {
  samples: PidSample[];
  overshootPct: number;
  steadyStateError: number;
  settlingTime2PctS: number | null;
  iae: number;
  saturatedFractionPct: number;
  diverged: boolean;
}

export function simulatePidLoop(input: PidSimInput): PidSimResult {
  const setpoint = input.setpoint ?? 1.0;
  const tEnd = input.tEnd ?? 12.0;
  const dt = input.dt ?? 0.01;
  const uMax = Math.max(0.2, input.saturationLimit ?? 3.0);
  const enableSat = input.enableSaturation ?? false;
  const enableAntiWindup = input.enableAntiWindup ?? false;
  const dFilterN = 18; // rad/s derivative filter pole

  const steps = Math.round(tEnd / dt);
  // State vector: [x1, x2, integralE, xdFilter]
  let state = [0, 0, 0, 0];

  const computeControl = (t: number, s: readonly number[]) => {
    const y = s[0];
    const e = setpoint - y;
    const pTerm = input.kp * e;
    const iTerm = input.ki * s[2];
    const dTerm = input.kd * dFilterN * (e - s[3]);
    const uUnsat = pTerm + iTerm + dTerm;
    const u = enableSat ? Math.max(-uMax, Math.min(uMax, uUnsat)) : uUnsat;
    const saturated = enableSat && Math.abs(uUnsat) > uMax + 1e-9;
    const dist =
      input.disturbanceTimeS != null && t >= input.disturbanceTimeS
        ? (input.disturbanceAmplitude ?? -0.6)
        : 0;
    return { e, pTerm, iTerm, dTerm, uUnsat, u, saturated, uPlant: u + dist };
  };

  const deriv = (t: number, s: readonly number[]): number[] => {
    const { e, uUnsat, saturated, uPlant } = computeControl(t, s);
    let dx1 = 0;
    let dx2 = 0;

    if (input.plantId === 'first_order') {
      dx1 = -s[0] + uPlant;
    } else if (input.plantId === 'second_order') {
      dx1 = s[1];
      dx2 = -0.8 * s[1] - s[0] + uPlant;
    } else if (input.plantId === 'double_integrator') {
      dx1 = s[1];
      dx2 = uPlant;
    } else {
      // unstable: 1 / (s^2 - 1)
      dx1 = s[1];
      dx2 = s[0] + uPlant;
    }

    // Conditional integration anti-windup: freeze integral if saturated and error pushes deeper
    let dInt = e;
    if (enableAntiWindup && saturated && Math.sign(e) === Math.sign(uUnsat)) {
      dInt = 0;
    }

    const dXd = dFilterN * (e - s[3]);
    return [dx1, dx2, dInt, dXd];
  };

  const samples: PidSample[] = [];
  let maxY = -Infinity;
  let iae = 0;
  let satCount = 0;
  let diverged = false;

  // Record at ~240 display points max for crisp fast plotting
  const recordStride = Math.max(1, Math.floor(steps / 240));

  for (let k = 0; k <= steps; k += 1) {
    const t = k * dt;
    const ctrl = computeControl(t, state);
    const y = state[0];

    if (!Number.isFinite(y) || Math.abs(y) > 50) {
      diverged = true;
      break;
    }

    if (y > maxY) maxY = y;
    iae += Math.abs(ctrl.e) * dt;
    if (ctrl.saturated) satCount += 1;

    if (k % recordStride === 0 || k === steps) {
      samples.push({
        t,
        r: setpoint,
        y,
        u: ctrl.u,
        uUnsat: ctrl.uUnsat,
        pTerm: ctrl.pTerm,
        iTerm: ctrl.iTerm,
        dTerm: ctrl.dTerm,
        saturated: ctrl.saturated,
      });
    }

    if (k < steps) {
      state = rk4Step(deriv, t, state, dt);
    }
  }

  const finalY = samples.length > 0 ? samples[samples.length - 1].y : 0;
  const overshootPct =
    !diverged && setpoint > 0 ? Math.max(0, ((maxY - setpoint) / setpoint) * 100) : 0;
  const steadyStateError = Math.abs(setpoint - finalY);

  let settlingTime2PctS: number | null = null;
  if (!diverged && samples.length > 0 && Math.abs(finalY - setpoint) <= 0.05 * Math.abs(setpoint)) {
    let lastOut = 0;
    for (const pt of samples) {
      if (Math.abs(pt.y - setpoint) > 0.02 * Math.abs(setpoint)) {
        lastOut = pt.t;
      }
    }
    settlingTime2PctS = lastOut;
  }

  return {
    samples,
    overshootPct,
    steadyStateError,
    settlingTime2PctS,
    iae,
    saturatedFractionPct: (satCount / Math.max(1, steps + 1)) * 100,
    diverged,
  };
}
