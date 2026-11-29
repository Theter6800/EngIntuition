import { lazy } from 'react';
import type { ExplainerMeta, SubjectId, SubjectMeta } from './types';

const MachFlowRegimesExplainer = lazy(() =>
  import('./compressible/MachFlowRegimesExplainer').then((m) => ({
    default: m.MachFlowRegimesExplainer,
  })),
);
const SpeedOfSoundExplainer = lazy(() =>
  import('./compressible/SpeedOfSoundExplainer').then((m) => ({
    default: m.SpeedOfSoundExplainer,
  })),
);
const StagnationPropertiesExplainer = lazy(() =>
  import('./compressible/StagnationPropertiesExplainer').then((m) => ({
    default: m.StagnationPropertiesExplainer,
  })),
);
const NormalShockExplainer = lazy(() =>
  import('./compressible/NormalShockExplainer').then((m) => ({
    default: m.NormalShockExplainer,
  })),
);
const ObliqueShockExplainer = lazy(() =>
  import('./compressible/ObliqueShockExplainer').then((m) => ({
    default: m.ObliqueShockExplainer,
  })),
);
const PrandtlMeyerExplainer = lazy(() =>
  import('./compressible/PrandtlMeyerExplainer').then((m) => ({
    default: m.PrandtlMeyerExplainer,
  })),
);
const ChokedFlowExplainer = lazy(() =>
  import('./compressible/ChokedFlowExplainer').then((m) => ({
    default: m.ChokedFlowExplainer,
  })),
);
const AreaMachExplainer = lazy(() =>
  import('./compressible/AreaMachExplainer').then((m) => ({
    default: m.AreaMachExplainer,
  })),
);
const CdNozzleExplainer = lazy(() =>
  import('./compressible/CdNozzleExplainer').then((m) => ({
    default: m.CdNozzleExplainer,
  })),
);
const RocketThrustExplainer = lazy(() =>
  import('./propulsion/RocketThrustExplainer').then((m) => ({
    default: m.RocketThrustExplainer,
  })),
);
const MultistageRocketExplainer = lazy(() =>
  import('./propulsion/MultistageRocketExplainer').then((m) => ({
    default: m.MultistageRocketExplainer,
  })),
);
const OrbitalMechanicsExplainer = lazy(() =>
  import('./orbital/OrbitalMechanicsExplainer').then((m) => ({
    default: m.OrbitalMechanicsExplainer,
  })),
);
const SecondOrderExplainer = lazy(() =>
  import('./controls/SecondOrderExplainer').then((m) => ({
    default: m.SecondOrderExplainer,
  })),
);
const PidControllerExplainer = lazy(() =>
  import('./controls/PidControllerExplainer').then((m) => ({
    default: m.PidControllerExplainer,
  })),
);
const BodePlotExplainer = lazy(() =>
  import('./controls/BodePlotExplainer').then((m) => ({
    default: m.BodePlotExplainer,
  })),
);
const NyquistExplainer = lazy(() =>
  import('./controls/NyquistExplainer').then((m) => ({
    default: m.NyquistExplainer,
  })),
);
const SdofFreeVibrationExplainer = lazy(() =>
  import('./vibrations/SdofFreeVibrationExplainer').then((m) => ({
    default: m.SdofFreeVibrationExplainer,
  })),
);
const ForcedResonanceExplainer = lazy(() =>
  import('./vibrations/ForcedResonanceExplainer').then((m) => ({
    default: m.ForcedResonanceExplainer,
  })),
);
const TwoDofModesExplainer = lazy(() =>
  import('./vibrations/TwoDofModesExplainer').then((m) => ({
    default: m.TwoDofModesExplainer,
  })),
);
const MohrsCircleExplainer = lazy(() =>
  import('./structures/MohrsCircleExplainer').then((m) => ({
    default: m.MohrsCircleExplainer,
  })),
);
const BeamBendingExplainer = lazy(() =>
  import('./structures/BeamBendingExplainer').then((m) => ({
    default: m.BeamBendingExplainer,
  })),
);
const ColumnBucklingExplainer = lazy(() =>
  import('./structures/ColumnBucklingExplainer').then((m) => ({
    default: m.ColumnBucklingExplainer,
  })),
);
const EigenvaluesExplainer = lazy(() =>
  import('./math/EigenvaluesExplainer').then((m) => ({
    default: m.EigenvaluesExplainer,
  })),
);
const FourierSeriesExplainer = lazy(() =>
  import('./math/FourierSeriesExplainer').then((m) => ({
    default: m.FourierSeriesExplainer,
  })),
);
const OdeStabilityExplainer = lazy(() =>
  import('./math/OdeStabilityExplainer').then((m) => ({
    default: m.OdeStabilityExplainer,
  })),
);
const BoundaryLayerExplainer = lazy(() =>
  import('./fluids/BoundaryLayerExplainer').then((m) => ({
    default: m.BoundaryLayerExplainer,
  })),
);
const PipeFlowMoodyExplainer = lazy(() =>
  import('./fluids/PipeFlowMoodyExplainer').then((m) => ({
    default: m.PipeFlowMoodyExplainer,
  })),
);
const VenturiLossExplainer = lazy(() =>
  import('./fluids/VenturiLossExplainer').then((m) => ({
    default: m.VenturiLossExplainer,
  })),
);
const ThinAirfoilExplainer = lazy(() =>
  import('./aerodynamics/ThinAirfoilExplainer').then((m) => ({
    default: m.ThinAirfoilExplainer,
  })),
);
const CirculationKuttaExplainer = lazy(() =>
  import('./aerodynamics/CirculationKuttaExplainer').then((m) => ({
    default: m.CirculationKuttaExplainer,
  })),
);
const LiftingLineExplainer = lazy(() =>
  import('./aerodynamics/LiftingLineExplainer').then((m) => ({
    default: m.LiftingLineExplainer,
  })),
);
const SteadyFlightExplainer = lazy(() =>
  import('./flight/SteadyFlightExplainer').then((m) => ({
    default: m.SteadyFlightExplainer,
  })),
);
const VnEnvelopeExplainer = lazy(() =>
  import('./flight/VnEnvelopeExplainer').then((m) => ({
    default: m.VnEnvelopeExplainer,
  })),
);
const LongitudinalStabilityExplainer = lazy(() =>
  import('./flight/LongitudinalStabilityExplainer').then((m) => ({
    default: m.LongitudinalStabilityExplainer,
  })),
);
const GasPowerCyclesExplainer = lazy(() =>
  import('./thermo/GasPowerCyclesExplainer').then((m) => ({
    default: m.GasPowerCyclesExplainer,
  })),
);
const EntropyExergyExplainer = lazy(() =>
  import('./thermo/EntropyExergyExplainer').then((m) => ({
    default: m.EntropyExergyExplainer,
  })),
);
const HeatPumpRefrigerationExplainer = lazy(() =>
  import('./thermo/HeatPumpRefrigerationExplainer').then((m) => ({
    default: m.HeatPumpRefrigerationExplainer,
  })),
);
const PlanarKinematicsExplainer = lazy(() =>
  import('./robotics/PlanarKinematicsExplainer').then((m) => ({
    default: m.PlanarKinematicsExplainer,
  })),
);
const KalmanFilterExplainer = lazy(() =>
  import('./robotics/KalmanFilterExplainer').then((m) => ({
    default: m.KalmanFilterExplainer,
  })),
);
const TrajectoryPlanningExplainer = lazy(() =>
  import('./robotics/TrajectoryPlanningExplainer').then((m) => ({
    default: m.TrajectoryPlanningExplainer,
  })),
);
const ConductionCriticalRadiusExplainer = lazy(() =>
  import('./heatTransfer/ConductionCriticalRadiusExplainer').then((m) => ({
    default: m.ConductionCriticalRadiusExplainer,
  })),
);
const FinsLumpedExplainer = lazy(() =>
  import('./heatTransfer/FinsLumpedExplainer').then((m) => ({
    default: m.FinsLumpedExplainer,
  })),
);
const HeatExchangersLmtdNtuExplainer = lazy(() =>
  import('./heatTransfer/HeatExchangersLmtdNtuExplainer').then((m) => ({
    default: m.HeatExchangersLmtdNtuExplainer,
  })),
);
const RadiationShieldsExplainer = lazy(() =>
  import('./heatTransfer/RadiationShieldsExplainer').then((m) => ({
    default: m.RadiationShieldsExplainer,
  })),
);
const OttoDieselDualExplainer = lazy(() =>
  import('./thermo/OttoDieselDualExplainer').then((m) => ({
    default: m.OttoDieselDualExplainer,
  })),
);
const RankineCycleExplainer = lazy(() =>
  import('./thermo/RankineCycleExplainer').then((m) => ({
    default: m.RankineCycleExplainer,
  })),
);
const VcrPsychrometricsExplainer = lazy(() =>
  import('./thermo/VcrPsychrometricsExplainer').then((m) => ({
    default: m.VcrPsychrometricsExplainer,
  })),
);
const CompressorsAtdExplainer = lazy(() =>
  import('./thermo/CompressorsAtdExplainer').then((m) => ({
    default: m.CompressorsAtdExplainer,
  })),
);
const BraytonModificationsExplainer = lazy(() =>
  import('./thermo/BraytonModificationsExplainer').then((m) => ({
    default: m.BraytonModificationsExplainer,
  })),
);
const RankineModificationsExplainer = lazy(() =>
  import('./thermo/RankineModificationsExplainer').then((m) => ({
    default: m.RankineModificationsExplainer,
  })),
);
const HydrostaticsBuoyancyExplainer = lazy(() =>
  import('./fluids/HydrostaticsBuoyancyExplainer').then((m) => ({
    default: m.HydrostaticsBuoyancyExplainer,
  })),
);
const TurbomachineryTrianglesExplainer = lazy(() =>
  import('./fluids/TurbomachineryTrianglesExplainer').then((m) => ({
    default: m.TurbomachineryTrianglesExplainer,
  })),
);
const PumpCavitationExplainer = lazy(() =>
  import('./fluids/PumpCavitationExplainer').then((m) => ({
    default: m.PumpCavitationExplainer,
  })),
);
const FrictionBeltExplainer = lazy(() =>
  import('./mechanics/FrictionBeltExplainer').then((m) => ({
    default: m.FrictionBeltExplainer,
  })),
);
const RollingImpactExplainer = lazy(() =>
  import('./mechanics/RollingImpactExplainer').then((m) => ({
    default: m.RollingImpactExplainer,
  })),
);
const FourBarGrashofExplainer = lazy(() =>
  import('./tom/FourBarGrashofExplainer').then((m) => ({
    default: m.FourBarGrashofExplainer,
  })),
);
const EpicyclicGearsExplainer = lazy(() =>
  import('./tom/EpicyclicGearsExplainer').then((m) => ({
    default: m.EpicyclicGearsExplainer,
  })),
);
const FlywheelGyroExplainer = lazy(() =>
  import('./tom/FlywheelGyroExplainer').then((m) => ({
    default: m.FlywheelGyroExplainer,
  })),
);
const TorsionVesselsExplainer = lazy(() =>
  import('./structures/TorsionVesselsExplainer').then((m) => ({
    default: m.TorsionVesselsExplainer,
  })),
);
const YieldFailureTheoriesExplainer = lazy(() =>
  import('./structures/YieldFailureTheoriesExplainer').then((m) => ({
    default: m.YieldFailureTheoriesExplainer,
  })),
);
const FatigueDesignExplainer = lazy(() =>
  import('./machineDesign/FatigueDesignExplainer').then((m) => ({
    default: m.FatigueDesignExplainer,
  })),
);
const EccentricBoltsSpringsExplainer = lazy(() =>
  import('./machineDesign/EccentricBoltsSpringsExplainer').then((m) => ({
    default: m.EccentricBoltsSpringsExplainer,
  })),
);
const FeCarbonPhaseExplainer = lazy(() =>
  import('./manufacturing/FeCarbonPhaseExplainer').then((m) => ({
    default: m.FeCarbonPhaseExplainer,
  })),
);
const HeatTreatmentExplainer = lazy(() =>
  import('./manufacturing/HeatTreatmentExplainer').then((m) => ({
    default: m.HeatTreatmentExplainer,
  })),
);
const MerchantsCircleExplainer = lazy(() =>
  import('./manufacturing/MerchantsCircleExplainer').then((m) => ({
    default: m.MerchantsCircleExplainer,
  })),
);
const CastingRollingExplainer = lazy(() =>
  import('./manufacturing/CastingRollingExplainer').then((m) => ({
    default: m.CastingRollingExplainer,
  })),
);
const MetrologyFitsExplainer = lazy(() =>
  import('./manufacturing/MetrologyFitsExplainer').then((m) => ({
    default: m.MetrologyFitsExplainer,
  })),
);
const GraphicalLpExplainer = lazy(() =>
  import('./industrial/GraphicalLpExplainer').then((m) => ({
    default: m.GraphicalLpExplainer,
  })),
);
const PertCpmExplainer = lazy(() =>
  import('./industrial/PertCpmExplainer').then((m) => ({
    default: m.PertCpmExplainer,
  })),
);
const EoqQueueingExplainer = lazy(() =>
  import('./industrial/EoqQueueingExplainer').then((m) => ({
    default: m.EoqQueueingExplainer,
  })),
);
const VectorCalculusExplainer = lazy(() =>
  import('./math/VectorCalculusExplainer').then((m) => ({
    default: m.VectorCalculusExplainer,
  })),
);
const NumericalMethodsExplainer = lazy(() =>
  import('./math/NumericalMethodsExplainer').then((m) => ({
    default: m.NumericalMethodsExplainer,
  })),
);
const ProbabilityDistributionsExplainer = lazy(() =>
  import('./math/ProbabilityDistributionsExplainer').then((m) => ({
    default: m.ProbabilityDistributionsExplainer,
  })),
);

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 'engineering-math',
    order: 1,
    title: 'Engineering Mathematics',
    shortTitle: 'Eng. Math',
    description:
      'Linear algebra, eigenvalues, Laplace & Fourier transforms, differential equations, and numerical methods.',
    accentColorVar: 'var(--phys-theory)',
    hasMvpExplainers: true,
  },
  {
    id: 'structural-mechanics',
    order: 2,
    title: 'Structural Mechanics & Strength of Materials',
    shortTitle: 'Structures',
    description:
      'Mohr’s circle, beam bending, torsion, buckling instabilities, pressure vessels, and yield failure theories.',
    accentColorVar: 'var(--phys-shock)',
    hasMvpExplainers: true,
  },
  {
    id: 'engineering-mechanics',
    order: 14,
    title: 'Engineering Mechanics',
    shortTitle: 'Mechanics',
    description:
      'Capstan belt & block slip/tip friction, rolling without slipping, ICR kinematics, and restitution impacts.',
    accentColorVar: 'var(--phys-signal)',
    hasMvpExplainers: true,
  },
  {
    id: 'theory-of-machines',
    order: 15,
    title: 'Theory of Machines',
    shortTitle: 'TOM / Mechanisms',
    description:
      'Grashof 4-bar linkages, epicyclic planetary gear trains, flywheel ΔE diagrams, and gyroscopic couples.',
    accentColorVar: 'var(--phys-expansion)',
    hasMvpExplainers: true,
  },
  {
    id: 'machine-design',
    order: 16,
    title: 'Machine Design',
    shortTitle: 'Machine Design',
    description:
      'Fatigue endurance design (Soderberg/Goodman/Gerber), eccentric bolted joints, and helical spring Wahl stress.',
    accentColorVar: 'var(--phys-critical)',
    hasMvpExplainers: true,
  },
  {
    id: 'manufacturing-materials',
    order: 17,
    title: 'Manufacturing & Engineering Materials',
    shortTitle: 'Manufacturing',
    description:
      'Fe–Fe₃C Lever Rule, Merchant’s cutting circle & Taylor tool life, Chvorinov casting, rolling, and metrology fits.',
    accentColorVar: 'var(--phys-shock)',
    hasMvpExplainers: true,
  },
  {
    id: 'industrial-engineering',
    order: 18,
    title: 'Industrial Engineering & OR',
    shortTitle: 'Industrial / OR',
    description:
      'Graphical LP simplex corners, PERT/CPM critical paths, Harris EOQ inventory optimization, and M/M/1 queues.',
    accentColorVar: 'var(--phys-theory)',
    hasMvpExplainers: true,
  },
  {
    id: 'mechanical-vibrations',
    order: 3,
    title: 'Mechanical Vibrations',
    shortTitle: 'Vibrations',
    description:
      'Free & forced SDOF/MDOF oscillators, resonance, mode shapes, frequency response, and vibration isolation.',
    accentColorVar: 'var(--phys-signal)',
    hasMvpExplainers: true,
  },
  {
    id: 'fluid-mechanics',
    order: 4,
    title: 'Fluid Mechanics',
    shortTitle: 'Fluids',
    description:
      'Boundary layers, Reynolds transport, Bernoulli vs. Navier–Stokes, pipe losses, and vorticity dynamics.',
    accentColorVar: 'var(--phys-signal)',
    hasMvpExplainers: true,
  },
  {
    id: 'aerodynamics',
    order: 5,
    title: 'Aerodynamics',
    shortTitle: 'Aerodynamics',
    description:
      'Thin airfoil theory, circulation & Kutta condition, induced drag, lifting-line, and sweep effects.',
    accentColorVar: 'var(--phys-expansion)',
    hasMvpExplainers: true,
  },
  {
    id: 'compressible-flow',
    order: 6,
    title: 'Compressible Flow & Gas Dynamics',
    shortTitle: 'Compressible Flow',
    description:
      'Mach waves, isentropic stagnation, normal & oblique shocks, Prandtl–Meyer fans, and CD nozzle regimes.',
    accentColorVar: 'var(--phys-shock)',
    hasMvpExplainers: true,
  },
  {
    id: 'control-systems',
    order: 7,
    title: 'Control Systems',
    shortTitle: 'Controls',
    description:
      'Pole-zero geometry, second-order damping, PID tuning & anti-windup, Bode margins, and Nyquist stability.',
    accentColorVar: 'var(--phys-signal)',
    hasMvpExplainers: true,
  },
  {
    id: 'flight-mechanics',
    order: 8,
    title: 'Flight Mechanics',
    shortTitle: 'Flight Mech.',
    description:
      'Longitudinal static stability, phugoid & short-period modes, V-n diagrams, and turn performance.',
    accentColorVar: 'var(--phys-expansion)',
    hasMvpExplainers: true,
  },
  {
    id: 'rocket-propulsion',
    order: 9,
    title: 'Rocket Propulsion',
    shortTitle: 'Propulsion',
    description:
      'Nozzle thrust equations, specific impulse, characteristic velocity, altitude compensation, and staging.',
    accentColorVar: 'var(--phys-critical)',
    hasMvpExplainers: true,
  },
  {
    id: 'orbital-mechanics',
    order: 10,
    title: 'Orbital Mechanics',
    shortTitle: 'Orbital Mech.',
    description:
      'Two-body Keplerian trajectories, vis-viva energy, Hohmann transfers, plane changes, and escape burns.',
    accentColorVar: 'var(--phys-theory)',
    hasMvpExplainers: true,
  },
  {
    id: 'thermodynamics',
    order: 11,
    title: 'Thermodynamics',
    shortTitle: 'Thermo',
    description:
      'Carnot, Otto, Diesel, Dual, Brayton & Rankine cycles, VCR refrigeration, entropy, and exergy destruction.',
    accentColorVar: 'var(--phys-shock)',
    hasMvpExplainers: true,
  },
  {
    id: 'heat-transfer',
    order: 12,
    title: 'Heat Transfer',
    shortTitle: 'Heat Transfer',
    description:
      'Critical radius of insulation, fins & Biot lumped cooling, LMTD / ε-NTU heat exchangers, and radiation shields.',
    accentColorVar: 'var(--phys-critical)',
    hasMvpExplainers: true,
  },
  {
    id: 'robotics-systems',
    order: 13,
    title: 'Robotics & Engineering Systems',
    shortTitle: 'Robotics',
    description:
      'Forward/inverse kinematics, Jacobians, state estimation (Kalman filters), and trajectory planning.',
    accentColorVar: 'var(--phys-expansion)',
    hasMvpExplainers: true,
  },
];

