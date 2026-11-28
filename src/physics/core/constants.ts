/**
 * Standard physical and engineering constants in SI units.
 * Pure TypeScript module — zero framework or DOM dependencies.
 */

/** Universal gas constant [J / (mol * K)] */
export const R_UNIVERSAL = 8.314462618;

/** Specific gas constant for dry air [J / (kg * K)] */
export const R_AIR_SPECIFIC = 287.052874;

/** Ratio of specific heats for calorically perfect dry air at 300 K [-] */
export const GAMMA_AIR = 1.4;

/** Standard gravitational acceleration at sea level [m / s^2] */
export const G0 = 9.80665;

/** Standard sea-level atmospheric pressure [Pa] */
export const P_STD = 101325;

/** Standard sea-level atmospheric temperature [K] */
export const T_STD = 288.15;

/** Earth standard gravitational parameter GM [m^3 / s^2] */
export const MU_EARTH = 3.986004418e14;

/** Mean volumetric/equatorial Earth radius for 2-body baseline [m] */
export const R_EARTH = 6_371_000;
