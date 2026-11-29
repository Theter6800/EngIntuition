import { describe, expect, it } from 'vitest';
import {
  solveFatigueDesign,
  solveEccentricJointAndSpring,
} from '../machineDesign/fatigueAndJoints';
import { solveFrictionBeltBlock, solveRollingAndImpact } from '../mechanics/frictionAndDynamics';
import { solveTorsionAndVessel, solveYieldCriteria } from '../structures/torsionAndFailure';
import {
  solveEpicyclicGearTrain,
  solveFlywheelAndGyro,
  solveFourBar,
} from '../tom/linkagesGearsFlywheel';

describe('GATE ME Phase 2 Applied Mechanics, TOM, SOM & Design kernels', () => {
  it('computes belt friction e^(mu*theta), block tipping threshold, and incline rolling race', () => {
    const belt = solveFrictionBeltBlock(0.3, 180, 100, 0.8, 1.5, 500);
    expect(belt.beltRatio).toBeCloseTo(Math.exp(0.3 * Math.PI), 5);
    expect(belt.failsBy).toBe('tip');

    const sphere = solveRollingAndImpact('sphere', 30, 0.3, 0.8, 4, 4, 6, 0);
    const ring = solveRollingAndImpact('ring', 30, 0.3, 0.8, 4, 4, 6, 0);
    expect(sphere.accelIdealMs2).toBeGreaterThan(ring.accelIdealMs2);
    expect(sphere.deltaKeLossJ).toBeGreaterThan(0);
  });

  it('solves Grashof 4-bar classification, Epicyclic gear ratios, and Flywheel DeltaE', () => {
    const cr = solveFourBar(1.0, 0.4, 0.9, 0.8, 45);
    expect(cr.isGrashof).toBe(true);
    expect(cr.classification).toBe('Crank-Rocker');
    expect(cr.isAssembled).toBe(true);

    // Sun = 20, Planet = 15 => Ring = 50; Ring fixed => carrier/sun = 20/(20+50) = 2/7
    const gear = solveEpicyclicGearTrain(20, 15, 'ring', 700, 20);
    expect(gear.zRing).toBe(50);
    expect(gear.omegaCarrierRpm).toBeCloseTo(200, 5);

    const fw = solveFlywheelAndGyro(300, 0.02, 500, 150, 1500, 0.5);
    expect(fw.requiredInertiaKgM2).toBeCloseTo(
      fw.deltaEnergyJ / (fw.omegaRadS * fw.omegaRadS * 0.02),
      5,
    );
  });

  it('validates Lamé thick-cylinder hoop profile and Tresca vs von Mises pure-shear ratio', () => {
    const vessel = solveTorsionAndVessel(1200, 800, 100, 70, 20);
    expect(vessel.hoopInnerLameMpa).toBeGreaterThan(vessel.hoopOuterLameMpa);
    expect(vessel.isThickWall).toBe(true);

    // Pure shear: sigma1 = 100, sigma2 = -100 -> Tresca eq = 200, von Mises eq = 100*sqrt(3)
    const yieldRes = solveYieldCriteria(100, -100, 250);
    expect(yieldRes.trescaEqMpa).toBeCloseTo(200, 4);
    expect(yieldRes.vonMisesEqMpa).toBeCloseTo(100 * Math.sqrt(3), 4);
    expect(yieldRes.fosTresca).toBeLessThan(yieldRes.fosVonMises);
  });

  it('orders Soderberg < Goodman < Gerber FoS and identifies critical right-hand eccentric bolts', () => {
    const fat = solveFatigueDesign(120, 90, 1.2, 220, 400, 580);
    expect(fat.fosSoderberg).toBeLessThan(fat.fosGoodman);
    expect(fat.fosGoodman).toBeLessThan(fat.fosGerber);

    const jnt = solveEccentricJointAndSpring(10, 120, 80, 6, 8);
    expect(jnt.wahlFactorKw).toBeCloseTo((4 * 6 - 1) / (4 * 6 - 4) + 0.615 / 6, 5);
    const critIds = jnt.bolts.filter((b) => b.isCritical).map((b) => b.id);
    expect(critIds).toContain('TR');
    expect(critIds).toContain('BR');
  });
});