const GATE_ME_SLUGS = new Set([
  'eigenvalues-eigenvectors-2d',
  'fourier-series-decomposition',
  'numerical-ode-stability',
  'mohrs-circle-stress',
  'beam-bending-shear-moment',
  'euler-column-buckling',
  'sdof-free-damped-vibration',
  'forced-vibration-resonance',
  'two-dof-normal-modes',
  'boundary-layer-growth',
  'pipe-flow-moody',
  'bernoulli-venturi-loss',
  'hydrostatics-metacentric-stability',
  'turbomachinery-velocity-triangles',
  'pump-cavitation-npsh',
  'stagnation-temperature-pressure',
  'normal-shock-wave',
  'convergent-divergent-nozzle',
  'ideal-gas-cycles',
  'second-law-exergy',
  'heat-engine-carnot-cop',
  'otto-diesel-dual-comparison',
  'rankine-vapor-power-cycle',
  'vcr-ph-psychrometrics',
  'air-compressors-atd',
  'brayton-cycle-modifications',
  'rankine-cycle-modifications',
  'conduction-critical-radius',
  'fins-lumped-transient',
  'heat-exchangers-lmtd-ntu',
  'radiation-shields-view-factor',
  'friction-belt-wedge',
  'rolling-icr-impact',
  'grashof-four-bar',
  'epicyclic-gear-trains',
  'flywheel-gyroscope',
  'torsion-pressure-vessels',
  'failure-theories-yield',
  'fatigue-soderberg-goodman',
  'eccentric-bolts-springs',
  'fe-c-phase-diagram',
  'steel-heat-treatment',
  'merchants-cutting-circle',
  'casting-forming-mechanics',
  'metrology-limits-fits',
  'graphical-simplex-lp',
  'pert-cpm-critical-path',
  'eoq-inventory-queueing',
  'vector-calculus-fields',
  'numerical-methods-gate',
  'probability-distributions',
]);

