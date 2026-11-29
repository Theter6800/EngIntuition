import { BookCheck, CheckCircle2, Code2, ExternalLink, FlaskConical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EXPLAINERS, getSubjectById } from '@/explainers/registry';

const BENCHMARKS = [
  {
    domain: 'Compressible Flow & Gas Dynamics',
    sources: 'NACA Report 1135; John D. Anderson, Modern Compressible Flow',
    invariants:
      'Entropy jump Δs ≥ 0 across shocks, stagnation temperature conservation T₀₂ = T₀₁, mass-flux continuity, and Area–Mach / θ–β–M / ν(M) Brent root inversion to ≤ 10⁻⁸.',
  },
  {
    domain: 'Control Systems',
    sources: 'Katsuhiko Ogata, Modern Control Engineering; Åström & Murray',
    invariants:
      'Closed-form 2nd-order step metrics (Mp, tp, ts), continuous phase unwrapping, analytical GM/PM crossover verification, and Cauchy Z = N + P encirclement checks.',
  },
  {
    domain: 'Rocket Propulsion',
    sources: 'George P. Sutton & Oscar Biblarz, Rocket Propulsion Elements',
    invariants:
      'Thrust decomposition F = ṁVe + (Pe − Pa)Ae, optimal expansion peak at Pe = Pa, and consistent Isp = F / (ṁ g₀).',
  },
  {
    domain: 'Orbital Mechanics',
    sources: 'Bate, Mueller & White, Fundamentals of Astrodynamics; Curtis',
    invariants:
      'Vis-viva specific mechanical energy conservation, angular momentum conservation h = r × v, and Kepler solver convergence across elliptic and hyperbolic conics.',
  },
  {
    domain: 'Mechanical Vibrations',
    sources: 'Singiresu S. Rao, Mechanical Vibrations',
    invariants:
      'Undamped total energy conservation, TR(√2, ζ) = 1 transmissibility pivot, exact symmetric 2-DOF eigenvalues √(k/m) & √(3k/m), and TMD anti-resonance notch.',
  },
  {
    domain: 'Structural Mechanics & Strength of Materials',
    sources: 'Beer, Johnston, DeWolf & Mazurek, Mechanics of Materials',
    invariants:
      'Stress trace invariance σx+σy, zero shear on principal axes, exact PL³/(48EI) & wL⁴/(8EI) deflections, and 1/K² Euler buckling scaling.',
  },
  {
    domain: 'Engineering Mathematics',
    sources: 'Gilbert Strang, Linear Algebra; Erwin Kreyszig, Advanced Engineering Mathematics',
    invariants:
      'Av = λv eigenpair verification, trace/determinant sum-product identities, ~8.95% Wilbraham–Gibbs overshoot, and Dahlquist Euler/RK4 stability boundaries.',
  },
  {
    domain: 'Fluid Mechanics',
    sources: 'Frank M. White, Fluid Mechanics',
    invariants:
      'Blasius 5x/√Re_x thickness, Poiseuille f = 64/Re, Colebrook–White turbulent friction, Bernoulli pressure drop, and water cavitation vapor-pressure check.',
  },
  {
    domain: 'Aerodynamics',
    sources: 'John D. Anderson Jr., Fundamentals of Aerodynamics',
    invariants:
      'Thin-airfoil 2π slope & NACA 2412 α_L=0, Kutta–Joukowsky L′ = ρV∞Γ & TE condition, and Prandtl elliptic e = 1.000 & induced drag scaling.',
  },
  {
    domain: 'Flight Mechanics',
    sources:
      'John D. Anderson Jr., Aircraft Performance and Design; Robert C. Nelson, Flight Stability',
    invariants:
      'D₀ = D_i crossover at V_(L/D)max, 3^(−1/4) minimum-power scaling, V* = V_s√n_max corner velocity, cos(φ) = 1/n, and Lanchester phugoid period.',
  },
  {
    domain: 'Thermodynamics',
    sources: 'Yunus A. Çengel & Michael A. Boles, Thermodynamics; Adrian Bejan',
    invariants:
      'Exact Carnot/Otto/Brayton thermal efficiencies, Gouy–Stodola Ẋ_dest = T₀ Ṡ_gen balance, Curzon–Ahlborn √(T_H T₀) peak, and COP_HP = COP_R + 1.',
  },
  {
    domain: 'Robotics & Engineering Systems',
    sources: 'Kevin M. Lynch & Frank C. Park, Modern Robotics; Dan Simon, Optimal State Estimation',
    invariants:
      'Closed-loop 2-link IK, det(J) = L₁L₂ sin(θ₂) singularities, optimal Kalman covariance contraction, and C² quintic minimum-jerk optimality.',
  },
  {
    domain: 'Heat Transfer & GATE Thermal/Fluid Machines',
    sources: 'F. P. Incropera & D. P. DeWitt; P. K. Nag; C. P. Arora; S. M. Yahya',
    invariants:
      'Critical radius r_c = k/h (cyl) & 2k/h (sph), tanh(mL)/mL fin efficiency, counterflow ε-NTU = UA·LMTD, 1/(N+1) radiation shields, Rankine BWR < 2%, and Euler head u₂V_w2/g.',
  },
  {
    domain: 'GATE Mechanics, TOM, SOM & Machine Design',
    sources: 'S. S. Rattan; V. B. Bhandari (Shigley); J. L. Meriam & L. G. Kraige',
    invariants:
      'Belt exp(μθ) & rolling a = g sinθ/(1+k), Grashof s+l ≤ p+q, Willis planetary speeds, ΔE = Iω²Cs, Lamé thick hoop profile, pure-shear √3 vs 2 yield ratio, and Soderberg/Goodman/Wahl margins.',
  },
  {
    domain: 'Manufacturing, Materials & Industrial OR',
    sources: 'A. Ghosh & A. K. Mallik; W. D. Callister; H. A. Taha',
    invariants:
      'Fe–C Lever Rule mass balance, Merchant resultant circle R²=Fc²+Ft², Chvorinov Sphere>Cyl>Cube freeze, Taylor MMC/LMC fits, LP corner vertices, PERT critical variance, and EOQ/M/M/1 laws.',
  },
];

