import { rk4Step } from '../core/ode';

export interface LongitudinalSample {
  timeS: number;
  deltaUMs: number;
  deltaAlphaDeg: number;
  pitchRateDegS: number;
  deltaThetaDeg: number;
  deltaAltM: number;
}

export interface LongitudinalResult {
  staticMarginFrac: number;
  xCgFrac: number;
  xNpFrac: number;
  u0Ms: number;
  shortPeriodWnRadS: number;
  shortPeriodZeta: number;
  shortPeriodFreqHz: number;
  phugoidWnRadS: number;
  phugoidPeriodS: number;
  phugoidZeta: number;
  isStaticallyStable: boolean;
  shortPeriodSamples: LongitudinalSample[];
  phugoidSamples: LongitudinalSample[];
}

/**
 * Solves linearized 4-state longitudinal aircraft stability (u, alpha, q, theta)
 * exposing Static Margin, Short-Period oscillation, Phugoid mode, or pitch divergence.
 */
export function solveLongitudinalStability(
  xCgFrac: number,
  xNpFrac: number,
  u0Ms: number,
  tailDampingScale: number,
  lOverD: number,
  elevatorPulseDeg: number,
): LongitudinalResult {
  const staticMarginFrac = xNpFrac - xCgFrac;
  const safeU0 = Math.max(30, Math.min(250, u0Ms));
  const safeLD = Math.max(6, Math.min(25, lOverD));
  const isStaticallyStable = staticMarginFrac > 0.002;

  // Approximate physical short-period & Lanchester phugoid eigenvalues
  // m_alpha ~ -(u0/40)^2 * 18 * SM * 5, scaled cleanly across transport/GA speeds
  const uScale = safeU0 / 80;
  const kStiff = 95 * staticMarginFrac * uScale * uScale;
  const mQ = -1.65 * tailDampingScale * uScale; // pitch damping
  const zAlphaOverU = -1.15 * uScale; // heave damping

  // Effective 2x2 short-period polynomial: s^2 + (-zAlphaOverU - mQ)s + (zAlphaOverU*mQ - kStiff)
  // Note: for SM > 0, kStiff > 0 -> restoring pitch stiffness (-M_alpha > 0 -> omega_sp^2 ~ kStiff + zAlphaOverU*mQ)
  const omegaSpSq = kStiff + zAlphaOverU * mQ;
  const shortPeriodWnRadS = omegaSpSq > 0 ? Math.sqrt(omegaSpSq) : 0;
  const twoZetaWn = -(zAlphaOverU + mQ);
  const shortPeriodZeta = shortPeriodWnRadS > 1e-4 ? twoZetaWn / (2 * shortPeriodWnRadS) : 0;
  const shortPeriodFreqHz = shortPeriodWnRadS / (2 * Math.PI);

  // Phugoid Lanchester classic parameters: wn_ph = sqrt(2)*g / U0, zeta_ph = 1 / (sqrt(2) * L/D)
  const g = 9.80665;
  const phugoidWnRadS = (Math.SQRT2 * g) / safeU0;
  const phugoidPeriodS = (2 * Math.PI) / phugoidWnRadS;
  const phugoidZeta = 1 / (Math.SQRT2 * safeLD);

  // Coupled 4-state ODE: state = [du (m/s), dAlpha (rad), q (rad/s), dTheta (rad)]
  const xU = -g / (safeU0 * safeLD); // speed drag damping
  const xAlpha = (g / safeU0) * 0.25; // gravity - drag perturbation coupling
  const zU = -(2 * g) / safeU0; // speed lift perturbation -> vertical acceleration

  const deriv = (t: number, s: readonly number[]): number[] => {
    const [du, dAlpha, q, dTheta] = s;
    // Brief elevator doublet/pulse during first 0.35 s
    const deRad = t <= 0.35 ? (elevatorPulseDeg * Math.PI) / 180 : 0;
    const mDe = -6.5 * uScale * uScale;

    const ddu = xU * safeU0 * (du / safeU0) + xAlpha * safeU0 * dAlpha - g * dTheta;
    const ddAlpha = (zU / safeU0) * du + zAlphaOverU * dAlpha + q;
    const dq = -kStiff * dAlpha + mQ * q + mDe * deRad;
    const ddTheta = q;

    return [ddu, ddAlpha, dq, ddTheta];
  };

  // Run short-period simulation (0 to 6 s at dt = 0.02 s)
  const runSim = (tMax: number, dt: number, sampleStride: number): LongitudinalSample[] => {
    let state = [0, 0, 0, 0];
    let altM = 0;
    const samples: LongitudinalSample[] = [];
    const totalSteps = Math.round(tMax / dt);

    for (let step = 0; step <= totalSteps; step++) {
      const t = step * dt;
      if (step % sampleStride === 0) {
        samples.push({
          timeS: t,
          deltaUMs: state[0],
          deltaAlphaDeg: (state[1] * 180) / Math.PI,
          pitchRateDegS: (state[2] * 180) / Math.PI,
          deltaThetaDeg: (state[3] * 180) / Math.PI,
          deltaAltM: altM,
        });
      }
      // Integrate climb velocity w_h = U0 * (theta - alpha)
      const climbRate = safeU0 * (state[3] - state[1]);
      altM += climbRate * dt;
      // Clamp unstable divergence at realistic display magnitude
      state = rk4Step(deriv, t, state, dt).map((v) => Math.max(-60, Math.min(60, v)));
    }
    return samples;
  };

  const shortPeriodSamples = runSim(6.0, 0.02, 2);
  const phugoidSamples = runSim(80.0, 0.05, 8);

  return {
    staticMarginFrac,
    xCgFrac,
    xNpFrac,
    u0Ms: safeU0,
    shortPeriodWnRadS,
    shortPeriodZeta,
    shortPeriodFreqHz,
    phugoidWnRadS,
    phugoidPeriodS,
    phugoidZeta,
    isStaticallyStable,
    shortPeriodSamples,
    phugoidSamples,
  };
}