const EXPLAINERS_RAW: ExplainerMeta[] = [
  {
    slug: 'mach-number-flow-regimes',
    mvpNumber: 1,
    subjectId: 'compressible-flow',
    title: 'Mach Number & Flow Regimes',
    tagline:
      'Watch acoustic wavefronts compress into a Mach cone as a moving body breaks the sound barrier.',
    status: 'live',
    plannedPhase: 2,
    difficulty: 'foundational',
    keyEquations: ['M = \\frac{V}{a}', '\\sin\\mu = \\frac{1}{M}'],
    tags: ['Mach cone', 'transonic', 'supersonic', 'acoustic waves'],
    component: MachFlowRegimesExplainer,
  },
  {
    slug: 'speed-of-sound-temperature',
    mvpNumber: 2,
    subjectId: 'compressible-flow',
    title: 'Speed of Sound vs. Temperature',
    tagline:
      'Explore why acoustic speed in an ideal gas depends on temperature and molecular weight, not pressure.',
    status: 'live',
    plannedPhase: 2,
    difficulty: 'foundational',
    keyEquations: ['a = \\sqrt{\\gamma R T}'],
    tags: ['ideal gas', 'altitude', 'acoustics', 'thermodynamics'],
    component: SpeedOfSoundExplainer,
  },
  {
    slug: 'stagnation-temperature-pressure',
    mvpNumber: 3,
    subjectId: 'compressible-flow',
    title: 'Stagnation Temperature & Pressure',
    tagline:
      'Compare exact compressible deceleration with the incompressible Pitot approximation across Mach regimes.',
    status: 'live',
    plannedPhase: 2,
    difficulty: 'foundational',
    keyEquations: [
      '\\frac{T_0}{T} = 1 + \\frac{\\gamma - 1}{2}M^2',
      '\\frac{P_0}{P} = \\left(1 + \\frac{\\gamma - 1}{2}M^2\\right)^{\\frac{\\gamma}{\\gamma-1}}',
    ],
    tags: ['isentropic', 'Pitot tube', 'total pressure', 'compressibility error'],
    component: StagnationPropertiesExplainer,
  },
  {
    slug: 'normal-shock-wave',
    mvpNumber: 4,
    subjectId: 'compressible-flow',
    title: 'Normal Shock Wave Calculator',
    tagline:
      'Visualize instantaneous Rankine–Hugoniot jumps in pressure, density, temperature, and entropy loss.',
    status: 'live',
    plannedPhase: 2,
    difficulty: 'intermediate',
    keyEquations: [
      'M_2^2 = \\frac{1 + \\frac{\\gamma-1}{2}M_1^2}{\\gamma M_1^2 - \\frac{\\gamma-1}{2}}',
      '\\Delta s = c_p\\ln\\frac{T_2}{T_1} - R\\ln\\frac{P_2}{P_1} \\ge 0',
    ],
    tags: ['Rankine-Hugoniot', 'entropy', 'total pressure loss', 'Rayleigh Pitot'],
    component: NormalShockExplainer,
  },
  {
    slug: 'oblique-shock-visualization',
    mvpNumber: 5,
    subjectId: 'compressible-flow',
    title: 'Oblique Shock Visualization',
    tagline:
      'Manipulate wedge deflection and Mach number on a live θ-β-M polar from weak shock to bow detachment.',
    status: 'live',
    plannedPhase: 3,
    difficulty: 'intermediate',
    keyEquations: [
      '\\tan\\theta = 2\\cot\\beta \\frac{M_1^2\\sin^2\\beta - 1}{M_1^2(\\gamma + \\cos 2\\beta) + 2}',
    ],
    tags: ['theta-beta-M', 'weak shock', 'strong shock', 'detachment'],
    component: ObliqueShockExplainer,
  },
  {
    slug: 'prandtl-meyer-expansion-fan',
    mvpNumber: 6,
    subjectId: 'compressible-flow',
    title: 'Prandtl–Meyer Expansion Fan',
    tagline:
      'See how supersonic flow accelerates smoothly and isentropically around a convex corner through Mach rays.',
    status: 'live',
    plannedPhase: 3,
    difficulty: 'intermediate',
    keyEquations: [
      '\\nu(M) = \\sqrt{\\frac{\\gamma+1}{\\gamma-1}}\\arctan\\sqrt{\\frac{\\gamma-1}{\\gamma+1}(M^2-1)} - \\arctan\\sqrt{M^2-1}',
    ],
    tags: ['expansion fan', 'Mach waves', 'isentropic turning'],
    component: PrandtlMeyerExplainer,
  },
  {
    slug: 'choked-flow-mass-flow-rate',
    mvpNumber: 7,
    subjectId: 'compressible-flow',
    title: 'Choked Flow & Mass Flow Rate',
    tagline:
      'Drop back pressure and discover why mass flow saturates once the throat reaches sonic velocity.',
    status: 'live',
    plannedPhase: 3,
    difficulty: 'intermediate',
    keyEquations: [
      '\\dot{m}_{\\max} = \\frac{P_0 A^*}{\\sqrt{T_0}}\\sqrt{\\frac{\\gamma}{R}}\\left(\\frac{2}{\\gamma+1}\\right)^{\\frac{\\gamma+1}{2(\\gamma-1)}}',
    ],
    tags: ['sonic throat', 'choking', 'critical pressure ratio'],
    component: ChokedFlowExplainer,
  },
  {
    slug: 'area-mach-relationship',
    mvpNumber: 8,
    subjectId: 'compressible-flow',
    title: 'Area–Mach Number Relationship',
    tagline:
      'Understand why every nozzle area ratio A/A* admits both a subsonic and a supersonic Mach branch.',
    status: 'live',
    plannedPhase: 3,
    difficulty: 'intermediate',
    keyEquations: [
      '\\left(\\frac{A}{A^*}\\right)^2 = \\frac{1}{M^2}\\left[\\frac{2}{\\gamma+1}\\left(1 + \\frac{\\gamma-1}{2}M^2\\right)\\right]^{\\frac{\\gamma+1}{\\gamma-1}}',
    ],
    tags: ['de Laval', 'dual branch', 'quasi-1D flow'],
    component: AreaMachExplainer,
  },
  {
    slug: 'convergent-divergent-nozzle',
    mvpNumber: 9,
    subjectId: 'compressible-flow',
    title: 'Convergent–Divergent Nozzle Expansion',
    tagline:
      'Sweep back pressure through subsonic venturi, internal normal shock, overexpanded, design, and underexpanded plumes.',
    status: 'live',
    plannedPhase: 3,
    difficulty: 'advanced',
    keyEquations: ['\\frac{dA}{A} = (M^2 - 1)\\frac{dV}{V}'],
    tags: ['de Laval nozzle', 'shock diamonds', 'back pressure', 'overexpanded'],
    component: CdNozzleExplainer,
  },
  {
    slug: 'rocket-thrust-specific-impulse',
    mvpNumber: 10,
    subjectId: 'rocket-propulsion',
    title: 'Rocket Thrust & Specific Impulse',
    tagline:
      'Balance momentum thrust and pressure thrust from sea level to vacuum across expansion ratios.',
    status: 'live',
    plannedPhase: 4,
    difficulty: 'intermediate',
    keyEquations: ['F = \\dot{m}V_e + (P_e - P_a)A_e', 'I_{sp} = \\frac{F}{\\dot{m}g_0}'],
    tags: ['Isp', 'thrust coefficient', 'c-star', 'altitude compensation'],
    component: RocketThrustExplainer,
  },
  {
    slug: 'multistage-rocket-staging',
    subjectId: 'rocket-propulsion',
    title: 'Multistage Rocket Staging & Tsiolkovsky Equation',
    tagline:
      'Shed empty booster casings mid-flight to compound mass ratios and break past SSTO orbital velocity limits.',
    status: 'live',
    plannedPhase: 4,
    difficulty: 'intermediate',
    keyEquations: [
      '\\Delta v_{\\text{total}} = \\sum_{k=1}^{N} I_{\\text{sp},k} g_0 \\ln\\left(\\frac{m_{0,k}}{m_{f,k}}\\right)',
      '\\Delta v_{\\text{SSTO,max}} = I_{\\text{sp}} g_0 \\ln\\!\\left(\\frac{1}{\\varepsilon}\\right)',
    ],
    tags: ['Tsiolkovsky', 'staging', 'mass ratio', 'delta-v', 'SSTO', 'LEO'],
    component: MultistageRocketExplainer,
  },
  {
    slug: 'second-order-system-response',
    mvpNumber: 11,
    subjectId: 'control-systems',
    title: 'Second-Order System Response & Damping',
    tagline:
      'Drag poles directly in the s-plane and watch damping ratio reshape overshoot and physical spring motion.',
    status: 'live',
    plannedPhase: 5,
    difficulty: 'foundational',
    keyEquations: [
      'G(s) = \\frac{\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}',
      'M_p = e^{-\\pi\\zeta / \\sqrt{1 - \\zeta^2}}',
    ],
    tags: ['s-plane', 'damping ratio', 'natural frequency', 'step response'],
    component: SecondOrderExplainer,
  },
  {
    slug: 'pid-controller-behavior',
    mvpNumber: 12,
    subjectId: 'control-systems',
    title: 'PID Controller Behavior',
    tagline:
      'Tune P, I, and D gains live—then break the ideal assumption with actuator saturation and integral windup.',
    status: 'live',
    plannedPhase: 5,
    difficulty: 'intermediate',
    keyEquations: ['u(t) = K_p e(t) + K_i \\int_0^t e(\\tau)\\,d\\tau + K_d \\frac{de}{dt}'],
    tags: ['PID', 'anti-windup', 'saturation', 'disturbance rejection'],
    component: PidControllerExplainer,
  },
  {
    slug: 'bode-plots-stability-margins',
    mvpNumber: 13,
    subjectId: 'control-systems',
    title: 'Bode Plots & Stability Margins',
    tagline:
      'Place poles, zeros, and pure time delays to see gain and phase margins shrink toward instability.',
    status: 'live',
    plannedPhase: 5,
    difficulty: 'intermediate',
    keyEquations: [
      '\\text{GM} = \\frac{1}{|L(j\\omega_{pc})|}',
      '\\text{PM} = 180^\\circ + \\angle L(j\\omega_{gc})',
    ],
    tags: ['frequency response', 'gain margin', 'phase margin', 'time delay'],
    component: BodePlotExplainer,
  },
  {
    slug: 'nyquist-stability-criterion',
    mvpNumber: 14,
    subjectId: 'control-systems',
    title: 'Nyquist Stability Criterion',
    tagline:
      'Trace the s-plane D-contour into the G(s)-plane and verify closed-loop stability via Z = N + P.',
    status: 'live',
    plannedPhase: 5,
    difficulty: 'advanced',
    keyEquations: ['Z = N + P'],
    tags: ['Cauchy argument principle', 'encirclements', 'RHP poles'],
    component: NyquistExplainer,
  },
  {
    slug: 'orbital-mechanics-visualization',
    mvpNumber: 15,
    subjectId: 'orbital-mechanics',
    title: 'Orbital Mechanics Visualization',
    tagline:
      'Fire prograde or retrograde Δv burns at periapsis and watch Keplerian conics morph in 2D and 3D.',
    status: 'live',
    plannedPhase: 4,
    difficulty: 'intermediate',
    keyEquations: [
      'v^2 = \\mu\\left(\\frac{2}{r} - \\frac{1}{a}\\right)',
      'r(\\nu) = \\frac{a(1 - e^2)}{1 + e\\cos\\nu}',
    ],
    tags: ['vis-viva', 'Kepler', 'Hohmann transfer', 'escape trajectory'],
    component: OrbitalMechanicsExplainer,
  },
  {
    slug: 'sdof-free-damped-vibration',
    subjectId: 'mechanical-vibrations',
    title: 'Free & Damped SDOF Vibration',
    tagline:
      'Watch kinetic and potential energy spiral in phase space across undamped, underdamped, and critical regimes.',
    status: 'live',
    plannedPhase: 7,
    difficulty: 'foundational',
    keyEquations: [
      'm\\ddot{x} + c\\dot{x} + kx = 0',
      '\\omega_n = \\sqrt{\\frac{k}{m}}, \\quad \\zeta = \\frac{c}{2\\sqrt{km}}',
    ],
    tags: ['phase portrait', 'damping', 'log decrement', 'SDOF'],
    component: SdofFreeVibrationExplainer,
  },
  {
    slug: 'forced-vibration-resonance',
    subjectId: 'mechanical-vibrations',
    title: 'Forced Harmonic Vibration & Resonance',
    tagline:
      'Sweep forcing frequency across resonance and watch phase lag flip from 0° to 90° quadrature to 180° isolation.',
    status: 'live',
    plannedPhase: 7,
    difficulty: 'intermediate',
    keyEquations: [
      'M = \\frac{1}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}',
      'T_R = \\frac{\\sqrt{1 + (2\\zeta r)^2}}{\\sqrt{(1-r^2)^2 + (2\\zeta r)^2}}',
    ],
    tags: ['resonance', 'phasors', 'transmissibility', 'isolation'],
    component: ForcedResonanceExplainer,
  },
  {
    slug: 'two-dof-normal-modes',
    subjectId: 'mechanical-vibrations',
    title: '2-DOF Coupled Oscillators & Normal Modes',
    tagline:
      'Explore symmetric/antisymmetric mode shapes, energy beating, and Tuned Mass Damper anti-resonance.',
    status: 'live',
    plannedPhase: 7,
    difficulty: 'advanced',
    keyEquations: ['(K - \\omega^2 M)\\phi = \\mathbf{0}'],
    tags: ['mode shapes', 'eigenvalues', 'beating', 'tuned mass damper'],
    component: TwoDofModesExplainer,
  },
  {
    slug: 'mohrs-circle-stress',
    subjectId: 'structural-mechanics',
    title: '2D Stress Transformation & Mohr’s Circle',
    tagline:
      'Rotate a stress element by θ and watch its state trace Mohr’s circle by 2θ to reveal principal stresses and max shear.',
    status: 'live',
    plannedPhase: 8,
    difficulty: 'foundational',
    keyEquations: [
      '\\sigma_{1,2} = \\frac{\\sigma_x + \\sigma_y}{2} \\pm \\sqrt{\\left(\\frac{\\sigma_x - \\sigma_y}{2}\\right)^2 + \\tau_{xy}^2}',
    ],
    tags: ['Mohr circle', 'principal stress', 'von Mises', 'Tresca'],
    component: MohrsCircleExplainer,
  },
  {
    slug: 'beam-bending-shear-moment',
    subjectId: 'structural-mechanics',
    title: 'Beam Bending, Shear & Moment Diagrams',
    tagline:
      'Connect applied loads directly to Shear V(x), Bending Moment M(x), and exact Euler–Bernoulli deflection.',
    status: 'live',
    plannedPhase: 8,
    difficulty: 'intermediate',
    keyEquations: ['EI\\frac{d^4 v}{dx^4} = w(x)', '\\sigma = -\\frac{My}{I}'],
    tags: ['V-M diagram', 'cantilever', 'simply supported', 'flexure'],
    component: BeamBendingExplainer,
  },
  {
    slug: 'euler-column-buckling',
    subjectId: 'structural-mechanics',
    title: 'Euler Column Buckling & Slenderness',
    tagline:
      'See how boundary conditions scale Le = KL and why slender columns buckle elastically far below yield.',
    status: 'live',
    plannedPhase: 8,
    difficulty: 'intermediate',
    keyEquations: ['P_{\\text{cr}} = \\frac{\\pi^2 E I_{\\min}}{(K L)^2}'],
    tags: ['buckling', 'slenderness', 'Euler', 'Johnson parabola'],
    component: ColumnBucklingExplainer,
  },
  {
    slug: 'eigenvalues-eigenvectors-2d',
    subjectId: 'engineering-math',
    title: 'Eigenvalues, Eigenvectors & Matrix Geometry',
    tagline:
      'Watch a 2×2 matrix warp space and spin test vector v until Av aligns along an invariant eigen-line.',
    status: 'live',
    plannedPhase: 9,
    difficulty: 'foundational',
    keyEquations: [
      'A\\mathbf{v} = \\lambda\\mathbf{v}',
      '\\lambda^2 - \\operatorname{tr}(A)\\lambda + \\det(A) = 0',
    ],
    tags: ['linear algebra', 'eigenvalues', 'eigenvectors', 'complex roots'],
    component: EigenvaluesExplainer,
  },
  {
    slug: 'fourier-series-decomposition',
    subjectId: 'engineering-math',
    title: 'Fourier Series & Gibbs Phenomenon',
    tagline:
      'Stack rotating harmonic phasors to synthesize waveforms and watch the ~9% Gibbs overshoot persist at jumps.',
    status: 'live',
    plannedPhase: 9,
    difficulty: 'intermediate',
    keyEquations: [
      'S_N(\\theta) = \\frac{a_0}{2} + \\sum_{n=1}^N (a_n\\cos n\\theta + b_n\\sin n\\theta)',
    ],
    tags: ['Fourier series', 'harmonics', 'Gibbs phenomenon', 'spectrum'],
    component: FourierSeriesExplainer,
  },
  {
    slug: 'numerical-ode-stability',
    subjectId: 'engineering-math',
    title: 'Numerical ODE Solvers & Stability (Euler vs. RK4)',
    tagline: 'Compare Forward Euler and RK4 in time and in the complex z = λΔt stability plane.',
    status: 'live',
    plannedPhase: 9,
    difficulty: 'intermediate',
    keyEquations: ['R_{\\text{Euler}}(z) = 1 + z', '|R(z)| \\le 1'],
    tags: ['Runge-Kutta', 'Euler method', 'numerical stability', 'stiff ODE'],
    component: OdeStabilityExplainer,
  },
  {
    slug: 'boundary-layer-growth',
    subjectId: 'fluid-mechanics',
    title: 'Flat-Plate Boundary Layer & Transition',
    tagline:
      'Watch Blasius laminar shear transition into a fuller, thicker turbulent boundary layer with jumping skin friction.',
    status: 'live',
    plannedPhase: 10,
    difficulty: 'foundational',
    keyEquations: [
      '\\delta_{\\text{lam}} = \\frac{5.0x}{\\sqrt{Re_x}}',
      '\\delta_{\\text{turb}} \\approx \\frac{0.37x}{Re_x^{1/5}}',
    ],
    tags: ['Blasius', 'boundary layer', 'transition', 'skin friction'],
    component: BoundaryLayerExplainer,
  },
  {
    slug: 'pipe-flow-moody',
    subjectId: 'fluid-mechanics',
    title: 'Pipe Flow, Reynolds Regime & Moody Chart',
    tagline:
      'Compare parabolic laminar profiles with turbulent plug profiles and locate Darcy friction factor f on the Moody chart.',
    status: 'live',
    plannedPhase: 10,
    difficulty: 'intermediate',
    keyEquations: ['h_f = f\\frac{L}{D}\\frac{V^2}{2g}', 'f_{\\text{lam}} = \\frac{64}{Re_D}'],
    tags: ['Moody chart', 'Colebrook-White', 'Reynolds number', 'head loss'],
    component: PipeFlowMoodyExplainer,
  },
  {
    slug: 'bernoulli-venturi-loss',
    subjectId: 'fluid-mechanics',
    title: 'Bernoulli Venturi Tube & Viscous Head-Loss',
    tagline:
      'Trade static pressure for velocity through a constriction—and expose diffuser losses and throat cavitation.',
    status: 'live',
    plannedPhase: 10,
    difficulty: 'foundational',
    keyEquations: [
      'P_1 + \\frac{1}{2}\\rho V_1^2 = P_2 + \\frac{1}{2}\\rho V_2^2 + \\Delta P_{\\text{loss}}',
    ],
    tags: ['Bernoulli', 'Venturi', 'cavitation', 'head loss'],
    component: VenturiLossExplainer,
  },
  {
    slug: 'thin-airfoil-theory',
    subjectId: 'aerodynamics',
    title: 'Thin Airfoil Theory, Camber & Center of Pressure',
    tagline:
      'See how Glauert’s Fourier vortex sheet generates a 2π/rad lift slope and pins the aerodynamic center at c/4.',
    status: 'live',
    plannedPhase: 11,
    difficulty: 'intermediate',
    keyEquations: [
      'C_l = \\frac{2\\pi(\\alpha - \\alpha_{L=0})}{\\sqrt{1 - M_\\infty^2}}',
      'C_{m,c/4} = -\\frac{\\pi}{4}(A_1 - A_2)',
    ],
    tags: ['thin airfoil', 'camber', 'aerodynamic center', 'Prandtl-Glauert'],
    component: ThinAirfoilExplainer,
  },
  {
    slug: 'circulation-kutta-lift',
    subjectId: 'aerodynamics',
    title: 'Circulation, Kutta Condition & Kutta–Joukowsky Lift',
    tagline:
      'Watch stagnation points migrate as bound circulation Γ transforms symmetric potential flow into lift L′ = ρV∞Γ.',
    status: 'live',
    plannedPhase: 11,
    difficulty: 'foundational',
    keyEquations: [
      "L' = \\rho V_\\infty \\Gamma",
      '\\sin\\theta_s = -\\frac{\\Gamma}{4\\pi V_\\infty R}',
    ],
    tags: ['Kutta condition', 'Kutta-Joukowsky', 'Magnus effect', 'potential flow'],
    component: CirculationKuttaExplainer,
  },
  {
    slug: 'finite-wing-lifting-line',
    subjectId: 'aerodynamics',
    title: 'Finite Wing Lifting-Line & Induced Drag',
    tagline:
      'Watch wingtip vortices create downwash across the span—tilting lift backward into induced drag C_Di = C_L²/(πeAR).',
    status: 'live',
    plannedPhase: 11,
    difficulty: 'intermediate',
    keyEquations: ['C_{D,i} = \\frac{C_L^2}{\\pi e\\,AR}', 'e = \\frac{1}{1 + \\delta}'],
    tags: ['lifting line', 'Prandtl', 'induced drag', 'Oswald efficiency'],
    component: LiftingLineExplainer,
  },
  {
    slug: 'flight-performance-drag',
    subjectId: 'flight-mechanics',
    title: 'Steady Level Flight, Drag Polar & Power Curve',
    tagline:
      'Split total drag into parasite and induced buckets to find V_(L/D)max, V_Pmin, and the speed-unstable backside.',
    status: 'live',
    plannedPhase: 12,
    difficulty: 'foundational',
    keyEquations: [
      'T_R = \\frac{1}{2}\\rho V^2 S C_{D,0} + \\frac{2W^2}{\\rho V^2 S \\pi e AR}',
      '\\text{ROC} = \\frac{(T_A - T_R)V}{W}',
    ],
    tags: ['thrust required', 'power curve', 'L/D max', 'rate of climb'],
    component: SteadyFlightExplainer,
  },
  {
    slug: 'flight-vn-envelope',
    subjectId: 'flight-mechanics',
    title: 'Structural V–n Flight Envelope & Corner Speed',
    tagline:
      'Balance CL,max stall curves against structural load limits n_max and gusts—and locate maximum-turn Corner Speed V*.',
    status: 'live',
    plannedPhase: 12,
    difficulty: 'intermediate',
    keyEquations: ['V^* = V_{s,1g}\\sqrt{n_{\\max}}', '\\cos\\phi = \\frac{1}{n}'],
    tags: ['V-n diagram', 'corner velocity', 'gust envelope', 'coordinated turn'],
    component: VnEnvelopeExplainer,
  },
  {
    slug: 'longitudinal-stability-modes',
    subjectId: 'flight-mechanics',
    title: 'Longitudinal Static Margin, Short-Period & Phugoid Modes',
    tagline:
      'Move CG past the Neutral Point and watch fast AoA short-period modes, slow phugoid waves, or aft-CG pitch divergence.',
    status: 'live',
    plannedPhase: 12,
    difficulty: 'intermediate',
    keyEquations: [
      '\\text{SM} = \\frac{x_{np} - x_{cg}}{\\bar{c}}',
      'T_{\\text{ph}} \\approx \\frac{2\\pi U_0}{\\sqrt{2}\\,g}',
    ],
    tags: ['static margin', 'neutral point', 'phugoid', 'short period'],
    component: LongitudinalStabilityExplainer,
  },
  {
    slug: 'ideal-gas-cycles',
    subjectId: 'thermodynamics',
    title: 'Ideal Gas Power Cycles: Carnot, Otto & Brayton',
    tagline:
      'Compare P–v work loops with T–s thermodynamic quality—and watch how turbomachinery losses shrink net work.',
    status: 'live',
    plannedPhase: 13,
    difficulty: 'foundational',
    keyEquations: [
      '\\eta_{\\text{Carnot}} = 1 - \\frac{T_{\\min}}{T_{\\max}}',
      '\\eta_{\\text{Brayton}} = 1 - r_p^{-(\\gamma-1)/\\gamma}',
    ],
    tags: ['Carnot', 'Otto', 'Brayton', 'T-s diagram'],
    component: GasPowerCyclesExplainer,
  },
  {
    slug: 'second-law-exergy',
    subjectId: 'thermodynamics',
    title: 'Entropy Generation, Exergy Destruction & Finite-Time Power',
    tagline:
      'See why heat transfer across ΔT destroys work potential Ẋ_dest = T₀ Ṡ_gen—and peaks at Curzon–Ahlborn power.',
    status: 'live',
    plannedPhase: 13,
    difficulty: 'intermediate',
    keyEquations: [
      '\\dot{X}_{\\text{dest}} = T_0\\dot{S}_{\\text{gen}}',
      '\\eta_{\\text{CA}} = 1 - \\sqrt{\\frac{T_0}{T_H}}',
    ],
    tags: ['entropy generation', 'exergy', 'Gouy-Stodola', 'Curzon-Ahlborn'],
    component: EntropyExergyExplainer,
  },
  {
    slug: 'heat-engine-carnot-cop',
    subjectId: 'thermodynamics',
    title: 'Heat Pumps, Refrigerators & Carnot COP Limits',
    tagline:
      'Pump heat uphill with work Ẇ_in: see why COP_HP = COP_R + 1 beats space heaters and drops in freezing winters.',
    status: 'live',
    plannedPhase: 13,
    difficulty: 'foundational',
    keyEquations: [
      '\\text{COP}_{\\text{HP,Carnot}} = \\frac{T_H}{T_H - T_C}',
      '\\dot{Q}_H = \\dot{Q}_L + \\dot{W}_{\\text{in}}',
    ],
    tags: ['heat pump', 'refrigerator', 'COP', 'Carnot limit'],
    component: HeatPumpRefrigerationExplainer,
  },
  {
    slug: 'planar-kinematics-jacobian',
    subjectId: 'robotics-systems',
    title: '2-Link Kinematics, Jacobian & Manipulability Ellipse',
    tagline:
      'Solve dual-branch inverse kinematics and watch manipulability ellipses collapse into a line at θ₂ = 0° singularities.',
    status: 'live',
    plannedPhase: 14,
    difficulty: 'foundational',
    keyEquations: [
      '\\dot{\\mathbf{x}} = J(\\theta)\\dot{\\theta}',
      '\\det J = L_1 L_2 \\sin\\theta_2',
    ],
    tags: ['inverse kinematics', 'Jacobian', 'singularity', 'manipulability'],
    component: PlanarKinematicsExplainer,
  },
  {
    slug: 'kalman-filter-fusion',
    subjectId: 'robotics-systems',
    title: 'Kalman Filter Sensor Fusion (Predict–Measure–Update)',
    tagline:
      'Balance process uncertainty Q against measurement variance R to watch optimal Kalman Gain K emerge recursively.',
    status: 'live',
    plannedPhase: 14,
    difficulty: 'intermediate',
    keyEquations: ['K_k = P^- H^T (H P^- H^T + R)^{-1}', '\\hat{x} = x^- + K(z - H x^-)'],
    tags: ['Kalman filter', 'sensor fusion', 'state estimation', 'covariance'],
    component: KalmanFilterExplainer,
  },
  {
    slug: 'trajectory-planning-kinematics',
    subjectId: 'robotics-systems',
    title: 'Robotic Trajectory Planning: Trapezoid vs. Minimum-Jerk',
    tagline:
      'Compare time-optimal infinite-jerk trapezoids against C² smooth minimum-jerk quintics and harmonic S-curves.',
    status: 'live',
    plannedPhase: 14,
    difficulty: 'intermediate',
    keyEquations: ['s(\\tau) = 10\\tau^3 - 15\\tau^4 + 6\\tau^5'],
    tags: ['trajectory planning', 'minimum jerk', 'trapezoidal profile', 'S-curve'],
    component: TrajectoryPlanningExplainer,
  },
  {
    slug: 'conduction-critical-radius',
    subjectId: 'heat-transfer',
    title: 'Radial Conduction & Critical Radius of Insulation',
    tagline:
      'Adding insulation increases conductive R yet shrinks outer convective R—boosting thin-wire heat loss up to r_c = k/h.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'foundational',
    keyEquations: ['r_{c,\\text{cyl}} = \\frac{k}{h}', 'r_{c,\\text{sph}} = \\frac{2k}{h}'],
    tags: ['conduction', 'critical radius', 'thermal resistance', 'GATE ME'],
    component: ConductionCriticalRadiusExplainer,
  },
  {
    slug: 'fins-lumped-transient',
    subjectId: 'heat-transfer',
    title: 'Extended Surfaces (Fins) & Lumped Capacitance',
    tagline:
      'Trace fin temperature T(x), efficiency tanh(mL)/mL, and Biot number Bi ≤ 0.1 transient cooling.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      '\\eta_{\\text{ins}} = \\frac{\\tanh(mL)}{mL}',
      '\\text{Bi} = \\frac{h L_c}{k} \\le 0.1',
    ],
    tags: ['fins', 'Biot number', 'lumped capacitance', 'GATE ME'],
    component: FinsLumpedExplainer,
  },
  {
    slug: 'heat-exchangers-lmtd-ntu',
    subjectId: 'heat-transfer',
    title: 'Heat Exchangers: LMTD & ε–NTU Method',
    tagline:
      'Compare parallel-flow vs. counterflow temperature pinch and effectiveness saturation across C_r.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      '\\Delta T_{\\text{lm}} = \\frac{\\Delta T_1 - \\Delta T_2}{\\ln(\\Delta T_1/\\Delta T_2)}',
      '\\dot{Q} = \\varepsilon C_{\\min}\\Delta T_{\\max}',
    ],
    tags: ['LMTD', 'NTU', 'counterflow', 'heat exchanger', 'GATE ME'],
    component: HeatExchangersLmtdNtuExplainer,
  },
  {
    slug: 'radiation-shields-view-factor',
    subjectId: 'heat-transfer',
    title: 'Thermal Radiation Enclosures & N-Shield Attenuation',
    tagline:
      'Insert N gray shields to cut radiative flux by 1/(N+1) and compare shiny low-emissivity foil.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: ['\\frac{q_N}{q_0} = \\frac{1}{N + 1}'],
    tags: ['radiation shields', 'view factor', 'emissivity', 'Wien law', 'GATE ME'],
    component: RadiationShieldsExplainer,
  },
  {
    slug: 'otto-diesel-dual-comparison',
    subjectId: 'thermodynamics',
    title: 'Otto vs. Diesel vs. Dual Cycle Comparison (GATE Trap)',
    tagline:
      'Flip between identical compression ratio r_v and identical peak pressure P_max to watch efficiency rankings reverse.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      '\\eta_{\\text{Diesel}} = 1 - \\frac{1}{r_v^{\\gamma-1}}\\left[\\frac{r_c^\\gamma - 1}{\\gamma(r_c-1)}\\right]',
    ],
    tags: ['Otto', 'Diesel', 'Dual cycle', 'cut-off ratio', 'GATE ME'],
    component: OttoDieselDualExplainer,
  },
  {
    slug: 'rankine-vapor-power-cycle',
    subjectId: 'thermodynamics',
    title: 'Rankine Vapor Power Cycle & T–s Saturation Dome',
    tagline:
      'Keep pump Back-Work Ratio below 2% and balance boiler pressure against turbine exhaust moisture x₄.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: ['w_p \\approx v_f(P_b - P_c)', '\\eta = \\frac{w_T - w_p}{h_3 - h_2}'],
    tags: ['Rankine', 'steam turbine', 'dryness fraction', 'GATE ME'],
    component: RankineCycleExplainer,
  },
  {
    slug: 'vcr-ph-psychrometrics',
    subjectId: 'thermodynamics',
    title: 'Vapor-Compression Refrigeration (VCR) & Psychrometrics',
    tagline:
      'Track subcooling and isenthalpic throttling h₄ = h₃ alongside moist-air dew point dehumidification.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: ['h_4 = h_3', '\\text{COP}_R = \\frac{h_1 - h_4}{h_2 - h_1}'],
    tags: ['VCR', 'refrigeration', 'psychrometrics', 'dew point', 'GATE ME'],
    component: VcrPsychrometricsExplainer,
  },
  {
    slug: 'air-compressors-atd',
    subjectId: 'thermodynamics',
    title: 'ATD Air Compressors: Reciprocating, Intercooled, Roots, Vane & Dynamic',
    tagline:
      'Visualize clearance re-expansion η_v vs. specific work invariance, 2-stage intercooling, and Roots isochoric backflow.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      '\\eta_v = 1 + c - c\\left(\\frac{P_2}{P_1}\\right)^{1/n}',
      'P_{i,\\text{opt}} = \\sqrt{P_1 P_2}',
    ],
    tags: [
      'air compressor',
      'ATD',
      'clearance volume',
      'volumetric efficiency',
      'Roots blower',
      'intercooling',
      'GATE ME',
    ],
    component: CompressorsAtdExplainer,
  },
  {
    slug: 'brayton-cycle-modifications',
    subjectId: 'thermodynamics',
    title: 'Brayton Cycle Modifications: Regeneration, Reheat & Intercooling',
    tagline:
      'Explore T₄ > T₂ regeneration crossover, why reheat/intercooling alone cuts simple η, and full ICRR approaching Carnot.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      '\\eta_{\\text{regen}} = 1 - \\frac{T_1}{T_3}\\,r_p^{(\\gamma-1)/\\gamma}',
      'r_{p,\\text{cross}} = (T_3/T_1)^{\\gamma / [2(\\gamma-1)]}',
    ],
    tags: ['Brayton', 'regeneration', 'reheat', 'intercooling', 'ICRR', 'GATE ME'],
    component: BraytonModificationsExplainer,
  },
  {
    slug: 'rankine-cycle-modifications',
    subjectId: 'thermodynamics',
    title: 'Rankine Steam Cycle Modifications: Reheat & Feedwater Regeneration',
    tagline:
      'Prevent LP blade moisture with intermediate reheat and raise mean heat-addition temperature with an Open Feedwater Heater.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: [
      'y = \\frac{h_{f,\\text{int}} - h_2}{h_{\\text{ext}} - h_2}',
      '\\eta \\approx 1 - \\frac{T_{\\text{cond}}}{T_m}',
    ],
    tags: ['Rankine', 'reheat', 'regeneration', 'OFWH', 'dryness fraction', 'GATE ME'],
    component: RankineModificationsExplainer,
  },
  {
    slug: 'hydrostatics-metacentric-stability',
    subjectId: 'fluid-mechanics',
    title: 'Hydrostatic Gates (Center of Pressure) & Metacentric Stability',
    tagline:
      'Verify y_cp > ȳ on submerged inclined gates and floating barge capsizing thresholds via GM = KB + BM − KG.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'foundational',
    keyEquations: [
      'y_{cp} = \\bar{y} + \\frac{I_G}{A\\bar{y}}',
      '\\text{GM} = \\text{KB} + \\frac{I_{\\text{wl}}}{\\forall} - \\text{KG}',
    ],
    tags: ['hydrostatics', 'center of pressure', 'metacentric height', 'GATE ME'],
    component: HydrostaticsBuoyancyExplainer,
  },
  {
    slug: 'turbomachinery-velocity-triangles',
    subjectId: 'fluid-mechanics',
    title: 'Turbomachinery Velocity Triangles & Euler Head',
    tagline:
      'Tilt impeller exit blade angle β₂ to control whirl V_w2, Euler head H_e = u₂V_w2/g, and H–Q curve stability.',
    status: 'live',
    plannedPhase: 15,
    difficulty: 'intermediate',
    keyEquations: ['H_e = \\frac{u_2 V_{w2}}{g}', 'R = 1 - \\frac{V_{w2}}{2u_2}'],
    tags: ['Euler equation', 'velocity triangle', 'centrifugal pump', 'GATE ME'],
    component: TurbomachineryTrianglesExplainer,
  },
  {
    slug: 'pump-cavitation-npsh',
    subjectId: 'fluid-mechanics',
    title: 'Centrifugal Pump Cavitation, NPSH & Suction Pressure',
    tagline:
      'Watch local impeller-eye absolute pressure drop to vapour pressure Pv(T) as suction pressure falls or temperature rises.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      '\\text{NPSH}_A = \\frac{P_{\\text{tank}} - P_v(T)}{\\rho g} - z_s - h_{f,s}',
      'P_{\\text{eye,abs}} \\le P_v(T) \\implies \\text{Cavitation}',
    ],
    tags: ['cavitation', 'NPSH', 'centrifugal pump', 'vapour pressure', 'Thoma', 'GATE ME'],
    component: PumpCavitationExplainer,
  },
  {
    slug: 'friction-belt-wedge',
    subjectId: 'engineering-mechanics',
    title: 'Belt Capstan Friction & Block Slip-vs-Tipping Thresholds',
    tagline:
      'Amplify holding tension exponentially as e^(μθ) and compare sliding vs. corner tipping thresholds.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'foundational',
    keyEquations: ['\\frac{T_1}{T_2} = e^{\\mu\\theta}', 'P_{\\text{tip}} = \\frac{W(b/2)}{h}'],
    tags: ['belt friction', 'capstan', 'tipping', 'GATE ME'],
    component: FrictionBeltExplainer,
  },
  {
    slug: 'rolling-icr-impact',
    subjectId: 'engineering-mechanics',
    title: 'Rolling Without Slipping, ICR Velocity & Restitution Impact',
    tagline:
      'Compare sphere/cylinder/ring rolling races via g sinθ/(1+k), v_top = 2v_cm ICR velocity, and collision ΔKE.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      'a = \\frac{g\\sin\\theta}{1 + I/(mR^2)}',
      '\\Delta KE = \\frac{1}{2}\\mu_r(1-e^2)(v_1-v_2)^2',
    ],
    tags: ['rolling', 'ICR', 'restitution', 'impact', 'GATE ME'],
    component: RollingImpactExplainer,
  },
  {
    slug: 'grashof-four-bar',
    subjectId: 'theory-of-machines',
    title: 'Planar Four-Bar Linkage, Grashof Law & Transmission Angle',
    tagline:
      'Apply s + l ≤ p + q to classify Crank-Rockers vs. Double-Cranks and monitor dead-center transmission μ.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'foundational',
    keyEquations: ['s + l \\le p + q'],
    tags: ['Grashof', 'four-bar', 'transmission angle', 'GATE ME'],
    component: FourBarGrashofExplainer,
  },
  {
    slug: 'epicyclic-gear-trains',
    subjectId: 'theory-of-machines',
    title: 'Epicyclic Planetary Gear Trains & Involute Interference',
    tagline:
      'Use Willis tabular ratios across Sun, Carrier, and Ring inversions alongside Z_min non-undercut teeth.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      'Z_r = Z_s + 2Z_p',
      '\\frac{\\omega_r - \\omega_c}{\\omega_s - \\omega_c} = -\\frac{Z_s}{Z_r}',
    ],
    tags: ['epicyclic', 'planetary gears', 'interference', 'Willis', 'GATE ME'],
    component: EpicyclicGearsExplainer,
  },
  {
    slug: 'flywheel-gyroscope',
    subjectId: 'theory-of-machines',
    title: 'Flywheel Energy Fluctuation (ΔE) & Gyroscopic Couple',
    tagline:
      'Integrate turning-moment loops to size flywheel inertia I = ΔE/(ω² C_s) and gyroscopic reaction Iωω_p.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: ['\\Delta E = I\\omega^2 C_s', 'C = I_r\\omega\\omega_p'],
    tags: ['flywheel', 'turning moment', 'gyroscope', 'GATE ME'],
    component: FlywheelGyroExplainer,
  },
  {
    slug: 'torsion-pressure-vessels',
    subjectId: 'structural-mechanics',
    title: 'Shaft Torsion, Equivalent Torque & Lamé Pressure Vessels',
    tagline:
      'Compare combined shaft T_e = √(M²+T²) with Lamé hoop/radial stresses across thick-walled cylinder bores.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      'T_e = \\sqrt{M^2 + T^2}',
      '\\sigma_{\\theta,\\text{in}} = P_i\\frac{r_o^2+r_i^2}{r_o^2-r_i^2}',
    ],
    tags: ['torsion', 'Lame cylinder', 'hoop stress', 'GATE ME'],
    component: TorsionVesselsExplainer,
  },
  {
    slug: 'failure-theories-yield',
    subjectId: 'structural-mechanics',
    title: 'Yield Failure Theories: Tresca Hexagon vs. von Mises Ellipse',
    tagline:
      'See why Tresca sits inside von Mises on (σ₁, σ₂) and why they diverge by 15.5% in pure shear.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      '\\sigma_{\\text{vM}} = \\sqrt{\\sigma_1^2 - \\sigma_1\\sigma_2 + \\sigma_2^2}',
      'S_{sy,\\text{vM}} = S_y/\\sqrt{3}',
    ],
    tags: ['von Mises', 'Tresca', 'Rankine', 'yield criteria', 'GATE ME'],
    component: YieldFailureTheoriesExplainer,
  },
  {
    slug: 'fatigue-soderberg-goodman',
    subjectId: 'machine-design',
    title: 'Fluctuating-Load Fatigue: Soderberg, Goodman & Gerber Lines',
    tagline:
      'Compare Soderberg, Modified Goodman, and parabolic Gerber fatigue safety margins with notch factor K_f.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: ['\\frac{K_f\\sigma_a}{S_e} + \\frac{\\sigma_m}{S_{ut}} = \\frac{1}{N}'],
    tags: ['fatigue', 'Goodman', 'Soderberg', 'endurance limit', 'GATE ME'],
    component: FatigueDesignExplainer,
  },
  {
    slug: 'eccentric-bolts-springs',
    subjectId: 'machine-design',
    title: 'Eccentric Bolted Joints & Helical Spring Wahl Factor',
    tagline:
      'Combine primary + moment shear vectors to isolate the critical bolt and apply coil curvature Wahl K_W.',
    status: 'live',
    plannedPhase: 16,
    difficulty: 'intermediate',
    keyEquations: [
      'F_{2,i} = \\frac{M r_i}{\\sum r_j^2}',
      'K_W = \\frac{4C-1}{4C-4} + \\frac{0.615}{C}',
    ],
    tags: ['eccentric bolts', 'Wahl factor', 'helical spring', 'GATE ME'],
    component: EccentricBoltsSpringsExplainer,
  },
  {
    slug: 'fe-c-phase-diagram',
    subjectId: 'manufacturing-materials',
    title: 'Iron–Carbon (Fe–Fe₃C) Phase Diagram & Lever Rule',
    tagline:
      'Trace Ferrite, Pearlite, Austenite, and Cementite Lever Rule tie-lines across steel and cast-iron compositions.',
    status: 'live',
    plannedPhase: 17,
    difficulty: 'foundational',
    keyEquations: ['W_{\\text{pro-}\\alpha} = \\frac{0.76 - C_0}{0.76 - 0.022}'],
    tags: ['Fe-C phase diagram', 'Lever rule', 'pearlite', 'steel', 'GATE ME'],
    component: FeCarbonPhaseExplainer,
  },
  {
    slug: 'steel-heat-treatment',
    subjectId: 'manufacturing-materials',
    title: 'Heat Treatment of Steels: Annealing, Normalising, Quenching & Tempering',
    tagline:
      'Compare furnace annealing, air normalising, oil/water quenching, and tempering across CCT curves, pearlite spacing, and strength.',
    status: 'live',
    plannedPhase: 17,
    difficulty: 'intermediate',
    keyEquations: [
      '\\lambda \\propto \\frac{1}{\\Delta T}',
      'M_s \\approx 539 - 423(\\%\\text{C})',
    ],
    tags: [
      'heat treatment',
      'annealing',
      'normalising',
      'martensite',
      'tempering',
      'CCT',
      'pearlite',
      'GATE ME',
    ],
    component: HeatTreatmentExplainer,
  },
  {
    slug: 'merchants-cutting-circle',
    subjectId: 'manufacturing-materials',
    title: 'Metal Cutting (Merchant’s Circle) & Taylor Tool Life',
    tagline:
      'Inscribe cutting, thrust, shear, and friction forces on Merchant’s resultant circle and track V T^n = C tool wear.',
    status: 'live',
    plannedPhase: 17,
    difficulty: 'intermediate',
    keyEquations: ['2\\phi + \\beta - \\alpha = 90^\\circ', 'V T^n = C'],
    tags: ['Merchant circle', 'shear angle', 'Taylor tool life', 'machining', 'GATE ME'],
    component: MerchantsCircleExplainer,
  },
  {
    slug: 'casting-forming-mechanics',
    subjectId: 'manufacturing-materials',
    title: 'Casting Solidification (Chvorinov’s Rule) & Metal Rolling',
    tagline:
      'Rank Sphere/Cylinder/Cube riser solidification via (V/A)² and verify self-biting rolling draft Δh_max = μ²R.',
    status: 'live',
    plannedPhase: 17,
    difficulty: 'intermediate',
    keyEquations: ['t_s = C_m\\left(\\frac{V}{A}\\right)^2', '\\Delta h_{\\max} = \\mu^2 R'],
    tags: ['Chvorinov', 'casting riser', 'metal rolling', 'forming', 'GATE ME'],
    component: CastingRollingExplainer,
  },
  {
    slug: 'metrology-limits-fits',
    subjectId: 'manufacturing-materials',
    title: 'Metrology: Hole/Shaft Limits, Fits & Taylor’s Gauges',
    tagline:
      'Classify Clearance, Transition, and Interference tolerances on Hole-Basis H and size GO / NO-GO plug and ring gauges.',
    status: 'live',
    plannedPhase: 17,
    difficulty: 'foundational',
    keyEquations: ['C_{\\min} = \\text{EI} - \\text{es}', 'C_{\\max} = \\text{ES} - \\text{ei}'],
    tags: ['limits and fits', 'Taylor principle', 'GO gauge', 'metrology', 'GATE ME'],
    component: MetrologyFitsExplainer,
  },
  {
    slug: 'graphical-simplex-lp',
    subjectId: 'industrial-engineering',
    title: 'Graphical Linear Programming & Simplex Corner Sensitivity',
    tagline:
      'Locate extreme polygon vertices, shadow sensitivity, and alternate-optima edges live.',
    status: 'live',
    plannedPhase: 18,
    difficulty: 'foundational',
    keyEquations: ['\\max Z = c_1 x_1 + c_2 x_2'],
    tags: ['linear programming', 'simplex', 'feasible region', 'OR', 'GATE ME'],
    component: GraphicalLpExplainer,
  },
  {
    slug: 'pert-cpm-critical-path',
    subjectId: 'industrial-engineering',
    title: 'PERT / CPM Project Network, Total Float & Completion Probability',
    tagline:
      'Run forward/backward passes to expose zero-slack Critical Paths and normal deadline probabilities.',
    status: 'live',
    plannedPhase: 18,
    difficulty: 'intermediate',
    keyEquations: [
      't_e = \\frac{t_o + 4t_m + t_p}{6}',
      '\\sigma_p = \\sqrt{\\sum_{\\text{crit}}\\sigma_i^2}',
    ],
    tags: ['PERT', 'CPM', 'critical path', 'total float', 'GATE ME'],
    component: PertCpmExplainer,
  },
  {
    slug: 'eoq-inventory-queueing',
    subjectId: 'industrial-engineering',
    title: 'EOQ Inventory Control & M/M/1 Queueing Theory',
    tagline:
      'Balance Ordering vs. Holding costs at Q* = √(2DC₀/C_h) and watch M/M/1 queues explode hyperbolically as ρ → 1.',
    status: 'live',
    plannedPhase: 18,
    difficulty: 'foundational',
    keyEquations: ['Q^* = \\sqrt{\\frac{2DC_o}{C_h}}', 'L_q = \\frac{\\rho^2}{1 - \\rho}'],
    tags: ['EOQ', 'inventory', 'M/M/1 queue', 'Little law', 'GATE ME'],
    component: EoqQueueingExplainer,
  },
  {
    slug: 'vector-calculus-fields',
    subjectId: 'engineering-math',
    title: 'Vector Calculus: Divergence, Curl & Stokes/Gauss Theorems',
    tagline:
      'Verify Gauss outward flux, Stokes circulation, and punctured-plane free-vortex circulation traps live.',
    status: 'live',
    plannedPhase: 19,
    difficulty: 'intermediate',
    keyEquations: [
      '\\oint_C \\mathbf{F}\\cdot\\hat{\\mathbf{n}}\\,ds = \\iint_D (\\nabla\\cdot\\mathbf{F})\\,dA',
      '\\oint_C \\mathbf{F}\\cdot d\\mathbf{r} = \\iint_D (\\nabla\\times\\mathbf{F})_z\\,dA',
    ],
    tags: ['vector calculus', 'divergence', 'curl', 'Stokes', 'Gauss', 'GATE ME'],
    component: VectorCalculusExplainer,
  },
  {
    slug: 'numerical-methods-gate',
    subjectId: 'engineering-math',
    title: 'Numerical Methods: Newton–Raphson & Simpson’s 1/3 Rule',
    tagline:
      'Track quadratic tangent root finding (and flat-slope divergence traps) plus exact cubic Simpson integration.',
    status: 'live',
    plannedPhase: 19,
    difficulty: 'foundational',
    keyEquations: [
      "x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}",
      '\\int_{x_0}^{x_2} f(x)\\,dx \\approx \\frac{h}{3}(y_0 + 4y_1 + y_2)',
    ],
    tags: ['Newton-Raphson', 'Simpson rule', 'trapezoidal', 'GATE ME'],
    component: NumericalMethodsExplainer,
  },
  {
    slug: 'probability-distributions',
    subjectId: 'engineering-math',
    title: 'Probability Distributions: Normal, Poisson & Binomial',
    tagline:
      'Explore Gaussian Z-tails, Binomial trial probabilities, and Poisson rare-event μ = σ² identities.',
    status: 'live',
    plannedPhase: 19,
    difficulty: 'foundational',
    keyEquations: [
      'Z = \\frac{X - \\mu}{\\sigma}',
      'P_{\\text{Poisson}}(k) = \\frac{e^{-\\lambda}\\lambda^k}{k!}',
    ],
    tags: ['Normal distribution', 'Poisson', 'Binomial', 'Z-score', 'GATE ME'],
    component: ProbabilityDistributionsExplainer,
  },
];

export const EXPLAINERS: ExplainerMeta[] = EXPLAINERS_RAW.map((exp) => ({
  ...exp,
  gateMe: exp.gateMe ?? GATE_ME_SLUGS.has(exp.slug),
}));

export function getSubjectById(id: SubjectId): SubjectMeta | undefined {
  return SUBJECTS.find((subject) => subject.id === id);
}

export function getExplainerBySlug(slug: string): ExplainerMeta | undefined {
  return EXPLAINERS.find((explainer) => explainer.slug === slug);
}

export function getExplainersBySubject(subjectId: SubjectId): ExplainerMeta[] {
  return EXPLAINERS.filter((explainer) => explainer.subjectId === subjectId);
}
