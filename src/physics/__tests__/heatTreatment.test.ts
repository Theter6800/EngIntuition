import { describe, expect, it } from 'vitest';
import { solveHeatTreatment } from '../manufacturing/heatTreatment';

describe('heatTreatment — CCT cooling paths & steel microstructure physics', () => {
  it('reproduces normalised vs annealed hypoeutectoid steel trends (finer pearlite & higher strength)', () => {
    const norm = solveHeatTreatment('normalising', 0.4, 450);

    expect(norm.steelClass).toBe('Hypoeutectoid Steel');
    expect(norm.selected.pearliteSpacingUm).not.toBeNull();
    expect(norm.annealedBaseline.pearliteSpacingUm).not.toBeNull();

    // Normalised steel cools faster in still air -> finer pearlite lamellae
    expect(norm.selected.pearliteSpacingUm!).toBeLessThan(norm.annealedBaseline.pearliteSpacingUm!);
    // Higher strength, yield, hardness; lower ductility than fully annealed baseline
    expect(norm.selected.utsMpa).toBeGreaterThan(norm.annealedBaseline.utsMpa);
    expect(norm.selected.hardnessHb).toBeGreaterThan(norm.annealedBaseline.hardnessHb);
    expect(norm.selected.ductilityPct).toBeLessThan(norm.annealedBaseline.ductilityPct);
  });

  it('enforces hypereutectoid austenitising rule (normalising above Acm vs annealing just above A1)', () => {
    const hyperNorm = solveHeatTreatment('normalising', 1.1, 450);
    const hyperAnneal = solveHeatTreatment('full-annealing', 1.1, 450);

    expect(hyperNorm.steelClass).toBe('Hypereutectoid Steel');
    expect(hyperNorm.selected.austenitisingTempC).toBeGreaterThan(hyperNorm.upperCritTempC);
    expect(hyperAnneal.selected.austenitisingTempC).toBeGreaterThan(hyperAnneal.a1TempC);
    expect(hyperAnneal.selected.austenitisingTempC).toBeLessThan(hyperAnneal.upperCritTempC);
  });

  it('produces martensite on water quench and trades peak hardness for toughness during tempering', () => {
    const water = solveHeatTreatment('water-quench', 0.5, 450);
    const lowTemper = solveHeatTreatment('quench-temper', 0.5, 250);
    const highTemper = solveHeatTreatment('quench-temper', 0.5, 600);

    expect(water.selected.martensiteFracPct).toBeGreaterThan(90);
    expect(water.selected.hardnessHb).toBeGreaterThan(highTemper.selected.hardnessHb);
    expect(highTemper.selected.toughnessIndex).toBeGreaterThan(lowTemper.selected.toughnessIndex);
    expect(lowTemper.selected.hardnessHb).toBeGreaterThan(highTemper.selected.hardnessHb);
  });
});
