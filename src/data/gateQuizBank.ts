import type { GateQuizQuestion, GateQuizSectionMeta } from '@/physics/quiz/gateQuiz';

export const GATE_BOOK_REFERENCE = {
  title: "Trishna's GATE Mechanical Engineering: Topic-wise Practice Tests",
  publisher: 'Pearson India',
  isbn: '978-93-530-6651-2',
  structureSummary: '54 Topic-wise Practice Tests + 5 Full-length GATE Mock Tests',
};

export const GATE_QUIZ_SECTIONS: GateQuizSectionMeta[] = [
  {
    id: 'aptitude',
    title: 'Part I • General Aptitude',
    shortTitle: 'General Aptitude',
    bookPart: 'Part I',
    bookUnit: 'Verbal, Quantitative & Logical Ability',
    description: 'Ratios, combinatorics, percentages, clocks, work-rate, and numerical reasoning.',
  },
  {
    id: 'math',
    title: 'Part II • Engineering Mathematics',
    shortTitle: 'Engg. Mathematics',
    bookPart: 'Part II',
    bookUnit: 'Linear Algebra, Calculus, Probability & ODEs',
    description:
      'Eigenvalues, Poisson/discrete distributions, Euler homogeneous PDEs, vector calculus, and Newton-Raphson.',
  },
  {
    id: 'mechanics',
    title: 'Unit I • Engineering Mechanics',
    shortTitle: 'Engg. Mechanics',
    bookPart: 'Part III • Unit I',
    bookUnit: 'Statics, Dynamics, Friction & Inertia',
    description:
      'Curvilinear acceleration, tipping vs. slipping, kinetic impulse, pulley statics, and moments of inertia.',
  },
  {
    id: 'som',
    title: 'Unit II • Strength of Materials',
    shortTitle: 'Strength of Materials',
    bookPart: 'Part III • Unit II',
    bookUnit: 'Stress, Torsion, Failure Theories & Thermal Strain',
    description:
      'Mohr’s circle, equivalent torque, series shafts, Tresca & Von Mises factor of safety.',
  },
  {
    id: 'tom-design',
    title: 'Unit III • Theory of Machines, Vibrations & Design',
    shortTitle: 'TOM & Design',
    bookPart: 'Part III • Unit III',
    bookUnit: 'Kinematics, Gears, Clutches & Vibrations',
    description:
      'Inversions, epicyclic gear ratios, resonant frequency, damping magnification, and multi-disc clutches.',
  },
  {
    id: 'fluids',
    title: 'Unit IV • Fluid Mechanics & Machinery',
    shortTitle: 'Fluid Mechanics',
    bookPart: 'Part III • Unit IV',
    bookUnit: 'Pipe Losses, Boundary Layer & Turbomachines',
    description:
      'Surface tension, Darcy-Weisbach & laminar scaling, boundary layer shape factor, and cavitation NPSH.',
  },
  {
    id: 'heat-transfer',
    title: 'Unit V • Heat Transfer & RAC',
    shortTitle: 'Heat Transfer',
    bookPart: 'Part III • Unit V',
    bookUnit: 'Conduction, Critical Radius, Radiation & Analogy',
    description:
      'Log-mean cylinder area, critical insulation thickness on spheres, composite walls, and view factors.',
  },
  {
    id: 'thermo',
    title: 'Unit VI • Thermodynamics & Power Engineering',
    shortTitle: 'Thermodynamics',
    bookPart: 'Part III • Unit VI',
    bookUnit: 'Laws, Brayton, Rankine, Compressors & COP',
    description:
      'Series heat engines & refrigerators, regenerative Rankine bleed fraction, Brayton regeneration, and clearance efficiency.',
  },
  {
    id: 'manufacturing',
    title: 'Unit VII • Manufacturing & Materials',
    shortTitle: 'Manufacturing',
    bookPart: 'Part III • Unit VII',
    bookUnit: 'Casting, Rolling, Fe-C Diagram, Heat Treatment & Machining',
    description:
      'Centrifugal casting, rolling bite angle, lever rule on Fe-C, full annealing, and chip thickness ratio.',
  },
  {
    id: 'industrial',
    title: 'Unit VIII • Industrial Engineering & OR',
    shortTitle: 'Industrial Engg. & OR',
    bookPart: 'Part III • Unit VIII',
    bookUnit: 'PERT/CPM, Break-Even, Queueing & Linear Programming',
    description:
      'PERT variance & optimistic time, break-even scaling, M/M/1 traffic intensity, and simplex optimality.',
  },
];

