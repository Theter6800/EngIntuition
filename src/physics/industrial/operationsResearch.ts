export interface LpVertex {
  x1: number;
  x2: number;
  zObj: number;
  isOptimal: boolean;
}

export interface GraphicalLpResult {
  c1: number;
  c2: number;
  rhsMachine: number;
  rhsLabor: number;
  rhsMaterial: number;
  vertices: LpVertex[];
  optX1: number;
  optX2: number;
  optZ: number;
  isUniqueOptimum: boolean;
}

export interface PertActivityOut {
  id: string;
  pred: string[];
  te: number;
  sigma: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  isCritical: boolean;
}

export interface PertCpmResult {
  projectDuration: number;
  projectStdDev: number;
  targetTime: number;
  probOnTimePct: number;
  criticalPathIds: string[];
  activities: PertActivityOut[];
}

export interface EoqQueueResult {
  annualDemandD: number;
  orderingCostCo: number;
  holdingCostCh: number;
  eoqUnits: number;
  ordersPerYear: number;
  minTotalInvCost: number;
  arrivalLambda: number;
  serviceMu: number;
  utilizationRho: number;
  isStableQueue: boolean;
  lqEntities: number;
  lsEntities: number;
  wqHours: number;
  wsHours: number;
  eoqCurve: Array<{ q: number; ordCost: number; holdCost: number; totCost: number }>;
  queueCurve: Array<{ rho: number; lq: number }>;
}

/**
 * Solves a 2-variable GATE Linear Program max Z = c1*x1 + c2*x2 over 3 resource bounds
 * using exact half-plane intersection vertex enumeration.
 */
export function solveGraphicalLp(
  c1: number,
  c2: number,
  rhsMachine: number,
  rhsLabor: number,
  rhsMaterial: number,
): GraphicalLpResult {
  // Constraints:
  //   1) 2*x1 + 1*x2 <= rhsMachine
  //   2) 1*x1 + 2*x2 <= rhsLabor
  //   3) 1*x1 + 1*x2 <= rhsMaterial
  //   4) x1 >= 0, x2 >= 0
  const lines = [
    { a: 2, b: 1, r: Math.max(10, rhsMachine) },
    { a: 1, b: 2, r: Math.max(10, rhsLabor) },
    { a: 1, b: 1, r: Math.max(10, rhsMaterial) },
    { a: 1, b: 0, r: 0 }, // x1 = 0 boundary
    { a: 0, b: 1, r: 0 }, // x2 = 0 boundary
  ];

  const isFeasible = (x1: number, x2: number) =>
    x1 >= -1e-6 &&
    x2 >= -1e-6 &&
    2 * x1 + x2 <= lines[0].r + 1e-6 &&
    x1 + 2 * x2 <= lines[1].r + 1e-6 &&
    x1 + x2 <= lines[2].r + 1e-6;

  const candidates: Array<{ x1: number; x2: number }> = [];
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const l1 = lines[i];
      const l2 = lines[j];
      const det = l1.a * l2.b - l2.a * l1.b;
      if (Math.abs(det) < 1e-7) continue;
      const x1 = (l1.r * l2.b - l2.r * l1.b) / det;
      const x2 = (l1.a * l2.r - l2.a * l1.r) / det;
      if (isFeasible(x1, x2)) {
        const dup = candidates.some((p) => Math.hypot(p.x1 - x1, p.x2 - x2) < 1e-4);
        if (!dup) candidates.push({ x1: Math.max(0, x1), x2: Math.max(0, x2) });
      }
    }
  }

  // Sort counterclockwise around centroid for convex polygon plotting
  const cx = candidates.reduce((s, p) => s + p.x1, 0) / Math.max(1, candidates.length);
  const cy = candidates.reduce((s, p) => s + p.x2, 0) / Math.max(1, candidates.length);
  candidates.sort((a, b) => Math.atan2(a.x2 - cy, a.x1 - cx) - Math.atan2(b.x2 - cy, b.x1 - cx));

  const zVals = candidates.map((p) => c1 * p.x1 + c2 * p.x2);
  const optZ = Math.max(...zVals);
  const optVerticesCount = zVals.filter((z) => Math.abs(z - optZ) < 1e-4).length;

  const vertices: LpVertex[] = candidates.map((p, idx) => ({
    x1: p.x1,
    x2: p.x2,
    zObj: zVals[idx],
    isOptimal: Math.abs(zVals[idx] - optZ) < 1e-4,
  }));
  const firstOpt = vertices.find((v) => v.isOptimal) ?? { x1: 0, x2: 0, zObj: 0 };

  return {
    c1,
    c2,
    rhsMachine,
    rhsLabor,
    rhsMaterial,
    vertices,
    optX1: firstOpt.x1,
    optX2: firstOpt.x2,
    optZ,
    isUniqueOptimum: optVerticesCount === 1,
  };
}

function normalCdfApprox(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z >= 0 ? 1 - p : p;
}

