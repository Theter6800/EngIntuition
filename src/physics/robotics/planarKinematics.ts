export type ElbowBranch = 'down' | 'up';

export interface JacobianSweepPoint {
  theta2Deg: number;
  detJ: number;
  conditionNumber: number;
}

export interface PlanarKinematicsResult {
  l1M: number;
  l2M: number;
  requestedX: number;
  requestedY: number;
  reachableX: number;
  reachableY: number;
  inWorkspace: boolean;
  rMinM: number;
  rMaxM: number;
  theta1Deg: number;
  theta2Deg: number;
  elbowX: number;
  elbowY: number;
  endX: number;
  endY: number;
  detJ: number;
  manipulabilityIndex: number;
  sigmaMax: number;
  sigmaMin: number;
  conditionNumber: number;
  ellipseAngleDeg: number;
  isNearSingularity: boolean;
  sweep: JacobianSweepPoint[];
}

/**
 * Computes 2-link planar manipulator forward/inverse kinematics,
 * analytical Jacobian J(theta), singularity determinant, and manipulability ellipse.
 */
export function solvePlanarKinematics(
  l1M: number,
  l2M: number,
  targetX: number,
  targetY: number,
  elbowBranch: ElbowBranch,
): PlanarKinematicsResult {
  const l1 = Math.max(0.3, l1M);
  const l2 = Math.max(0.2, l2M);
  const rMinM = Math.abs(l1 - l2);
  const rMaxM = l1 + l2;

  const rRaw = Math.hypot(targetX, targetY);
  const inWorkspace = rRaw >= rMinM - 1e-6 && rRaw <= rMaxM + 1e-6;

  // Clamp onto reachable annulus if outside workspace
  let reachableX = targetX;
  let reachableY = targetY;
  let rClamped = rRaw;
  if (rRaw < 1e-6) {
    rClamped = rMinM;
    reachableX = rMinM;
    reachableY = 0;
  } else if (rRaw > rMaxM) {
    rClamped = rMaxM;
    reachableX = (targetX / rRaw) * rMaxM;
    reachableY = (targetY / rRaw) * rMaxM;
  } else if (rRaw < rMinM) {
    rClamped = rMinM;
    reachableX = (targetX / rRaw) * rMinM;
    reachableY = (targetY / rRaw) * rMinM;
  }

  const cosT2 = Math.max(
    -1,
    Math.min(1, (rClamped * rClamped - l1 * l1 - l2 * l2) / (2 * l1 * l2)),
  );
  const theta2Mag = Math.acos(cosT2);
  const theta2Rad = elbowBranch === 'down' ? theta2Mag : -theta2Mag;
  const k1 = l1 + l2 * Math.cos(theta2Rad);
  const k2 = l2 * Math.sin(theta2Rad);
  const theta1Rad = Math.atan2(reachableY, reachableX) - Math.atan2(k2, k1);

  const elbowX = l1 * Math.cos(theta1Rad);
  const elbowY = l1 * Math.sin(theta1Rad);
  const endX = elbowX + l2 * Math.cos(theta1Rad + theta2Rad);
  const endY = elbowY + l2 * Math.sin(theta1Rad + theta2Rad);

  // Analytical 2x2 Jacobian
  const j00 = -l1 * Math.sin(theta1Rad) - l2 * Math.sin(theta1Rad + theta2Rad);
  const j01 = -l2 * Math.sin(theta1Rad + theta2Rad);
  const j10 = l1 * Math.cos(theta1Rad) + l2 * Math.cos(theta1Rad + theta2Rad);
  const j11 = l2 * Math.cos(theta1Rad + theta2Rad);

  const detJ = l1 * l2 * Math.sin(theta2Rad);
  const manipulabilityIndex = Math.abs(detJ);

  // Eigenvalues of J * J^T for manipulability velocity ellipse
  const a = j00 * j00 + j01 * j01;
  const b = j00 * j10 + j01 * j11;
  const c = j10 * j10 + j11 * j11;
  const halfSum = 0.5 * (a + c);
  const disc = Math.sqrt(Math.max(0, Math.pow(0.5 * (a - c), 2) + b * b));
  const lam1 = Math.max(0, halfSum + disc);
  const lam2 = Math.max(0, halfSum - disc);
  const sigmaMax = Math.sqrt(lam1);
  const sigmaMin = Math.sqrt(lam2);
  const conditionNumber = sigmaMin > 1e-4 ? sigmaMax / sigmaMin : 999;
  const ellipseAngleDeg = (0.5 * Math.atan2(2 * b, a - c) * 180) / Math.PI;
  const isNearSingularity = Math.abs(Math.sin(theta2Rad)) < 0.14;

  const sweep: JacobianSweepPoint[] = [];
  for (let th2Deg = -180; th2Deg <= 180; th2Deg += 10) {
    const th2 = (th2Deg * Math.PI) / 180;
    const d = l1 * l2 * Math.sin(th2);
    const sMax = Math.hypot(l1 + l2 * Math.cos(th2), l2 * Math.sin(th2));
    const sMin = Math.abs(d) / Math.max(1e-4, sMax);
    const cond = sMin > 1e-3 ? Math.min(25, sMax / sMin) : 25;
    sweep.push({
      theta2Deg: th2Deg,
      detJ: d,
      conditionNumber: cond,
    });
  }

  return {
    l1M: l1,
    l2M: l2,
    requestedX: targetX,
    requestedY: targetY,
    reachableX,
    reachableY,
    inWorkspace,
    rMinM,
    rMaxM,
    theta1Deg: (theta1Rad * 180) / Math.PI,
    theta2Deg: (theta2Rad * 180) / Math.PI,
    elbowX,
    elbowY,
    endX,
    endY,
    detJ,
    manipulabilityIndex,
    sigmaMax,
    sigmaMin,
    conditionNumber,
    ellipseAngleDeg,
    isNearSingularity,
    sweep,
  };
}