export const GATE_QUIZ_BANK: GateQuizQuestion[] = [
  // Part I — General Aptitude
  {
    id: 'ga-1',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Quant Test 1 Q1",
    marks: 1,
    prompt:
      'If the height of a right circular cylinder increases by 20% while the radius remains unchanged, what is the percentage change in its volume?',
    options: ['No change', '10% increase', '20% decrease', '20% increase'],
    correctIndex: 3,
    explanation:
      'Volume V = πr²h is directly proportional to height h when radius r is constant. Increasing h by 20% produces a 20% increase in V.',
  },
  {
    id: 'ga-2',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Quant Test 1 Q16",
    marks: 1,
    prompt:
      'A sum invested at simple interest becomes 84% more than the principal in 6 years. What is the annual rate of simple interest?',
    options: ['12%', '14%', '16%', '18%'],
    correctIndex: 1,
    explanation:
      'Simple interest over 6 years equals 84% of principal: R = 84% / 6 = 14% per annum.',
  },
  {
    id: 'ga-3',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Quant Test 2 Q6",
    marks: 2,
    prompt:
      'Working alone, A and B take 12 days and 27 days longer respectively than the time they take working together to complete a job. How many days do they take working together?',
    options: ['15 days', '20 days', '24 days', '18 days'],
    correctIndex: 3,
    explanation:
      'If working together takes t days, A takes (t + 12) and B takes (t + 27). From 1/(t + 12) + 1/(t + 27) = 1/t, t = √(12 × 27) = √324 = 18 days.',
  },
  {
    id: 'ga-4',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Quant Test 7 Q35",
    marks: 1,
    prompt: 'How many non-negative integral solutions exist for the equation a + b + c = 14?',
    options: ['78', '45', '120', '110'],
    correctIndex: 2,
    explanation:
      'By stars-and-bars for n = 14 and r = 3 non-negative integers, the count is C(14 + 3 − 1, 3 − 1) = C(16, 2) = (16 × 15)/2 = 120.',
  },
  {
    id: 'ga-5',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Reasoning Test 2 Q18",
    marks: 1,
    prompt:
      'What is the acute angle between the hour hand and minute hand of a clock at 7:28 p.m.?',
    options: ['56°', '58°', '60°', '63°'],
    correctIndex: 0,
    explanation: 'Angle θ = |(11/2)M − 30H| = |(11/2)(28) − 30(7)| = |154° − 210°| = 56°.',
  },
  {
    id: 'ga-6',
    sectionId: 'aptitude',
    source: "Trishna's GATE ME • Mock Test 1 Q2",
    marks: 1,
    prompt:
      'When student A joins a class, the average weight rises by 1 kg. When student B subsequently joins as well, the average rises by a further 0.5 kg and the final class size becomes 14. Find the weight difference (A − B) in kg.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 5, toleranceAbs: 0.05, unit: 'kg' },
    explanation:
      'Initial size = 12 with average n. Adding A: 12n + A = 13(n + 1) ⇒ A = n + 13. Adding B: 12n + A + B = 14(n + 1.5) ⇒ B = n + 8. Thus A − B = 5 kg.',
  },

  // Part II — Engineering Mathematics
  {
    id: 'em-1',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 1 Q1",
    marks: 1,
    prompt:
      'A square matrix A of order 5 satisfies A⁻¹ = Aᵀ and has a non-negative determinant. What is det(A)?',
    options: ['0', '1', '2', '5'],
    correctIndex: 1,
    explanation:
      'Orthogonal matrices satisfy AAᵀ = I, so det(A)det(Aᵀ) = det(A)² = 1 ⇒ det(A) = ±1. Since det(A) ≥ 0, det(A) = 1.',
    explainerSlug: 'eigenvalues-eigenvectors-2d',
  },
  {
    id: 'em-2',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 1 Q10",
    marks: 1,
    prompt:
      'The characteristic equation of a 2×2 matrix A is λ² − 4λ + 1 = 0. What are the trace and determinant of A, respectively?',
    options: ['−1 and 4', '1 and −4', '4 and 1', '4 and −1'],
    correctIndex: 2,
    explanation:
      'For λ² − tr(A)λ + det(A) = 0, matching coefficients directly gives tr(A) = λ₁ + λ₂ = 4 and det(A) = λ₁λ₂ = 1.',
    explainerSlug: 'eigenvalues-eigenvectors-2d',
  },
  {
    id: 'em-3',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 2 Q17",
    marks: 1,
    prompt:
      'A 500-page book contains 50 randomly distributed typing errors modeled by a Poisson process. What is the probability that 5 randomly chosen pages contain zero errors?',
    options: ['0.6065', '0.6078', '0.6538', '0.3935'],
    correctIndex: 0,
    explanation:
      'Mean errors per page = 50/500 = 0.1. For 5 pages, λ = 5 × 0.1 = 0.5, so P(X = 0) = e^(−0.5) ≈ 0.6065.',
    explainerSlug: 'probability-distributions',
  },
  {
    id: 'em-4',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 2 Q23",
    marks: 2,
    prompt:
      'Three distinct letters are placed at random into three addressed envelopes. If X is the number of letters placed in their correct envelopes, what is Var(X)?',
    options: ['5/6', '2', '1', '3'],
    correctIndex: 2,
    explanation:
      'With 6 permutations: P(X=0)=2/6, P(X=1)=3/6, P(X=3)=1/6. E[X] = 3/6 + 3/6 = 1; E[X²] = 3/6 + 9/6 = 2. Hence Var(X) = E[X²] − (E[X])² = 2 − 1 = 1.',
    explainerSlug: 'probability-distributions',
  },
  {
    id: 'em-5',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 3 Q12",
    marks: 2,
    prompt: 'If u = tan⁻¹((x³ − y³) / (x + y)), what is x(∂u/∂x) + y(∂u/∂y)?',
    options: ['2 sin u', '2 tan u', 'sin 2u', '2 cos 2u'],
    correctIndex: 2,
    explanation:
      'z = tan u = (x³ − y³)/(x + y) is homogeneous of degree n = 3 − 1 = 2. By Euler’s theorem, x z_x + y z_y = 2z ⇒ sec²u (x u_x + y u_y) = 2 tan u ⇒ x u_x + y u_y = 2 sin u cos u = sin 2u.',
  },
  {
    id: 'em-6',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 4 Q16",
    marks: 1,
    prompt: 'The vector field V = e^(px − y − z)(i + j + k) is solenoidal. What is the value of p?',
    options: ['−3', '3', '−2', '2'],
    correctIndex: 3,
    explanation:
      'A solenoidal field satisfies ∇·V = 0. Differentiating components gives (p − 1 − 1)e^(px − y − z) = 0 ⇒ p = 2.',
    explainerSlug: 'vector-calculus-fields',
  },
  {
    id: 'em-7',
    sectionId: 'math',
    source: "Trishna's GATE ME • Engg. Math Test 5 Q16",
    marks: 2,
    prompt:
      'Two solutions x₁(t) and x₂(t) of d²x/dt² + 4x = 0 satisfy x₁(0)=1, x₁′(0)=0 and x₂(0)=0, x₂′(0)=2. What is their Wronskian w(t) at t = π/4?',
    options: ['3', '0', '1', '2'],
    correctIndex: 3,
    explanation:
      'x₁(t) = cos 2t and x₂(t) = sin 2t. Wronskian w(t) = x₁x₂′ − x₁′x₂ = 2 cos²(2t) + 2 sin²(2t) = 2 (constant for all t).',
    explainerSlug: 'numerical-ode-stability',
  },
  {
    id: 'em-8',
    sectionId: 'math',
    source: "Trishna's GATE ME • Mock Test 4 Q13",
    marks: 1,
    prompt:
      'Compute the absolute error |x_exact − x₁| in finding the real root of x³ + x² + 4x + 4 = 0 using one Newton-Raphson iteration starting from x₀ = 2.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 1.8, toleranceAbs: 0.05 },
    explanation:
      'Factoring gives (x + 1)(x² + 4) = 0, so the exact real root is x = −1. At x₀ = 2, f(2) = 24 and f′(2) = 3(4) + 2(2) + 4 = 20 ⇒ x₁ = 2 − 24/20 = 0.8. Absolute error = |−1 − 0.8| = 1.8.',
    explainerSlug: 'numerical-methods-gate',
  },

  // Unit I — Engineering Mechanics
  {
    id: 'me-1',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mechanics Test 1 Q1",
    marks: 1,
    prompt:
      'A particle moves along a curved path of radius R = 25 m at instantaneous speed v = 10 m/s and tangential acceleration 3 m/s². What is its total acceleration magnitude (m/s²)?',
    options: ['3', '4', '5', '6'],
    correctIndex: 2,
    explanation:
      'Normal acceleration a_n = v²/R = 100/25 = 4 m/s². Total acceleration a = √(a_t² + a_n²) = √(3² + 4²) = 5 m/s².',
  },
  {
    id: 'me-2',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mechanics Test 1 Q7",
    marks: 1,
    prompt:
      'Two blocks of masses 10 kg and 5 kg rest side by side in contact on a smooth horizontal floor. A horizontal 600 N force pushes the 10 kg block toward the 5 kg block. What is the contact force between them?',
    options: ['300 N', '200 N', '100 N', '50 N'],
    correctIndex: 1,
    explanation:
      'Common acceleration a = 600 / (10 + 5) = 40 m/s². Contact force pushes the 5 kg block: N = 5 × 40 = 200 N.',
  },
  {
    id: 'me-3',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mechanics Test 1 Q8",
    marks: 1,
    prompt:
      'Two particles have masses in the ratio 1 : 9 and move with equal kinetic energies. What is the ratio of their linear momenta?',
    options: ['1 : 3', '1 : 9', '√3 : 1', '3 : 1'],
    correctIndex: 0,
    explanation: 'Since p = √(2m·KE) and KE is equal, p₁/p₂ = √(m₁/m₂) = √(1/9) = 1 : 3.',
  },
  {
    id: 'me-4',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mechanics Test 1 Q10",
    marks: 1,
    prompt:
      'In a 4-strand ideal pulley system supporting a suspended mass m, a spring scale on the rope reads T = 10 N. Taking g = 10 m/s², what is m?',
    options: ['10 kg', '40 kg', '1 kg', '4 kg'],
    correctIndex: 3,
    explanation: 'Four vertical strands support the load: mg = 4T = 40 N ⇒ m = 40/10 = 4 kg.',
  },
  {
    id: 'me-5',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mechanics Test 2 Q4",
    marks: 1,
    prompt:
      'What is the ratio of the centroidal mass moment of inertia of a solid sphere to that of a solid cylinder of identical mass and radius about its central axis?',
    options: ['1/5', '5/2', '2/5', '4/5'],
    correctIndex: 3,
    explanation: 'I_sphere / I_cyl = (2/5 mR²) / (1/2 mR²) = 4/5.',
    explainerSlug: 'flywheel-gyroscope',
  },
  {
    id: 'me-6',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mock Test 1 Q48",
    marks: 2,
    prompt:
      'A uniform cabinet of mass 200 kg, height 3 m, and width 1.2 m stands on a floor. A horizontal push P is applied at mid-height (1.5 m above the floor). For tipping to impend before slipping (g = 9.81 m/s²), find minimum force P (N) and minimum static friction coefficient μ.',
    options: ['981 and 0.5', '785 and 0.4', '200 and 0.3', '785 and 0.6'],
    correctIndex: 1,
    explanation:
      'Taking moments about the front edge: P × 1.5 = W × (1.2/2) = (200 × 9.81) × 0.6 ⇒ P = 784.8 N ≈ 785 N. To avoid sliding, μ ≥ P/W = 0.6 / 1.5 = 0.4.',
    explainerSlug: 'friction-belt-wedge',
  },
  {
    id: 'me-7',
    sectionId: 'mechanics',
    source: "Trishna's GATE ME • Mock Test 3 Q45",
    marks: 2,
    prompt:
      'A 100 N block rests on a horizontal floor (μ_s = 0.3, μ_k = 0.25). A horizontal force P = 5t N (t in seconds) acts from t = 0. Taking g = 9.81 m/s², find the velocity (m/s) of the block at t = 8 s.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 1.962, toleranceAbs: 0.06, unit: 'm/s' },
    explanation:
      'Static friction max = 0.3 × 100 = 30 N, so motion starts at 5t = 30 ⇒ t = 6 s. From t = 6 to 8 s, kinetic friction is 25 N: Impulse J = ∫₆⁸(5t − 25) dt = [2.5t² − 25t]₆⁸ = 20 N·s. Velocity v = J / m = 20 / (100/9.81) = 1.962 m/s.',
  },

  // Unit II — Strength of Materials
  {
    id: 'som-1',
    sectionId: 'som',
    source: "Trishna's GATE ME • SOM Test 1 Q5",
    marks: 1,
    prompt:
      'A 20 m long steel rod (α = 12 × 10⁻⁶ /°C) is heated by 60°C without restraint. What is its free linear expansion (mm)?',
    options: ['9.6', '9.6 × 10⁻³', '14.4', '14.4 × 10⁻³'],
    correctIndex: 2,
    explanation: 'ΔL = L α ΔT = 20,000 mm × 12 × 10⁻⁶ × 60 = 14.4 mm.',
  },
  {
    id: 'som-2',
    sectionId: 'som',
    source: "Trishna's GATE ME • SOM Test 1 Q10",
    marks: 1,
    prompt:
      'In a 2D principal stress state, one principal stress is thrice the other (both same sign). If the maximum in-plane shear stress is τ_max, what is the maximum principal stress?',
    options: ['τ_max', '1.5 τ_max', '3 τ_max', '6 τ_max'],
    correctIndex: 2,
    explanation: 'With σ₁ = 3σ₂, τ_max = (3σ₂ − σ₂)/2 = σ₂ ⇒ σ₁ = 3σ₂ = 3 τ_max.',
    explainerSlug: 'mohrs-circle-stress',
  },
  {
    id: 'som-3',
    sectionId: 'som',
    source: "Trishna's GATE ME • SOM Test 1 Q14",
    marks: 1,
    prompt:
      'A circular shaft is subjected simultaneously to torque T = 40 kN·m and bending moment M = 60 kN·m. What is the equivalent twisting moment T_e (kN·m)?',
    options: ['50', '56', '40', '72'],
    correctIndex: 3,
    explanation: 'T_e = √(M² + T²) = √(60² + 40²) = √5200 = 72.11 kN·m ≈ 72 kN·m.',
    explainerSlug: 'torsion-pressure-vessels',
  },
  {
    id: 'som-4',
    sectionId: 'som',
    source: "Trishna's GATE ME • SOM Test 2 Q13",
    marks: 1,
    prompt:
      'At a critical point, the in-plane principal stresses are −20 MPa and −100 MPa. Yielding begins under the Maximum Shear Stress (Tresca) criterion across these two axes when the tensile yield strength S_y equals:',
    options: ['40 MPa', '60 MPa', '120 MPa', '80 MPa'],
    correctIndex: 3,
    explanation:
      'Using the shear difference across the two given stresses |σ₁ − σ₂| = |−20 − (−100)| = 80 MPa ≤ S_y ⇒ S_y = 80 MPa.',
    explainerSlug: 'failure-theories-yield',
  },
  {
    id: 'som-5',
    sectionId: 'som',
    source: "Trishna's GATE ME • SOM Test 4 Q2",
    marks: 1,
    prompt:
      'Three circular shafts connected in series have torsional stiffnesses of 40, 20, and 30 N·m/rad. Under an applied torque of 12 N·m, what is the total angle of twist (rad)?',
    options: ['0.7 rad', '0.9 rad', '1.3 rad', '1.5 rad'],
    correctIndex: 2,
    explanation:
      'Angles of twist add in series: θ = T(1/k₁ + 1/k₂ + 1/k₃) = 12(1/40 + 1/20 + 1/30) = 12(13/120) = 1.3 rad.',
    explainerSlug: 'torsion-pressure-vessels',
  },
  {
    id: 'som-6',
    sectionId: 'som',
    source: "Trishna's GATE ME • Mock Test 1 Q41",
    marks: 2,
    prompt:
      'A shaft in pure torsion develops a maximum shear stress of 80 MPa. If the material tensile yield strength is S_yt = 300 MPa, find the factor of safety by the Maximum Distortion Energy (Von Mises) theory.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 2.165, toleranceAbs: 0.06 },
    explanation:
      'Pure shear has σ₁ = +80 MPa, σ₂ = −80 MPa. Von Mises stress σ_vm = √(σ₁² − σ₁σ₂ + σ₂²) = √3 × 80 = 138.56 MPa. FOS = 300 / 138.56 = 2.165.',
    explainerSlug: 'failure-theories-yield',
  },
  {
    id: 'som-7',
    sectionId: 'som',
    source: "Trishna's GATE ME • Mock Test 4 Q41",
    marks: 2,
    prompt:
      'A plane stress element experiences σ_x = 100 MPa, σ_y = −20 MPa, and τ_xy = 45 MPa. If the shear yield strength S_sy = 110 MPa, what is the factor of safety under Tresca theory?',
    options: ['1.467', '1.732', '2.000', '2.431'],
    correctIndex: 0,
    explanation:
      'τ_max = √(((100 − (−20))/2)² + 45²) = √(60² + 45²) = 75 MPa. Factor of safety = S_sy / τ_max = 110 / 75 = 1.467.',
    explainerSlug: 'mohrs-circle-stress',
  },

  // Unit III — Theory of Machines, Vibrations & Design
  {
    id: 'tom-1',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • TOM Test 1 Q5",
    marks: 1,
    prompt:
      'A spring-mass system of mass m = 3 kg resonates with a natural time period of T = 0.25 s. What is the spring stiffness k (N/m)?',
    options: ['1646', '2039', '1895', '1234'],
    correctIndex: 2,
    explanation: 'ω_n = 2π/T = 8π rad/s. Stiffness k = m ω_n² = 3 × (8π)² = 192π² ≈ 1895 N/m.',
    explainerSlug: 'sdof-free-damped-vibration',
  },
  {
    id: 'tom-2',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • TOM Test 1 Q29",
    marks: 2,
    prompt:
      'In an epicyclic gear train, a fixed internal ring gear P has 120 teeth and meshes with a planet gear Q having 30 teeth carried on arm R. If arm R makes 3 revolutions, how many revolutions does planet gear Q make?',
    options: ['12', '15', '18', '20'],
    correctIndex: 1,
    explanation:
      'Relative to arm R: (N_Q − N_R)/(N_P − N_R) = +T_P/T_Q = 120/30 = 4? With internal ring P meshing externally-internally: (N_Q − 3)/(0 − 3) = −120/30 ⇒ N_Q − 3 = 12 ⇒ N_Q = 15 revolutions.',
    explainerSlug: 'epicyclic-gear-trains',
  },
  {
    id: 'tom-3',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • TOM Test 2 Q4",
    marks: 1,
    prompt:
      'A multi-disc clutch has 8 discs on the driving shaft and 7 discs on the driven shaft. How many pairs of friction contact surfaces are active?',
    options: ['30', '13', '15', '14'],
    correctIndex: 3,
    explanation: 'Active friction contact pairs n = n₁ + n₂ − 1 = 8 + 7 − 1 = 14.',
  },
  {
    id: 'tom-4',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • Vibrations Test 4 Q8",
    marks: 1,
    prompt:
      'The magnification factor of a damped SDOF system at resonance (ω = ω_n) is measured as 15. What is its damping ratio ζ?',
    options: ['0.0667', '0.0334', '0.0167', '0.0116'],
    correctIndex: 1,
    explanation: 'At ω = ω_n, MF = 1/(2ζ) = 15 ⇒ ζ = 1/30 ≈ 0.0333.',
    explainerSlug: 'forced-vibration-resonance',
  },
  {
    id: 'tom-5',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • TOM Test 3 Q1",
    marks: 1,
    prompt:
      'In a single-slider crank chain (Link 1: frame, Link 2: crank, Link 3: connecting rod, Link 4: slider), which link is fixed to form the Whitworth quick-return mechanism?',
    options: ['Link 1 (frame)', 'Link 2 (crank)', 'Link 3 (connecting rod)', 'Link 4 (slider)'],
    correctIndex: 1,
    explanation:
      'Fixing the crank (Link 2) produces the second inversion of the single-slider crank chain: the Whitworth quick-return mechanism (and rotary engine).',
    explainerSlug: 'grashof-four-bar',
  },
  {
    id: 'tom-6',
    sectionId: 'tom-design',
    source: "Trishna's GATE ME • Mock Test 2 Q50",
    marks: 2,
    prompt:
      'A damped SDOF system has m = 10 kg, k = 6250 N/m, and c = 10 N·s/m, excited by F(t) = 10 cos(25t) N. Find its steady-state vibration amplitude (mm).',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 40, toleranceAbs: 0.5, unit: 'mm' },
    explanation:
      'Natural frequency ω_n = √(6250/10) = 25 rad/s, which equals the forcing frequency ω = 25 rad/s (resonance). Amplitude X = F₀ / (cω) = 10 / (10 × 25) = 0.04 m = 40 mm.',
    explainerSlug: 'forced-vibration-resonance',
  },

  // Unit IV — Fluid Mechanics & Machinery
  {
    id: 'fm-1',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Fluid Mech Test 1 Q4",
    marks: 1,
    prompt:
      'A spherical water droplet of diameter 2 mm has surface tension σ = 0.073 N/m. What is the excess internal gauge pressure inside the droplet (N/m²)?',
    options: ['146', '292', '73', '584'],
    correctIndex: 0,
    explanation: 'For a liquid droplet, ΔP = 4σ/d = (4 × 0.073) / 0.002 = 146 N/m².',
  },
  {
    id: 'fm-2',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Fluid Mech Test 1 Q27",
    marks: 1,
    prompt:
      'Frictional head loss in a pipe of length L and diameter D carrying discharge Q is H. Assuming constant friction factor f, what is the head loss in a pipe of length L and diameter 2D carrying 3Q?',
    options: ['9H/8', 'H/32', '9H/32', 'H/8'],
    correctIndex: 2,
    explanation:
      'Darcy-Weisbach gives h_f = 8fLQ² / (π²gD⁵) ∝ Q²/D⁵. Thus h₂/H = 3² / 2⁵ = 9/32 ⇒ h₂ = 9H/32.',
    explainerSlug: 'pipe-flow-moody',
  },
  {
    id: 'fm-3',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Fluid Mech Test 2 Q18",
    marks: 1,
    prompt:
      'A boundary layer velocity profile is approximated linearly as u/U = y/δ. What is the shape factor H = δ*/θ?',
    options: ['2.5', '2', '4', '3'],
    correctIndex: 3,
    explanation:
      'δ* = ∫₀^δ (1 − y/δ) dy = δ/2, and θ = ∫₀^δ (y/δ)(1 − y/δ) dy = δ/6. Shape factor H = δ*/θ = (δ/2)/(δ/6) = 3.',
    explainerSlug: 'boundary-layer-growth',
  },
  {
    id: 'fm-4',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Fluid Mech Test 4 Q3",
    marks: 1,
    prompt:
      'What is the maximum theoretical efficiency of hydraulic power transmission through a pipe?',
    options: ['60%', '50%', '100%', '66.67%'],
    correctIndex: 3,
    explanation:
      'Maximum power is transmitted when frictional head loss equals one-third of supply head (h_f = H/3), giving η_max = (H − H/3)/H = 2/3 = 66.67%.',
    explainerSlug: 'pipe-flow-moody',
  },
  {
    id: 'fm-5',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Fluid Mech Test 4 Q25",
    marks: 2,
    prompt:
      'Atmospheric pressure is 101.3 kPa and water vapour pressure head is 2.6 m (abs). Neglecting kinetic head and suction losses, what is the maximum height above tail race at which a Francis turbine runner can be placed without cavitation (γ_w = 9.81 kN/m³)?',
    options: ['2.6 m', '4.31 m', '7.72 m', '5.62 m'],
    correctIndex: 2,
    explanation:
      'At cavitation onset (σ = 0 limit here), Z_max = P_atm/(ρg) − h_v = 101.3/9.81 − 2.6 = 10.326 − 2.6 = 7.726 m ≈ 7.72 m.',
    explainerSlug: 'pump-cavitation-npsh',
  },
  {
    id: 'fm-6',
    sectionId: 'fluids',
    source: "Trishna's GATE ME • Mock Test 5 Q46",
    marks: 2,
    prompt:
      'Fully developed laminar flow in a pipe produces head loss h₁. If volume flow rate Q is doubled and diameter D is halved for the same fluid and length, what is h₂/h₁?',
    options: ['16', '32', '64', '128'],
    correctIndex: 1,
    explanation:
      'Hagen-Poiseuille head loss h_f = 128μLQ / (πρgD⁴) ∝ Q / D⁴. Doubling Q and halving D gives h₂/h₁ = 2 / (1/2)⁴ = 2 × 16 = 32.',
    explainerSlug: 'pipe-flow-moody',
  },

  // Unit V — Heat Transfer & RAC
  {
    id: 'ht-1',
    sectionId: 'heat-transfer',
    source: "Trishna's GATE ME • Heat Transfer Test 1 Q2",
    marks: 1,
    prompt:
      'A hollow cylinder has an inner surface area of 1000 mm² and outer surface area of 2000 mm². What is its logarithmic mean area A_m (mm²)?',
    options: ['1443', '1000', '1243', '1343'],
    correctIndex: 0,
    explanation:
      'A_m = (A₂ − A₁) / ln(A₂/A₁) = (2000 − 1000) / ln(2) = 1000 / 0.69315 = 1442.7 mm² ≈ 1443 mm².',
    explainerSlug: 'conduction-critical-radius',
  },
  {
    id: 'ht-2',
    sectionId: 'heat-transfer',
    source: "Trishna's GATE ME • Heat Transfer Test 1 Q25",
    marks: 2,
    prompt:
      'A spherical vessel of outer diameter 8 cm is covered with insulation of k = 0.3 W/m·K and exposed to air at h = 6 W/m²·K. What is the critical thickness of insulation?',
    options: ['8 cm', '4 cm', '6 cm', '10 cm'],
    correctIndex: 2,
    explanation:
      'For a sphere, critical radius r_c = 2k/h = 2(0.3)/6 = 0.10 m = 10 cm. Outer vessel radius r₁ = 4 cm, so critical thickness t_c = 10 − 4 = 6 cm.',
    explainerSlug: 'conduction-critical-radius',
  },
  {
    id: 'ht-3',
    sectionId: 'heat-transfer',
    source: "Trishna's GATE ME • Heat Transfer Test 3 Q25",
    marks: 1,
    prompt:
      'A closed circular cylinder has base A₁, curved side wall A₂, and top disk A₃. If the view factor between the two flat ends is F₁₃ = 0.15, what is the view factor F₁₂ from the base to the curved wall?',
    options: ['0', '1', '0.85', '0.15'],
    correctIndex: 2,
    explanation:
      'Because the base A₁ is flat, F₁₁ = 0. By summation in an enclosure, F₁₁ + F₁₂ + F₁₃ = 1 ⇒ F₁₂ = 1 − 0.15 = 0.85.',
    explainerSlug: 'radiation-shields-view-factor',
  },
  {
    id: 'ht-4',
    sectionId: 'heat-transfer',
    source: "Trishna's GATE ME • Mock Test 2 Q54",
    marks: 2,
    prompt:
      'A composite plane wall consists of two equal-thickness slabs with thermal conductivities 6k and 4k. Their outer surfaces are maintained at 1000 K and 350 K respectively. Find the steady-state interface temperature (K).',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 740, toleranceAbs: 2, unit: 'K' },
    explanation:
      'Steady conduction flux equality gives 6k(1000 − T_i)/L = 4k(T_i − 350)/L ⇒ 6000 − 6T_i = 4T_i − 1400 ⇒ 10T_i = 7400 ⇒ T_i = 740 K.',
    explainerSlug: 'conduction-critical-radius',
  },
  {
    id: 'ht-5',
    sectionId: 'heat-transfer',
    source: "Trishna's GATE ME • HT & RAC Test 4 Q22",
    marks: 1,
    prompt:
      'In simultaneous heat and mass transfer over a surface, temperature and concentration boundary layer profiles become identical when:',
    options: ['Pr = 1', 'Nu = 1', 'Le = 1', 'Sc = 1'],
    correctIndex: 2,
    explanation:
      'When Lewis number Le = α / D_AB = 1, thermal diffusivity equals mass diffusivity, making the dimensionless energy and species boundary-layer equations identical.',
  },

  // Unit VI — Thermodynamics & Power Engineering
  {
    id: 'th-1',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Thermo Test 1 Q4",
    marks: 1,
    prompt:
      'Two reversible refrigerators with COP₁ = 4 and COP₂ = 3 operate in series across an intermediate temperature reservoir. What is the combined COP of the cascade system?',
    options: ['3.25', '4', '3', '1.5'],
    correctIndex: 3,
    explanation:
      'For two refrigerators in series, 1/COP_net = 1/COP₁ + 1/COP₂ + 1/(COP₁·COP₂) ⇒ COP_net = (4 × 3)/(1 + 4 + 3) = 12/8 = 1.5.',
    explainerSlug: 'heat-engine-carnot-cop',
  },
  {
    id: 'th-2',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Thermo Test 2 Q10",
    marks: 1,
    prompt: 'Incorporating regenerative feedwater heating into a Rankine steam cycle always:',
    options: [
      'increases condenser dryness fraction',
      'increases the mean temperature of heat addition',
      'decreases cycle thermal efficiency',
      'increases specific net work output per kg of boiler steam',
    ],
    correctIndex: 1,
    explanation:
      'Regeneration raises the feedwater temperature entering the boiler, eliminating low-temperature external heat addition and raising the mean temperature of heat addition T_m1 (increasing η_th).',
    explainerSlug: 'rankine-cycle-modifications',
  },
  {
    id: 'th-3',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Thermo Test 2 Q16",
    marks: 2,
    prompt:
      'In an ideal regenerative Rankine cycle with one open feedwater heater (FWH), turbine inlet is h₁ = 2880 kJ/kg, bleed is h₂ = 2573 kJ/kg, condenser inlet is h₃ = 2106 kJ/kg, condenser outlet is h₅ = 200 kJ/kg, and FWH outlet is h₆ = 640 kJ/kg. Find bleed fraction m_b (kg/kg) and net turbine work (kJ/kg).',
    options: ['0.185 and 774', '0.185 and 687.4', '0.241 and 687.3', '0.241 and 786.3'],
    correctIndex: 1,
    explanation:
      'Energy balance on open FWH: m_b h₂ + (1 − m_b) h₅ = h₆ ⇒ m_b = (640 − 200)/(2573 − 200) = 0.1854. Turbine work W_T = (2880 − 2573) + (1 − 0.1854)(2573 − 2106) = 307 + 380.4 = 687.4 kJ/kg.',
    explainerSlug: 'rankine-cycle-modifications',
  },
  {
    id: 'th-4',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Thermo Test 3 Q5",
    marks: 1,
    prompt:
      'What is the ratio of the efficiency of an ideal Brayton cycle operating for maximum net work to that of a Carnot cycle operating between the same temperature limits of 310 K and 1050 K?',
    options: ['0.65', '0.75', '0.85', '0.95'],
    correctIndex: 0,
    explanation:
      'η_Brayton,maxW = 1 − √(T_min/T_max) = 1 − √(310/1050) = 0.4567; η_Carnot = 1 − 310/1050 = 0.7048. Ratio = 0.4567 / 0.7048 ≈ 0.648 ≈ 0.65.',
    explainerSlug: 'brayton-cycle-modifications',
  },
  {
    id: 'th-5',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Thermo Test 4 Q28",
    marks: 1,
    prompt:
      'A single-stage reciprocating compressor has clearance ratio c = 0.08. Specific volumes at suction and delivery states are 0.05 m³/kg and 0.025 m³/kg respectively. What is its volumetric efficiency?',
    options: ['76%', '92%', '37%', '47.5%'],
    correctIndex: 1,
    explanation:
      'η_vol = 1 + c − c(v₁/v₂) = 1 + 0.08 − 0.08 × (0.05 / 0.025) = 1.08 − 0.16 = 0.92 = 92%.',
    explainerSlug: 'air-compressors-atd',
  },
  {
    id: 'th-6',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Power Engg Test 5 Q5",
    marks: 1,
    prompt:
      'The thermal efficiency of a simple Brayton gas turbine plant improves upon adding an ideal regenerator primarily because:',
    options: [
      'compressor work input is reduced',
      'external heat required to be supplied is reduced',
      'turbine gross work output is increased',
      'heat rejected to the cold sink is increased',
    ],
    correctIndex: 1,
    explanation:
      'With an ideal regenerator, compressor work and turbine work stay unchanged (neglecting Δp), while turbine exhaust preheats compressed air, lowering external Q_in.',
    explainerSlug: 'brayton-cycle-modifications',
  },
  {
    id: 'th-7',
    sectionId: 'thermo',
    source: "Trishna's GATE ME • Mock Test 4 Q21",
    marks: 2,
    prompt:
      'Two reversible heat engines operate in series between a 1000 K source and a 300 K sink and have equal thermal efficiencies. Find the work ratio W₁ / W₂.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 1.826, toleranceAbs: 0.04 },
    explanation:
      'Equal efficiencies require intermediate temperature T = √(1000 × 300) = 547.72 K. Since η₁ = η₂, W₁/W₂ = Q₁/Q₂ = T₁/T = 1000 / 547.72 = √(10/3) ≈ 1.8257.',
    explainerSlug: 'heat-engine-carnot-cop',
  },

  // Unit VII — Manufacturing & Materials
  {
    id: 'mf-1',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 1 Q3",
    marks: 1,
    prompt: 'In true centrifugal casting, lighter dross and slag impurities tend to be:',
    options: [
      'uniformly distributed throughout the wall',
      'forced toward the outer surface',
      'trapped near the mean radius',
      'collected at the inner bore (center) of the casting',
    ],
    correctIndex: 3,
    explanation:
      'High centrifugal acceleration throws denser molten metal outward, forcing lighter oxides and slag toward the inner bore where they can be machined off.',
    explainerSlug: 'casting-forming-mechanics',
  },
  {
    id: 'mf-2',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 1 Q5",
    marks: 1,
    prompt:
      'Which oxygen-to-acetylene volume ratio at the torch represents a carburising (reducing) oxy-acetylene flame?',
    options: ['0.5 : 1', '0.9 : 1', '1 : 1', '1 : 2'],
    correctIndex: 1,
    explanation:
      'Typical gas welding ratios: Neutral ≈ 1.0 : 1, Carburising ≈ 0.85–0.95 : 1 (excess C₂H₂), Oxidising ≈ 1.2–1.5 : 1.',
  },
  {
    id: 'mf-3',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 2 Q18",
    marks: 2,
    prompt:
      'A metal strip is rolled from 4 mm thickness down to 3 mm in one pass between rolls of diameter 300 mm (R = 150 mm). What are the angle of bite α and projected arc of contact length L?',
    options: ['3.22°, 11.5 mm', '4.68°, 12.25 mm', '4.93°, 12.75 mm', '5.14°, 13.25 mm'],
    correctIndex: 1,
    explanation:
      'Draft Δh = 1 mm, roll radius R = 150 mm. Projected contact length L ≈ √(R Δh) = √150 = 12.25 mm, and cos α = 1 − 1/150 ⇒ α ≈ 4.68°.',
    explainerSlug: 'casting-forming-mechanics',
  },
  {
    id: 'mf-4',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 3 Q3",
    marks: 1,
    prompt:
      'At room temperature, maximum carbon solubility in α-ferrite is 0.022% and cementite (Fe₃C) contains 6.7% carbon. By the lever rule, what is the weight fraction of Fe₃C in a 0.45% C steel?',
    options: ['58%', '6.4%', '5.6%', '64%'],
    correctIndex: 1,
    explanation: 'W_Fe3C = (0.45 − 0.022) / (6.7 − 0.022) = 0.428 / 6.678 ≈ 0.0641 = 6.4%.',
    explainerSlug: 'fe-c-phase-diagram',
  },
  {
    id: 'mf-5',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 3 Q16",
    marks: 1,
    prompt:
      'Standard full annealing heats carbon steel 50°C–75°C above the upper critical temperature (A₃) followed by slow furnace cooling. This is applied to:',
    options: [
      'Only hypoeutectoid steels',
      'Only hypereutectoid steels',
      'Both hypoeutectoid and hypereutectoid steels',
      'Neither hypoeutectoid nor hypereutectoid steels',
    ],
    correctIndex: 0,
    explanation:
      'Full annealing above A₃ is used for hypoeutectoid steels; heating hypereutectoid steels above A_cm followed by slow cooling forms a brittle proeutectoid cementite network along grain boundaries (process/spheroidize annealing above A₁ is used instead).',
    explainerSlug: 'steel-heat-treatment',
  },
  {
    id: 'mf-6',
    sectionId: 'manufacturing',
    source: "Trishna's GATE ME • Mfg Test 5 Q2",
    marks: 1,
    prompt:
      'In orthogonal metal cutting, the shear plane angle φ = 25° and tool orthogonal rake angle γ = 10°. What is the chip thickness ratio r = t / t_c?',
    options: ['0.5516', '1.8126', '0.4375', '2.2855'],
    correctIndex: 2,
    explanation: 'r = sin φ / cos(φ − γ) = sin(25°) / cos(25° − 10°) = 0.4226 / 0.9659 ≈ 0.4375.',
    explainerSlug: 'merchants-cutting-circle',
  },

  // Unit VIII — Industrial Engineering & OR
  {
    id: 'ie-1',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • IE Test 1 Q3",
    marks: 1,
    prompt:
      'In a PERT network, an activity has optimistic time t_o = 15 days, most likely time t_m = 20 days, and pessimistic time t_p = 27 days. What is its variance (days²)?',
    options: ['4', '7', '5', '12'],
    correctIndex: 0,
    explanation: 'Variance σ² = ((t_p − t_o)/6)² = ((27 − 15)/6)² = 2² = 4 days².',
    explainerSlug: 'pert-cpm-critical-path',
  },
  {
    id: 'ie-2',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • IE Test 1 Q6",
    marks: 1,
    prompt:
      'If the fixed cost triples while unit selling price and unit variable cost stay constant, the break-even quantity becomes:',
    options: [
      'thrice the original quantity',
      'the same as original',
      '1/3 of the original quantity',
      'six times the original quantity',
    ],
    correctIndex: 0,
    explanation:
      'Break-even Q_BEP = F / (P − V) is directly proportional to fixed cost F, so tripling F triples Q_BEP.',
  },
  {
    id: 'ie-3',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • IE Test 2 Q14",
    marks: 1,
    prompt:
      'In an M/M/1 queueing toll booth, vehicles arrive at Poisson rate λ = 4/hr and mean exponential service time is 10 minutes. What is the traffic intensity ρ?',
    options: ['1.5', '1.2', '0.95', '0.67'],
    correctIndex: 3,
    explanation:
      'Service rate μ = 60 / 10 = 6/hr. Traffic intensity (utilization) ρ = λ / μ = 4 / 6 ≈ 0.67.',
    explainerSlug: 'eoq-inventory-queueing',
  },
  {
    id: 'ie-4',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • OR Test 4 Q10",
    marks: 1,
    prompt:
      'A PERT activity has variance equal to 1 hr², and both its expected time t_e and most likely time t_m equal 10 hrs. What is its optimistic time t_o (hrs)?',
    options: ['13', '10', '9', '7'],
    correctIndex: 3,
    explanation:
      'σ² = 1 ⇒ (t_p − t_o)/6 = 1 ⇒ t_p − t_o = 6. With t_e = (t_o + 4(10) + t_p)/6 = 10, t_o + t_p = 20 ⇒ t_o = 7 hrs.',
    explainerSlug: 'pert-cpm-critical-path',
  },
  {
    id: 'ie-5',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • OR Test 4 Q16",
    marks: 1,
    prompt:
      'What is the necessary and sufficient condition for a transportation problem with m sources (supplies a_i) and n destinations (demands b_j) to be balanced?',
    options: ['m = n', 'Σa_i = Σb_j', 'Σa_i = m + n − 1', 'Σb_j = m + n'],
    correctIndex: 1,
    explanation:
      'A transportation problem is balanced (having a feasible solution with no dummy row/column) iff total supply equals total demand: Σa_i = Σb_j.',
  },
  {
    id: 'ie-6',
    sectionId: 'industrial',
    source: "Trishna's GATE ME • Mock Test 2 Q49",
    marks: 2,
    prompt:
      'Maximize Z = 3x + 8y subject to x + y ≤ 7, x + 2y ≤ 4, and x, y ≥ 0. Find the optimal value Z_max.',
    options: [],
    correctIndex: -1,
    natAnswer: { target: 16, toleranceAbs: 0.05 },
    explanation:
      'Since x, y ≥ 0, x + 2y ≤ 4 automatically implies x + y ≤ 4 ≤ 7, so feasible corner points are (0,0), (4,0), and (0,2). Z(4,0) = 12 and Z(0,2) = 16 ⇒ Z_max = 16.',
    explainerSlug: 'graphical-simplex-lp',
  },
];