/**
 * Solves a 6-activity PERT/CPM network forward & backward pass, floats,
 * critical path variance, and target completion probability.
 */
export function solvePertCpm(
  durB: number,
  durC: number,
  durE: number,
  pessimisticCMargin: number,
  targetTime: number,
): PertCpmResult {
  const defs = [
    { id: 'A', pred: [] as string[], to: 2, tm: 3, tp: 4 },
    { id: 'B', pred: ['A'], to: durB - 1, tm: durB, tp: durB + 1 },
    { id: 'C', pred: ['A'], to: Math.max(1, durC - 1), tm: durC, tp: durC + pessimisticCMargin },
    { id: 'D', pred: ['B'], to: 3, tm: 4, tp: 5 },
    { id: 'E', pred: ['B', 'C'], to: Math.max(1, durE - 1), tm: durE, tp: durE + 1 },
    { id: 'F', pred: ['D', 'E'], to: 2, tm: 3, tp: 4 },
  ];

  const map = new Map<string, PertActivityOut>();
  for (const d of defs) {
    const te = (d.to + 4 * d.tm + d.tp) / 6;
    const sigma = (d.tp - d.to) / 6;
    const es = d.pred.length === 0 ? 0 : Math.max(...d.pred.map((pid) => map.get(pid)!.ef));
    const ef = es + te;
    map.set(d.id, {
      id: d.id,
      pred: d.pred,
      te,
      sigma,
      es,
      ef,
      ls: 0,
      lf: 0,
      totalFloat: 0,
      isCritical: false,
    });
  }

  const projectDuration = Math.max(...Array.from(map.values()).map((a) => a.ef));
  for (let i = defs.length - 1; i >= 0; i--) {
    const id = defs[i].id;
    const item = map.get(id)!;
    const succs = Array.from(map.values()).filter((a) => a.pred.includes(id));
    item.lf = succs.length === 0 ? projectDuration : Math.min(...succs.map((s) => s.ls));
    item.ls = item.lf - item.te;
    item.totalFloat = Math.max(0, item.ls - item.es);
    item.isCritical = item.totalFloat < 1e-4;
  }

  const activities = Array.from(map.values());
  const critical = activities.filter((a) => a.isCritical);
  const variance = critical.reduce((sum, a) => sum + a.sigma * a.sigma, 0);
  const projectStdDev = Math.sqrt(Math.max(1e-6, variance));
  const z = (targetTime - projectDuration) / projectStdDev;

  return {
    projectDuration,
    projectStdDev,
    targetTime,
    probOnTimePct: normalCdfApprox(z) * 100,
    criticalPathIds: critical.map((c) => c.id),
    activities,
  };
}

/**
 * Solves Harris EOQ Inventory Cost Minimization and M/M/1 Single-Server Queueing metrics.
 */
export function solveEoqAndQueue(
  annualDemandD: number,
  orderingCostCo: number,
  holdingCostCh: number,
  arrivalLambda: number,
  serviceMu: number,
): EoqQueueResult {
  const d = Math.max(100, annualDemandD);
  const co = Math.max(5, orderingCostCo);
  const ch = Math.max(0.5, holdingCostCh);
  const eoqUnits = Math.sqrt((2 * d * co) / ch);
  const ordersPerYear = d / eoqUnits;
  const minTotalInvCost = Math.sqrt(2 * d * co * ch);

  const eoqCurve: EoqQueueResult['eoqCurve'] = [];
  for (let f = 0.35; f <= 2.2 + 1e-6; f += 0.15) {
    const q = eoqUnits * f;
    const ordCost = (d / q) * co;
    const holdCost = (q / 2) * ch;
    eoqCurve.push({ q, ordCost, holdCost, totCost: ordCost + holdCost });
  }

  const mu = Math.max(1, serviceMu);
  const lam = Math.max(0.5, arrivalLambda);
  const rho = lam / mu;
  const isStableQueue = rho < 0.99;
  const safeRho = Math.min(0.98, rho);
  const lqEntities = (safeRho * safeRho) / (1 - safeRho);
  const lsEntities = safeRho / (1 - safeRho);
  const wqHours = lam > 0 ? lqEntities / lam : 0;
  const wsHours = 1 / Math.max(0.05, mu - lam);

  const queueCurve: Array<{ rho: number; lq: number }> = [];
  for (let r = 0.1; r <= 0.94; r += 0.06) {
    queueCurve.push({ rho: r, lq: (r * r) / (1 - r) });
  }

  return {
    annualDemandD: d,
    orderingCostCo: co,
    holdingCostCh: ch,
    eoqUnits,
    ordersPerYear,
    minTotalInvCost,
    arrivalLambda: lam,
    serviceMu: mu,
    utilizationRho: rho,
    isStableQueue,
    lqEntities,
    lsEntities,
    wqHours,
    wsHours,
    eoqCurve,
    queueCurve,
  };
}