const VERIFICATION_MATRIX: Record<
  string,
  { kernel: string; domainRange: string; invariant: string }
> = {
  'mach-number-flow-regimes': {
    kernel: 'src/physics/compressible/gasDynamics.ts',
    domainRange: 'V ∈ [30, 2200] m/s, T ∈ [180, 400] K',
    invariant: 'sin(μ) = 1/M for M ≥ 1; null Mach cone for M < 1',
  },
  'speed-of-sound-temperature': {
    kernel: 'src/physics/compressible/gasDynamics.ts',
    domainRange: 'T ∈ [100, 1500] K, h ∈ [0, 47] km (ISA)',
    invariant: 'Sea-level air a = 340.29 m/s; pressure invariance at fixed T',
  },
  'stagnation-temperature-pressure': {
    kernel: 'src/physics/compressible/gasDynamics.ts',
    domainRange: 'M ∈ [0.05, 3.5], γ ∈ [1.2, 1.67]',
    invariant: 'NACA 1135 T₀/T, P₀/P, and Rayleigh Pitot for M > 1',
  },
  'normal-shock-wave': {
    kernel: 'src/physics/compressible/normalShock.ts',
    domainRange: 'M₁ ∈ [0.5, 6.0], γ ∈ [1.2, 1.67]',
    invariant: 'Δs/R > 0, T₀₂ = T₀₁, M₂ < 1 for M₁ > 1; no shock for M₁ ≤ 1',
  },
  'oblique-shock-visualization': {
    kernel: 'src/physics/compressible/obliqueShock.ts',
    domainRange: 'M₁ ∈ [1.1, 6.0], θ ∈ [0°, 45°]',
    invariant: 'Weak/strong Brent roots + θ_max bow detachment flag',
  },
  'prandtl-meyer-expansion-fan': {
    kernel: 'src/physics/compressible/prandtlMeyer.ts',
    domainRange: 'M₁ ∈ [1.0, 4.5], θ ∈ [1°, 45°]',
    invariant: 'ν(2.0) = 26.38°, ν_max = 130.45° (γ=1.4), P₀₂ = P₀₁',
  },
  'choked-flow-mass-flow-rate': {
    kernel: 'src/physics/compressible/isentropic.ts',
    domainRange: 'Pb/P₀ ∈ [0, 1], γ ∈ [1.2, 1.67]',
    invariant: 'Choking threshold P*/P₀ = 0.5283 (γ=1.4); constant ṁ plateau',
  },
  'area-mach-relationship': {
    kernel: 'src/physics/compressible/isentropic.ts',
    domainRange: 'A/A* ∈ [1.0, 6.0]',
    invariant: 'Dual subsonic/supersonic inversion within ≤ 1e-8 residual',
  },
  'convergent-divergent-nozzle': {
    kernel: 'src/physics/compressible/cdNozzle.ts',
    domainRange: 'Ae/At ∈ [1.2, 4.0], Pb/P₀ ∈ [0.02, 1.0]',
    invariant: '1st/2nd/3rd critical transitions + internal shock placement',
  },
  'rocket-thrust-specific-impulse': {
    kernel: 'src/physics/propulsion/rocketThrust.ts',
    domainRange: 'ε ∈ [2, 120], h ∈ [0, 100] km',
    invariant: 'F = ṁVe + (Pe − Pa)Ae; peak CF at Pe = Pa',
  },
  'multistage-rocket-staging': {
    kernel: 'src/physics/propulsion/multistageRocket.ts',
    domainRange: '1–3 stages, m₀ ∈ [50, 3000] t, ε ∈ [0.03, 0.22]',
    invariant: 'Stage dry-mass drop, Δv_SSTO,max = Isp·g₀·ln(1/ε), interior f₁*',
  },
  'second-order-system-response': {
    kernel: 'src/physics/controls/secondOrder.ts',
    domainRange: 'ζ ∈ [0, 2.0], ωn ∈ [0.5, 8.0] rad/s',
    invariant: 'Ogata closed-form step response, Mp, tp, and ts',
  },
  'pid-controller-behavior': {
    kernel: 'src/physics/controls/pid.ts',
    domainRange: '4 plant topologies, RK4 dt = 0.01 s',
    invariant: 'Zero SSE for Ki > 0; anti-windup saturation recovery',
  },
  'bode-plots-stability-margins': {
    kernel: 'src/physics/controls/frequencyResponse.ts',
    domainRange: 'ω ∈ [0.05, 80] rad/s, Td ∈ [0, 0.5] s',
    invariant: 'Continuous phase unwrap; ω_pc = √2, K_crit = 6 benchmark',
  },
  'nyquist-stability-criterion': {
    kernel: 'src/physics/controls/nyquist.ts',
    domainRange: 'Indented D-contour, ε = 0.05 rad/s',
    invariant: 'Cauchy Z = N + P across stable, unstable, and P > 0 plants',
  },
  'orbital-mechanics-visualization': {
    kernel: 'src/physics/orbital/twoBody.ts',
    domainRange: 'Earth/Moon/Mars, Δv ∈ [−2000, +4500] m/s',
    invariant: 'ISS ~7.67 km/s, LEO→GEO Hohmann ~3.94 km/s, h conservation',
  },
  'sdof-free-damped-vibration': {
    kernel: 'src/physics/vibrations/sdofVibration.ts',
    domainRange: 'm ∈ [0.5, 10] kg, k ∈ [10, 200] N/m, c ∈ [0, 45]',
    invariant: 'Energy conservation at c = 0; monotonic decay for c > 0',
  },
  'forced-vibration-resonance': {
    kernel: 'src/physics/vibrations/sdofVibration.ts',
    domainRange: 'r ∈ [0.1, 3.0], ζ ∈ [0.03, 1.0]',
    invariant: 'M(1) = 1/(2ζ), φ(1) = 90°, TR(√2, ζ) = 1.0',
  },
  'two-dof-normal-modes': {
    kernel: 'src/physics/vibrations/twoDofVibration.ts',
    domainRange: 'm₁,m₂, k₁,kc,k₂ ≥ 0',
    invariant: 'Exact 2×2 eigenvalues and TMD notch at √((kc+k₂)/m₂)',
  },
  'mohrs-circle-stress': {
    kernel: 'src/physics/structures/mohrsCircle.ts',
    domainRange: 'σx,σy ∈ [−150, 150], τxy ∈ [−100, 100] MPa',
    invariant: 'Trace invariance σx′+σy′ = σx+σy; zero shear at θp',
  },
  'beam-bending-shear-moment': {
    kernel: 'src/physics/structures/beamBending.ts',
    domainRange: 'L ∈ [1, 10] m, simply supported & cantilever',
    invariant: 'Exact PL³/(48EI) midspan & wL⁴/(8EI) tip deflections',
  },
  'euler-column-buckling': {
    kernel: 'src/physics/structures/columnBuckling.ts',
    domainRange: 'K ∈ {0.5, 0.7, 1.0, 2.0}, Steel / Al / Ti',
    invariant: '1/K² critical load scaling and Johnson–Euler split',
  },
  'eigenvalues-eigenvectors-2d': {
    kernel: 'src/physics/math/eigen2d.ts',
    domainRange: '2×2 real matrices a_ij ∈ [−3, 3]',
    invariant: 'Av = λv, tr = λ₁+λ₂, det = λ₁λ₂, complex rotation ±j',
  },
  'fourier-series-decomposition': {
    kernel: 'src/physics/math/fourierSeries.ts',
    domainRange: 'N ∈ [1, 45] harmonics across 4 waveforms',
    invariant: 'L² triangle convergence and ~8.95% Gibbs overshoot',
  },
  'numerical-ode-stability': {
    kernel: 'src/physics/math/odeStability.ts',
    domainRange: 'λ, ω ∈ [0.5, 5], Δt ∈ [0.05, 1.6] s',
    invariant: 'Euler λΔt ≤ 2 vs RK4 |R(z)| ≤ 1 stability regions',
  },
  'boundary-layer-growth': {
    kernel: 'src/physics/fluids/boundaryLayer.ts',
    domainRange: 'Air/Water/Oil, U∞ ∈ [0.5, 40] m/s',
    invariant: 'Blasius 5x/√Re_x vs turbulent x/Re_x^0.2 jump',
  },
  'pipe-flow-moody': {
    kernel: 'src/physics/fluids/pipeFlow.ts',
    domainRange: 'Re ∈ [500, 10⁷], ε/D ∈ [0, 0.02]',
    invariant: 'Exact f = 64/Re laminar & Colebrook–White smooth/rough',
  },
  'bernoulli-venturi-loss': {
    kernel: 'src/physics/fluids/venturi.ts',
    domainRange: 'D₁, D₂, V₁, P₁, diffuser loss K_L',
    invariant: 'A₁V₁ = A₂V₂, Bernoulli ΔP, and water cavitation P ≤ 2.34 kPa',
  },
  'thin-airfoil-theory': {
    kernel: 'src/physics/aerodynamics/thinAirfoil.ts',
    domainRange: 'NACA 4-digit camber 0–7%, M ∈ [0, 0.7]',
    invariant: '2π lift slope, fixed c/4 AC, NACA 2412 α_L=0 = −2.08°',
  },
  'circulation-kutta-lift': {
    kernel: 'src/physics/aerodynamics/potentialFlow.ts',
    domainRange: 'Cylinder Γ* ∈ [0, 1.4] & Joukowsky airfoil',
    invariant: 'Stagnation coalescence at Γ* = 1 and Kutta TE recovery',
  },
  'finite-wing-lifting-line': {
    kernel: 'src/physics/aerodynamics/liftingLine.ts',
    domainRange: 'AR ∈ [3.5, 18], λ ∈ [0.2, 1.0], washout',
    invariant: 'Elliptic Oswald e = 1.000 & 2π/(1 + 2/AR) lift slope',
  },
  'flight-performance-drag': {
    kernel: 'src/physics/flight/steadyPerformance.ts',
    domainRange: 'V ∈ [45, 230] m/s, h ∈ [0, 10.5] km',
    invariant: 'D₀ = D_i at V_(L/D)max & 3^(−1/4) min-power scaling',
  },
  'flight-vn-envelope': {
    kernel: 'src/physics/flight/vnEnvelope.ts',
    domainRange: 'n ∈ [−3.5, 9.5] g, W/S ∈ [1000, 6000] N/m²',
    invariant: 'V* = V_s√n_max corner speed & cos(φ) = 1/n turn bank',
  },
  'longitudinal-stability-modes': {
    kernel: 'src/physics/flight/longitudinalDynamics.ts',
    domainRange: 'x_cg, x_np ∈ [0.14, 0.46], U₀ ∈ [40, 200] m/s',
    invariant: 'SM = (x_np − x_cg)/c̄ & Lanchester T_ph = 2πU₀/(√2 g)',
  },
  'ideal-gas-cycles': {
    kernel: 'src/physics/thermo/gasCycles.ts',
    domainRange: 'r ∈ [4, 24], T_max ∈ [900, 2200] K, γ ∈ [1.25, 1.66]',
    invariant: 'Exact Carnot, Otto 1−r_v^(1−γ), & Brayton η identities',
  },
  'second-law-exergy': {
    kernel: 'src/physics/thermo/entropyExergy.ts',
    domainRange: 'T_H ∈ [600, 1800] K, ΔT_gap ∈ [25, 900] K',
    invariant: 'Gouy–Stodola Ẋ_dest = T₀ Ṡ_gen & T_w* = √(T_H T₀)',
  },
  'heat-engine-carnot-cop': {
    kernel: 'src/physics/thermo/refrigerationHeatPump.ts',
    domainRange: 'T_C ∈ [−28, 18] °C, T_H ∈ [14, 58] °C',
    invariant: 'First-Law Q̇_H = Q̇_L + Ẇ_in & COP_HP = COP_R + 1',
  },
  'planar-kinematics-jacobian': {
    kernel: 'src/physics/robotics/planarKinematics.ts',
    domainRange: 'L₁, L₂ ∈ [0.4, 1.5] m, Elbow Down/Up',
    invariant: 'FK/IK closure & det(J) = L₁L₂ sin(θ₂) = 0 singularity',
  },
  'kalman-filter-fusion': {
    kernel: 'src/physics/robotics/kalmanFilter.ts',
    domainRange: 'Q ∈ [0.05, 12], σ_meas ∈ [0.3, 6] m, 60 steps',
    invariant: '0 < K < 1, P contraction & RMS noise reduction > 25%',
  },
  'trajectory-planning-kinematics': {
    kernel: 'src/physics/robotics/trajectoryPlanning.ts',
    domainRange: 'Δq ∈ [0.5, 10] m, v_max & a_max bounds',
    invariant: 'Exact C² quintic endpoint smoothness & limit compliance',
  },
  'conduction-critical-radius': {
    kernel: 'src/physics/heatTransfer/conduction.ts',
    domainRange: 'Cylinder & sphere, r₁ ∈ [2, 35] mm, k/h sweep',
    invariant: 'Exact r_c = k/h (cyl) & 2k/h (sph) peak heat rate',
  },
  'fins-lumped-transient': {
    kernel: 'src/physics/heatTransfer/finsAndLumped.ts',
    domainRange: 'Insulated/convective/infinite tip, L ∈ [15, 180] mm',
    invariant: 'tanh(mL)/mL fin efficiency & Bi ≤ 0.1 lumped threshold',
  },
  'heat-exchangers-lmtd-ntu': {
    kernel: 'src/physics/heatTransfer/heatExchangers.ts',
    domainRange: 'Counterflow & parallel, UA ∈ [400, 6000] W/K',
    invariant: 'Q̇ = ε C_min ΔT_max = UA·LMTD exact identity',
  },
  'radiation-shields-view-factor': {
    kernel: 'src/physics/heatTransfer/radiation.ts',
    domainRange: 'N ∈ [0, 6] shields, ε ∈ [0.05, 1.0]',
    invariant: 'Exact 1/(N+1) equal-ε attenuation & Wien λ_max',
  },
  'otto-diesel-dual-comparison': {
    kernel: 'src/physics/thermo/ottoDieselDual.ts',
    domainRange: 'r_v ∈ [6, 18], Same r_v vs. Same P_max constraints',
    invariant: 'Efficiency ranking reversal under GATE constraints',
  },
  'rankine-vapor-power-cycle': {
    kernel: 'src/physics/thermo/rankineVcr.ts',
    domainRange: 'P_boiler ∈ [1, 16] MPa, P_cond ∈ [5, 60] kPa',
    invariant: 'Steam dome interpolation, BWR < 2%, & dryness x₄',
  },
  'vcr-ph-psychrometrics': {
    kernel: 'src/physics/thermo/rankineVcr.ts',
    domainRange: 'T_evap ∈ [−25, 10] °C, subcooling & RH ∈ [20, 95]%',
    invariant: 'Isenthalpic throttle h₄ = h₃ & dew-point saturation',
  },
  'air-compressors-atd': {
    kernel: 'src/physics/thermo/compressors.ts',
    domainRange: 'r_p ∈ [1.5, 12], c ∈ [0, 15]%, n ∈ [1.0, 1.4], 5 compressor types',
    invariant:
      'η_v drops with c while specific work w (kJ/kg) is invariant; Pi = √(P₁P₂); Roots > Vane > Poly',
  },
  'brayton-cycle-modifications': {
    kernel: 'src/physics/thermo/cycleModifications.ts',
    domainRange: 'r_p ∈ [2, 24], T_max ∈ [900, 1800] K, ε_reg ∈ [0.5, 1.0]',
    invariant: 'Regen crossover T₂ = T₄ inversion; reheat/IC alone ↓ η vs ICRR dominance',
  },
  'rankine-cycle-modifications': {
    kernel: 'src/physics/thermo/cycleModifications.ts',
    domainRange: 'P_boiler ∈ [2, 16] MPa, P_int ∈ [0.2, 8] MPa, T_max ∈ [360, 650] °C',
    invariant: 'Reheat ↑ x_exit & w_net; OFWH ↑ T_mean & η_th while w_net/kg boiler drops',
  },
  'hydrostatics-metacentric-stability': {
    kernel: 'src/physics/fluids/hydrostaticsAndMachines.ts',
    domainRange: 'Inclined gates θ ∈ [25°, 90°] & floating barge GM',
    invariant: 'y_cp > ȳ & GM = KB + B²/(12d) − KG stability criterion',
  },
  'turbomachinery-velocity-triangles': {
    kernel: 'src/physics/fluids/hydrostaticsAndMachines.ts',
    domainRange: 'β₂ ∈ [20°, 140°] backward/radial/forward vanes',
    invariant: 'Euler H_e = u₂V_w2/g & degree of reaction R',
  },
  'pump-cavitation-npsh': {
    kernel: 'src/physics/fluids/pumpCavitation.ts',
    domainRange: 'P_tank ∈ [35, 180] kPa, z_s ∈ [−3.5, 8.5] m, T ∈ [10, 95] °C',
    invariant: 'Onset at P_eye,abs ≤ Pv(T); NPSH_A ≥ NPSH_R & Thoma σ > σ_c',
  },
  'friction-belt-wedge': {
    kernel: 'src/physics/mechanics/frictionAndDynamics.ts',
    domainRange: 'μ ∈ [0.05, 0.75], wrap θ ∈ [30°, 360°]',
    invariant: 'Capstan T₁/T₂ = exp(μθ) & slip vs. tip threshold',
  },
  'rolling-icr-impact': {
    kernel: 'src/physics/mechanics/frictionAndDynamics.ts',
    domainRange: 'Sphere/Cylinder/Ring, θ ∈ [10°, 50°], e ∈ [0, 1]',
    invariant: 'a = g sinθ/(1+k) rolling & restitution ΔKE loss',
  },
  'grashof-four-bar': {
    kernel: 'src/physics/tom/linkagesGearsFlywheel.ts',
    domainRange: '4 link lengths L₁–L₄, θ₂ ∈ [0°, 350°]',
    invariant: 'Grashof s+l ≤ p+q & exact loop-closure μ(θ₂)',
  },
  'epicyclic-gear-trains': {
    kernel: 'src/physics/tom/linkagesGearsFlywheel.ts',
    domainRange: 'Ring/Carrier/Sun fixed, Z_s, Z_p, φ ∈ [14.5°, 25°]',
    invariant: 'Z_r = Z_s + 2Z_p, Willis speeds, & non-undercut Z_min',
  },
  'flywheel-gyroscope': {
    kernel: 'src/physics/tom/linkagesGearsFlywheel.ts',
    domainRange: 'N ∈ [100, 1200] rpm, C_s ∈ [0.005, 0.08]',
    invariant: 'Exact cumulative ΔE = Iω²C_s & gyro C = Iωω_p',
  },
  'torsion-pressure-vessels': {
    kernel: 'src/physics/structures/torsionAndFailure.ts',
    domainRange: 'd_i/d_o ∈ [0, 0.94], P_i ∈ [2, 50] MPa',
    invariant: 'Equiv T_e = √(M²+T²) & Lamé σ_θ + σ_r invariance',
  },
  'failure-theories-yield': {
    kernel: 'src/physics/structures/torsionAndFailure.ts',
    domainRange: 'Principal σ₁, σ₂ ∈ [−280, 280] MPa',
    invariant: 'Inscribed Tresca hexagon & pure shear √3 vs 2 ratio',
  },
  'fatigue-soderberg-goodman': {
    kernel: 'src/physics/machineDesign/fatigueAndJoints.ts',
    domainRange: 'σ_m ∈ [0, 350], σ_a ∈ [10, 250] MPa, K_f',
    invariant: 'N_Soderberg < N_Goodman < N_Gerber consistency',
  },
  'eccentric-bolts-springs': {
    kernel: 'src/physics/machineDesign/fatigueAndJoints.ts',
    domainRange: 'e ∈ [0, 260] mm, spring index C ∈ [3.5, 12]',
    invariant: 'Critical TR/BR bolt vector sum & Wahl factor K_W',
  },
  'fe-c-phase-diagram': {
    kernel: 'src/physics/manufacturing/materialsAndCutting.ts',
    domainRange: 'C ∈ [0.05, 4.3] wt%, T ∈ [450, 1500] °C',
    invariant: 'Lever Rule sum = 100% & 0.76% eutectoid 100% pearlite',
  },
  'steel-heat-treatment': {
    kernel: 'src/physics/manufacturing/heatTreatment.ts',
    domainRange: 'C ∈ [0.15, 1.30] wt%, 5 cooling regimes, T_temper ∈ [200, 650] °C',
    invariant: 'Normalised finer pearlite & higher UTS than annealed; Acm vs A1 hyper rule',
  },
  'merchants-cutting-circle': {
    kernel: 'src/physics/manufacturing/materialsAndCutting.ts',
    domainRange: 'α ∈ [−10°, 25°], β ∈ [15°, 40°], V ∈ [30, 180] m/min',
    invariant: 'R² = Fc²+Ft² = F²+N² & Merchant 2φ+β−α = 90°',
  },
  'casting-forming-mechanics': {
    kernel: 'src/physics/manufacturing/castingFormingMetrology.ts',
    domainRange: 'V ∈ [200, 4000] cm³, μ ∈ [0.05, 0.3], R ∈ [100, 350] mm',
    invariant: 'Sphere > Cylinder > Cube t_s & Δh_max = μ²R',
  },
  'metrology-limits-fits': {
    kernel: 'src/physics/manufacturing/castingFormingMetrology.ts',
    domainRange: 'Hole H7 vs. Shaft deviations ∈ [−60, +60] μm',
    invariant: 'Clearance/Transition/Interference & Taylor GO/NO-GO limits',
  },
  'graphical-simplex-lp': {
    kernel: 'src/physics/industrial/operationsResearch.ts',
    domainRange: '2 decision vars, 3 binding/slack resource caps',
    invariant: 'Convex half-plane vertices & alternate-optima slopes',
  },
  'pert-cpm-critical-path': {
    kernel: 'src/physics/industrial/operationsResearch.ts',
    domainRange: '6-activity PERT/CPM DAG with Beta spread',
    invariant: 'TF = 0 critical path & Σσ² normal deadline Z-score',
  },
  'eoq-inventory-queueing': {
    kernel: 'src/physics/industrial/operationsResearch.ts',
    domainRange: 'D, C_o, C_h & Poisson λ/μ < 1 M/M/1 queue',
    invariant: 'Q* = √(2DC₀/C_h) cost equality & L_q = ρ²/(1−ρ)',
  },
  'vector-calculus-fields': {
    kernel: 'src/physics/math/gateMath.ts',
    domainRange: 'Radial, solid spin, free vortex & affine 2D fields',
    invariant: 'Gauss flux, Stokes curl_z & punctured vortex 2πk residue',
  },
  'numerical-methods-gate': {
    kernel: 'src/physics/math/gateMath.ts',
    domainRange: 'x₀ ∈ [−1.8, 2.8], even N ∈ [2, 16] quadrature panels',
    invariant: 'Quadratic NR convergence & 0-error cubic Simpson 1/3',
  },
  'probability-distributions': {
    kernel: 'src/physics/math/gateMath.ts',
    domainRange: 'Normal N(μ, σ²), Poisson(λ), Binomial(n, p)',
    invariant: 'Normal symmetric CDF, Poisson μ = σ², & Binomial moments',
  },
};

