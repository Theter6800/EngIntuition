/**
 * Pure TypeScript compressible gas dynamics relations (calorically perfect ideal gas).
 * Zero React or DOM dependencies.
 */

import { GAMMA_AIR, P_STD, R_AIR_SPECIFIC, T_STD } from '../core/constants';

export type FlowRegimeId =
  'incompressible' | 'subsonic' | 'transonic' | 'supersonic' | 'hypersonic';

export interface FlowRegimeInfo {
  id: FlowRegimeId;
  label: string;
  description: string;
}

export interface GasPreset {
  id: 'air' | 'mars-co2' | 'helium' | 'combustion';
  label: string;
  gamma: number;
  R: number;
  molecularWeight: number;
}

export const GAS_PRESETS: Record<GasPreset['id'], GasPreset> = {
  air: {
    id: 'air',
    label: 'Dry Air (N₂/O₂)',
    gamma: GAMMA_AIR,
    R: R_AIR_SPECIFIC,
    molecularWeight: 28.9647,
  },
  'mars-co2': {
    id: 'mars-co2',
    label: 'Mars Atmosphere (CO₂)',
    gamma: 1.29,
    R: 188.92,
    molecularWeight: 44.01,
  },
  helium: {
    id: 'helium',
    label: 'Helium (He)',
    gamma: 1.667,
    R: 2077.1,
    molecularWeight: 4.0026,
  },
  combustion: {
    id: 'combustion',
    label: 'Rocket Exhaust Gas',
    gamma: 1.25,
    R: 378.0,
    molecularWeight: 22.0,
  },
};

/**
 * Speed of sound in an ideal gas: a = sqrt(gamma * R * T) [m/s].
 */
export function speedOfSound(temperatureK: number, gamma = GAMMA_AIR, R = R_AIR_SPECIFIC): number {
  if (temperatureK <= 0 || gamma <= 1 || R <= 0) {
    throw new Error('speedOfSound requires T > 0 K, gamma > 1, and R > 0');
  }
  return Math.sqrt(gamma * R * temperatureK);
}

/**
 * International Standard Atmosphere (ISA 1976) temperature [K] for altitude in [0, 47] km.
 */
export function isaTemperatureK(altitudeKm: number): number {
  const h = Math.max(0, Math.min(47, altitudeKm));
  if (h <= 11) {
    return T_STD - 6.5 * h;
  }
  if (h <= 20) {
    return 216.65;
  }
  if (h <= 32) {
    return 216.65 + 1.0 * (h - 20);
  }
  return 228.65 + 2.8 * (h - 32);
}

/**
 * International Standard Atmosphere (ISA 1976) static pressure [Pa] for altitude in [0, 47] km.
 */
export function isaPressurePa(altitudeKm: number): number {
  const h = Math.max(0, Math.min(47, altitudeKm));
  const g0 = 9.80665;
  const p11 = P_STD * Math.pow(216.65 / T_STD, g0 / (6.5e-3 * R_AIR_SPECIFIC));
  if (h <= 11) {
    const T = T_STD - 6.5 * h;
    return P_STD * Math.pow(T / T_STD, g0 / (6.5e-3 * R_AIR_SPECIFIC));
  }
  if (h <= 20) {
    return p11 * Math.exp((-g0 * (h - 11) * 1000) / (R_AIR_SPECIFIC * 216.65));
  }
  const p20 = p11 * Math.exp((-g0 * 9000) / (R_AIR_SPECIFIC * 216.65));
  if (h <= 32) {
    const T = 216.65 + (h - 20);
    return p20 * Math.pow(T / 216.65, -g0 / (1.0e-3 * R_AIR_SPECIFIC));
  }
  const p32 = p20 * Math.pow(228.65 / 216.65, -g0 / (1.0e-3 * R_AIR_SPECIFIC));
  const T = 228.65 + 2.8 * (h - 32);
  return p32 * Math.pow(T / 228.65, -g0 / (2.8e-3 * R_AIR_SPECIFIC));
}