export function AboutValidationPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div
        className="flex flex-wrap items-end justify-between gap-4 border-b pb-6"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Mathematical &amp; Physics Validation
          </h1>
          <p
            className="mt-2 max-w-3xl text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            Every EngIntuition visualizer separates pure numerical physics kernels (
            <code>src/physics/</code>) from React rendering components so solvers are unit-tested
            directly against authoritative aerospace and control-theory benchmarks.
          </p>
        </div>
        <Link
          to="/shell-preview"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-sky-500/10"
          style={{ borderColor: 'var(--phys-signal)', color: 'var(--phys-signal)' }}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>Explainer Shell Preview</span>
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div
          className="rounded-xl border p-5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <Code2 className="mb-2 h-5 w-5" style={{ color: 'var(--phys-signal)' }} />
          <h2 className="font-semibold">Zero-UI Pure TypeScript Kernels</h2>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            ESLint enforces zero React or DOM imports inside <code>src/physics/**</code>, keeping
            every solver deterministic, portable, and fast under Vitest.
          </p>
        </div>
        <div
          className="rounded-xl border p-5"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <BookCheck className="mb-2 h-5 w-5" style={{ color: 'var(--phys-expansion)' }} />
          <h2 className="font-semibold">Conservation &amp; Boundary Guards</h2>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Solvers explicitly guard sonic singularities, shock detachment limits, zero damping, and
            parabolic/hyperbolic escape transitions without NaN or Infinity failures.
          </p>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-bold">Canonical Reference Benchmarks</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {BENCHMARKS.map((item) => (
          <div
            key={item.domain}
            className="rounded-xl border p-5"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--phys-expansion)' }} />
              <span>{item.domain}</span>
            </div>
            <p className="mt-1 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              Sources: {item.sources}
            </p>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {item.invariants}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-bold">
        MVP Verification Matrix ({EXPLAINERS.filter((e) => e.status === 'live').length} /{' '}
        {EXPLAINERS.length} Live)
      </h2>
      <div
        className="mt-4 overflow-x-auto rounded-xl border"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr
              className="border-b font-mono uppercase tracking-wider"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              <th className="px-4 py-3"># / Explainer</th>
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Physics Kernel</th>
              <th className="px-4 py-3">Validated Range</th>
              <th className="px-4 py-3">Tested Invariant</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {EXPLAINERS.map((exp) => {
              const subj = getSubjectById(exp.subjectId);
              const meta = VERIFICATION_MATRIX[exp.slug];
              return (
                <tr key={exp.slug} className="hover:bg-slate-500/5">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to={`/explainer/${exp.slug}`}
                      className="inline-flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--phys-signal)' }}
                    >
                      <span>
                        {exp.mvpNumber ? `${exp.mvpNumber}. ` : ''}
                        {exp.title}
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                    {subj?.shortTitle}
                  </td>
                  <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-muted)' }}>
                    {meta?.kernel ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono" style={{ color: 'var(--text-secondary)' }}>
                    {meta?.domainRange ?? '—'}
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>
                    {meta?.invariant ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