export function machNumber(velocityMs: number, acousticSpeedMs: number): number {
  if (acousticSpeedMs <= 0) {
    throw new Error('machNumber requires positive speed of sound');
  }
  return Math.max(0, velocityMs) / acousticSpeedMs;
}

/**
 * Mach angle mu = arcsin(1 / M) in radians for M >= 1; null for subsonic flow.
 */
export function machAngleRad(mach: number): number | null {
  if (mach < 1) return null;
  if (mach === 1) return Math.PI / 2;
  return Math.asin(1 / mach);
}

export function classifyFlowRegime(mach: number): FlowRegimeInfo {
  if (mach < 0.3) {
    return {
      id: 'incompressible',
      label: 'Incompressible Subsonic',
      description: 'Density variations are < ~5%; Bernoulli incompressible model holds closely.',
    };
  }
  if (mach < 0.8) {
    return {
      id: 'subsonic',
      label: 'Compressible Subsonic',
      description: 'Acoustic disturbances propagate ahead of the body; compressibility matters.',
    };
  }
  if (mach < 1.2) {
    return {
      id: 'transonic',
      label: 'Transonic Regime',
      description:
        'Mixed subsonic and supersonic pockets with local shock waves and wave drag rise.',
    };
  }
  if (mach < 5.0) {
    return {
      id: 'supersonic',
      label: 'Supersonic Regime',
      description: 'Disturbances stay inside the Mach cone; oblique and normal shocks form.',
    };
  }
  return {
    id: 'hypersonic',
    label: 'Hypersonic Regime',
    description:
      'Thin shock layers, high thermal energy, and real-gas dissociation effects emerge.',
  };
}

/**
 * Isentropic stagnation-to-static temperature ratio T0 / T.
 */
export function stagnationTemperatureRatio(mach: number, gamma = GAMMA_AIR): number {
  return 1 + 0.5 * (gamma - 1) * mach * mach;
}

/**
 * Isentropic stagnation-to-static pressure ratio P0 / P.
 */
export function stagnationPressureRatio(mach: number, gamma = GAMMA_AIR): number {
  return Math.pow(stagnationTemperatureRatio(mach, gamma), gamma / (gamma - 1));
}

/**
 * Isentropic stagnation-to-static density ratio rho0 / rho.
 */
export function stagnationDensityRatio(mach: number, gamma = GAMMA_AIR): number {
  return Math.pow(stagnationTemperatureRatio(mach, gamma), 1 / (gamma - 1));
}

export interface StagnationAnalysis {
  mach: number;
  T0OverT: number;
  P0OverP: number;
  rho0OverRho: number;
  T0K: number;
  P0Pa: number;
  incompressibleDynamicPressurePa: number;
  compressibleImpactPressurePa: number;
  incompressibleErrorPct: number;
}

export function analyzeStagnation(
  mach: number,
  staticTempK: number,
  staticPressurePa: number,
  gamma = GAMMA_AIR,
): StagnationAnalysis {
  const T0OverT = stagnationTemperatureRatio(mach, gamma);
  const P0OverP = stagnationPressureRatio(mach, gamma);
  const rho0OverRho = stagnationDensityRatio(mach, gamma);

  const T0K = staticTempK * T0OverT;
  const P0Pa = staticPressurePa * P0OverP;

  // q_incomp = 0.5 * rho * V^2 = 0.5 * gamma * P * M^2
  const qIncomp = 0.5 * gamma * staticPressurePa * mach * mach;
  // q_comp = P0 - P (isentropic)
  const qComp = P0Pa - staticPressurePa;
  const incompressibleErrorPct = qComp > 1e-9 ? ((qComp - qIncomp) / qComp) * 100 : 0;

  return {
    mach,
    T0OverT,
    P0OverP,
    rho0OverRho,
    T0K,
    P0Pa,
    incompressibleDynamicPressurePa: qIncomp,
    compressibleImpactPressurePa: qComp,
    incompressibleErrorPct,
  };
}
