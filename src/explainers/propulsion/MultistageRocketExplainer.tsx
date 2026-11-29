import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import {
  LEO_DELTA_V_TARGET_KMS,
  solveMultistageMassTable,
  solveMultistageRocket,
  type StageCount,
} from '@/physics/propulsion/multistageRocket';

interface MultistageParams extends Record<string, number | boolean | string> {
  inputMode: string;
  stageMode: string;
  plotMode: string;
  // Parametric ratios (t)
  totalMassT: number;
  payloadMassT: number;
  structuralRatioEps: number;
  stage1ShareFrac: number;
  ispStage1S: number;
  ispUpperS: number;
  // Direct component mass table (kg, m/s)
  s1PropKg: number;
  s1StructKg: number;
  s2PropKg: number;
  s2StructKg: number;
  s3PropKg: number;
  s3StructKg: number;
  payloadKg: number;
  ve1Ms: number;
  veUpperMs: number;
}

const SCHEMA: ParamSchema<MultistageParams> = {
  inputMode: { type: 'string', default: 'parametric', options: ['parametric', 'table'] },
  stageMode: { type: 'string', default: '2', options: ['1', '2', '3'] },
  plotMode: { type: 'string', default: 'ascent', options: ['ascent', 'mass', 'split'] },
  totalMassT: { type: 'number', default: 550, min: 50, max: 3000, step: 10 },
  payloadMassT: { type: 'number', default: 12, min: 1, max: 150, step: 1 },
  structuralRatioEps: { type: 'number', default: 0.075, min: 0.03, max: 0.22, step: 0.005 },
  stage1ShareFrac: { type: 'number', default: 0.78, min: 0.35, max: 0.9, step: 0.01 },
  ispStage1S: { type: 'number', default: 290, min: 220, max: 380, step: 2 },
  ispUpperS: { type: 'number', default: 350, min: 250, max: 465, step: 2 },
  s1PropKg: { type: 'number', default: 3000, min: 500, max: 12000, step: 100 },
  s1StructKg: { type: 'number', default: 1000, min: 100, max: 4000, step: 50 },
  s2PropKg: { type: 'number', default: 1000, min: 200, max: 6000, step: 100 },
  s2StructKg: { type: 'number', default: 500, min: 50, max: 2500, step: 50 },
  s3PropKg: { type: 'number', default: 600, min: 100, max: 3000, step: 50 },
  s3StructKg: { type: 'number', default: 200, min: 50, max: 1500, step: 50 },
  payloadKg: { type: 'number', default: 500, min: 50, max: 3000, step: 50 },
  ve1Ms: { type: 'number', default: 3000, min: 1500, max: 4600, step: 50 },
  veUpperMs: { type: 'number', default: 3000, min: 1500, max: 4600, step: 50 },
};

const PRESETS: ScenarioPreset<MultistageParams>[] = [
  {
    id: 'f9-2stage',
    label: 'Two-Stage LEO (Falcon-Class)',
    params: {
      inputMode: 'parametric',
      stageMode: '2',
      plotMode: 'ascent',
      totalMassT: 550,
      payloadMassT: 12,
      structuralRatioEps: 0.075,
      stage1ShareFrac: 0.78,
      ispStage1S: 290,
      ispUpperS: 350,
    },
  },
  {
    id: 'exam-table-6t',
    label: 'Exam Mass Table (6,000 kg / ve=3000)',
    params: {
      inputMode: 'table',
      stageMode: '2',
      plotMode: 'ascent',
      s1PropKg: 3000,
      s1StructKg: 1000,
      s2PropKg: 1000,
      s2StructKg: 500,
      payloadKg: 500,
      ve1Ms: 3000,
      veUpperMs: 3000,
    },
  },
  {
    id: 'ssto-fail',
    label: 'Same Vehicle Welded as SSTO',
    params: {
      inputMode: 'parametric',
      stageMode: '1',
      plotMode: 'ascent',
      totalMassT: 550,
      payloadMassT: 12,
      structuralRatioEps: 0.075,
      stage1ShareFrac: 0.78,
      ispStage1S: 290,
      ispUpperS: 350,
    },
  },
  {
    id: 'saturn-3stage',
    label: 'Three-Stage Heavy (Lunar-Class)',
    params: {
      inputMode: 'parametric',
      stageMode: '3',
      plotMode: 'ascent',
      totalMassT: 2900,
      payloadMassT: 48,
      structuralRatioEps: 0.075,
      stage1ShareFrac: 0.74,
      ispStage1S: 270,
      ispUpperS: 425,
    },
  },
  {
    id: 'undersized-booster',
    label: 'Poor Mass Split (f₁ = 0.45)',
    params: {
      inputMode: 'parametric',
      stageMode: '2',
      plotMode: 'split',
      totalMassT: 550,
      payloadMassT: 12,
      structuralRatioEps: 0.075,
      stage1ShareFrac: 0.45,
      ispStage1S: 290,
      ispUpperS: 350,
    },
  },
];

const STAGE_COLORS = ['var(--phys-signal)', 'var(--phys-theory)', 'var(--phys-expansion)'] as const;

export function MultistageRocketExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const isTableMode = params.inputMode === 'table';
  const stageCount = Number(params.stageMode) as StageCount;

  const res = useMemo(() => {
    if (!isTableMode) {
      return solveMultistageRocket(
        stageCount,
        params.totalMassT,
        params.payloadMassT,
        params.structuralRatioEps,
        params.stage1ShareFrac,
        params.ispStage1S,
        params.ispUpperS,
      );
    }

    const specs = [
      {
        propellantMassT: params.s1PropKg / 1000,
        structureMassT: params.s1StructKg / 1000,
        veMs: params.ve1Ms,
      },
    ];
    if (stageCount >= 2) {
      specs.push({
        propellantMassT: params.s2PropKg / 1000,
        structureMassT: params.s2StructKg / 1000,
        veMs: params.veUpperMs,
      });
    }
    if (stageCount === 3) {
      specs.push({
        propellantMassT: params.s3PropKg / 1000,
        structureMassT: params.s3StructKg / 1000,
        veMs: params.veUpperMs,
      });
    }
    return solveMultistageMassTable(specs, params.payloadKg / 1000);
  }, [
    isTableMode,
    stageCount,
    params.totalMassT,
    params.payloadMassT,
    params.structuralRatioEps,
    params.stage1ShareFrac,
    params.ispStage1S,
    params.ispUpperS,
    params.s1PropKg,
    params.s1StructKg,
    params.s2PropKg,
    params.s2StructKg,
    params.s3PropKg,
    params.s3StructKg,
    params.payloadKg,
    params.ve1Ms,
    params.veUpperMs,
  ]);

  const fmtMass = (tonnes: number, decimalsWhenTonnes = 1): string => {
    if (isTableMode) {
      return `${Math.round(tonnes * 1000).toLocaleString('en-US')} kg`;
    }
    return `${tonnes.toFixed(decimalsWhenTonnes)} t`;
  };

  const fmtDv = (kms: number): string =>
    isTableMode
      ? `${Math.round(kms * 1000).toLocaleString('en-US')} m/s`
      : `${kms.toFixed(2)} km/s`;

  const velocityTrace = useMemo(
    () => res.ascentTrace.map((p) => ({ x: p.timeS, y: p.velocityKms })),
    [res.ascentTrace],
  );

  const massTrace = useMemo(
    () => res.ascentTrace.map((p) => ({ x: p.timeS, y: p.massFractionRemaining * 100 })),
    [res.ascentTrace],
  );

  const split2Curve = useMemo(
    () =>
      res.splitOptimizationCurve.map((p) => ({
        x: p.stage1ShareFrac * 100,
        y: p.deltaV2StageKms,
      })),
    [res.splitOptimizationCurve],
  );

  const split3Curve = useMemo(
    () =>
      res.splitOptimizationCurve.map((p) => ({
        x: p.stage1ShareFrac * 100,
        y: p.deltaV3StageKms,
      })),
    [res.splitOptimizationCurve],
  );

  const maxTimeS = res.ascentTrace[res.ascentTrace.length - 1]?.timeS ?? 300;
  const clampedPayloadT = res.payloadMassT;

  // Proportional geometry for the horizontal stacked rocket SVG (x: 48..370)
  const stackStartX = 48;
  const stackTotalW = 322;
  const bodyCenterY = 104;
  const bodyHalfH = 26;

  const stageVisualSegments = useMemo(() => {
    const rawWeights = res.stages.map((s) =>
      Math.max(0.11, s.stageTotalMassT / res.totalLiftoffMassT),
    );
    const payRaw = Math.max(0.08, clampedPayloadT / res.totalLiftoffMassT);
    const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) + payRaw;

    let cursorX = stackStartX;
    const segments = res.stages.map((stage, idx) => {
      const w = (rawWeights[idx] / weightSum) * stackTotalW;
      const x = cursorX;
      cursorX += w;
      const propFrac = stage.propellantMassT / Math.max(1e-6, stage.stageTotalMassT);
      return {
        stage,
        x,
        w,
        propW: w * propFrac,
        structW: w * (1 - propFrac),
        color: STAGE_COLORS[idx] ?? 'var(--phys-theory)',
      };
    });

    const payloadW = (payRaw / weightSum) * stackTotalW;
    return { segments, payloadX: cursorX, payloadW };
  }, [res.stages, res.totalLiftoffMassT, clampedPayloadT]);

  // Orbital/velocity delta-v gauge geometry (right pane: x = 412..584)
  const dvMaxScale = isTableMode
    ? Math.max(5, Math.ceil(Math.max(res.totalDeltaVKms, res.sstoDeltaVKms) + 1.5))
    : Math.max(14, Math.ceil(res.totalDeltaVKms + 1));
  const gaugeTopY = 36;
  const gaugeHeight = 168;
  const dvToY = (dv: number) =>
    gaugeTopY + gaugeHeight - Math.min(1, Math.max(0, dv / dvMaxScale)) * gaugeHeight;
  const showLeoLine = dvMaxScale >= LEO_DELTA_V_TARGET_KMS;
  const leoLineY = dvToY(LEO_DELTA_V_TARGET_KMS);
  const currentBarY = dvToY(res.totalDeltaVKms);
  const sstoBarY = dvToY(res.sstoDeltaVKms);

  const computedAscentMarkers = useMemo(() => {
    const markers: { x: number; y: number; label: string; color: string }[] = [];
    let cumTime = 0;
    let cumDv = 0;
    let remainingMass = res.totalLiftoffMassT;
    res.stages.forEach((st, idx) => {
      cumTime += st.burnTimeS;
      cumDv += st.deltaVKms;
      remainingMass -= st.propellantMassT;
      if (idx < res.stages.length - 1) {
        const yVal =
          params.plotMode === 'ascent'
            ? cumDv
            : ((remainingMass - st.structureMassT) / res.totalLiftoffMassT) * 100;
        markers.push({
          x: cumTime,
          y: yVal,
          label:
            params.plotMode === 'ascent'
              ? `S${st.stageNumber} Drop (MR=${st.massRatio.toFixed(2)}, +${st.deltaVKms.toFixed(2)} km/s)`
              : `S${st.stageNumber} Drop (-${fmtMass(st.structureMassT)})`,
          color: 'var(--phys-shock)',
        });
      }
    });
    return markers;
  }, [res.stages, res.totalLiftoffMassT, params.plotMode, isTableMode]);

  // Check if all stages have identical ve (so combined mass ratio product is valid)
  const uniformVe = res.stages.every(
    (s) => Math.abs(s.effectiveExhaustVelMs - res.stages[0].effectiveExhaustVelMs) < 1e-3,
  );
  const combinedMassRatioProduct = res.stages.reduce((acc, s) => acc * s.massRatio, 1);

  const regimeLabel = isTableMode
    ? `Total Δv = ${fmtDv(res.totalDeltaVKms)} (Gain +${fmtDv(res.stagingGainKms)})`
    : res.reachesLeoIdeal
      ? `Orbit Capable (${res.totalDeltaVKms.toFixed(2)} km/s ≥ 9.3 LEO)`
      : stageCount === 1
        ? `SSTO Gravity Trap (${res.totalDeltaVKms.toFixed(2)} km/s < 9.3 LEO)`
        : `Sub-Orbital (${res.totalDeltaVKms.toFixed(2)} km/s < 9.3 LEO)`;

  return (
    <ExplainerShell
      subjectId="rocket-propulsion"
      subjectTitle="Rocket Propulsion"
      title="Multistage Rocket Staging & Tsiolkovsky Equation"
      tagline="Track stage-by-stage ignition and burnout masses (m₀,k → m_f,k), tank separation drops, and why discarding dead structure compounds Δv."
      regime={{
        label: `${stageCount}-Stage • ${regimeLabel}`,
        tone: res.reachesLeoIdeal ? 'expansion' : stageCount === 1 ? 'critical' : 'signal',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Input Mode"
            value={params.inputMode}
            options={[
              { value: 'parametric', label: 'Design Ratios (t)' },
              { value: 'table', label: 'Mass Ledger (kg)' },
            ]}
            onChange={(v) => setParam('inputMode', v)}
          />
          <SegmentedControl
            label="Vehicle Staging Architecture"
            value={params.stageMode}
            options={[
              { value: '1', label: '1-Stage (SSTO)' },
              { value: '2', label: '2-Stage Tandem' },
              { value: '3', label: '3-Stage Heavy' },
            ]}
            onChange={(v) => setParam('stageMode', v)}
          />
          <SegmentedControl
            label="Analysis Plot"
            value={params.plotMode}
            options={[
              { value: 'ascent', label: 'Δv(t) Ascent' },
              { value: 'mass', label: 'Mass Drop m(t)' },
              { value: 'split', label: 'Stage-1 Split f₁' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />

          {!isTableMode ? (
            <>
              <ParameterSlider
                label="Liftoff Mass"
                symbol="m₀"
                value={params.totalMassT}
                min={50}
                max={3000}
                step={10}
                unit="t"
                precision={0}
                description={`Stages: ${(res.totalLiftoffMassT - res.payloadMassT).toFixed(0)} t | Payload: ${res.payloadFractionPct.toFixed(2)}%`}
                onChange={(v) => setParam('totalMassT', v)}
              />
              <ParameterSlider
                label="Payload Mass"
                symbol="m_pay"
                value={params.payloadMassT}
                min={1}
                max={150}
                step={1}
                unit="t"
                precision={0}
                onChange={(v) => setParam('payloadMassT', v)}
              />
              <ParameterSlider
                label="Structural Mass Ratio"
                symbol="ε = m_s / m_stage"
                value={params.structuralRatioEps}
                min={0.03}
                max={0.22}
                step={0.005}
                precision={3}
                description={`Dry structure: ${res.stages.reduce((s, x) => s + x.structureMassT, 0).toFixed(1)} t total (${res.droppedStructuralMassT.toFixed(1)} t jettisoned)`}
                onChange={(v) => setParam('structuralRatioEps', v)}
              />
              {stageCount > 1 && (
                <ParameterSlider
                  label="Stage 1 Mass Share"
                  symbol="f₁ = m₁ / m_stages"
                  value={params.stage1ShareFrac}
                  min={0.35}
                  max={0.9}
                  step={0.01}
                  precision={2}
                  description={`Optimal 2-stage split ≈ ${(res.optimalStage1Share2Stage * 100).toFixed(0)}% (max ${res.maxPossible2StageDeltaVKms.toFixed(2)} km/s)`}
                  onChange={(v) => setParam('stage1ShareFrac', v)}
                />
              )}
              <ParameterSlider
                label="Booster Isp (Stage 1)"
                symbol="Isp₁"
                value={params.ispStage1S}
                min={220}
                max={380}
                step={2}
                unit="s"
                precision={0}
                onChange={(v) => setParam('ispStage1S', v)}
              />
              {stageCount > 1 && (
                <ParameterSlider
                  label="Upper Stage(s) Isp"
                  symbol="Isp₂₊"
                  value={params.ispUpperS}
                  min={250}
                  max={465}
                  step={2}
                  unit="s"
                  precision={0}
                  onChange={(v) => setParam('ispUpperS', v)}
                />
              )}
            </>
          ) : (
            <>
              <ParameterSlider
                label="Stage 1 Propellant"
                symbol="m_p1"
                value={params.s1PropKg}
                min={500}
                max={12000}
                step={100}
                unit="kg"
                precision={0}
                onChange={(v) => setParam('s1PropKg', v)}
              />
              <ParameterSlider
                label="Stage 1 Dry Structure"
                symbol="m_s1"
                value={params.s1StructKg}
                min={100}
                max={4000}
                step={50}
                unit="kg"
                precision={0}
                description={`Stage 1 ε₁ = ${res.stages[0].stageStructuralRatioEps.toFixed(3)}`}
                onChange={(v) => setParam('s1StructKg', v)}
              />
              {stageCount >= 2 && (
                <>
                  <ParameterSlider
                    label="Stage 2 Propellant"
                    symbol="m_p2"
                    value={params.s2PropKg}
                    min={200}
                    max={6000}
                    step={100}
                    unit="kg"
                    precision={0}
                    onChange={(v) => setParam('s2PropKg', v)}
                  />
                  <ParameterSlider
                    label="Stage 2 Dry Structure"
                    symbol="m_s2"
                    value={params.s2StructKg}
                    min={50}
                    max={2500}
                    step={50}
                    unit="kg"
                    precision={0}
                    description={`Stage 2 ε₂ = ${(res.stages[1]?.stageStructuralRatioEps ?? 0).toFixed(3)}`}
                    onChange={(v) => setParam('s2StructKg', v)}
                  />
                </>
              )}
              {stageCount === 3 && (
                <>
                  <ParameterSlider
                    label="Stage 3 Propellant"
                    symbol="m_p3"
                    value={params.s3PropKg}
                    min={100}
                    max={3000}
                    step={50}
                    unit="kg"
                    precision={0}
                    onChange={(v) => setParam('s3PropKg', v)}
                  />
                  <ParameterSlider
                    label="Stage 3 Dry Structure"
                    symbol="m_s3"
                    value={params.s3StructKg}
                    min={50}
                    max={1500}
                    step={50}
                    unit="kg"
                    precision={0}
                    onChange={(v) => setParam('s3StructKg', v)}
                  />
                </>
              )}
              <ParameterSlider
                label="Payload Mass"
                symbol="m_pay"
                value={params.payloadKg}
                min={50}
                max={3000}
                step={50}
                unit="kg"
                precision={0}
                description={`Total liftoff m₀ = ${fmtMass(res.totalLiftoffMassT)}`}
                onChange={(v) => setParam('payloadKg', v)}
              />
              <ParameterSlider
                label="Stage 1 Exhaust Velocity"
                symbol="v_e1"
                value={params.ve1Ms}
                min={1500}
                max={4600}
                step={50}
                unit="m/s"
                precision={0}
                description={`Equivalent Isp₁ = ${(params.ve1Ms / 9.80665).toFixed(1)} s`}
                onChange={(v) => setParam('ve1Ms', v)}
              />
              {stageCount > 1 && (
                <ParameterSlider
                  label="Upper Stage(s) Exhaust Vel."
                  symbol="v_e2₊"
                  value={params.veUpperMs}
                  min={1500}
                  max={4600}
                  step={50}
                  unit="m/s"
                  precision={0}
                  onChange={(v) => setParam('veUpperMs', v)}
                />
              )}
            </>
          )}
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage
            viewBox="0 0 600 250"
            ariaLabel="Multistage rocket mass architecture, per-stage mass ratios, and delta-v comparison"
          >
            {/* Exhaust flame */}
            <polygon
              points={`${stackStartX - 8},${bodyCenterY - 11} ${stackStartX - 36},${bodyCenterY} ${stackStartX - 8},${bodyCenterY + 11}`}
              fill="var(--phys-shock)"
              fillOpacity="0.28"
              stroke="var(--phys-shock)"
              strokeWidth="1.5"
            />
            <path
              d={`M ${stackStartX} ${bodyCenterY - 12} L ${stackStartX - 10} ${bodyCenterY - 16} L ${stackStartX - 10} ${bodyCenterY + 16} L ${stackStartX} ${bodyCenterY + 12} Z`}
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />

            {/* Proportional horizontal stage blocks with MR & drop callouts */}
            {stageVisualSegments.segments.map(({ stage, x, w, propW, structW, color }, idx) => (
              <g key={stage.stageNumber}>
                <rect
                  x={x}
                  y={bodyCenterY - bodyHalfH}
                  width={propW}
                  height={bodyHalfH * 2}
                  fill={color}
                  fillOpacity="0.22"
                  stroke={color}
                  strokeWidth="2"
                />
                <rect
                  x={x + propW}
                  y={bodyCenterY - bodyHalfH}
                  width={structW}
                  height={bodyHalfH * 2}
                  fill="var(--bg-elevated)"
                  stroke={color}
                  strokeWidth="2"
                />
                {idx < stageVisualSegments.segments.length - 1 && (
                  <>
                    <line
                      x1={x + w}
                      y1={bodyCenterY - bodyHalfH - 14}
                      x2={x + w}
                      y2={bodyCenterY + bodyHalfH + 14}
                      stroke="var(--phys-shock)"
                      strokeDasharray="4 3"
                      strokeWidth="2"
                    />
                    <text
                      x={x + w}
                      y={bodyCenterY - bodyHalfH - 19}
                      textAnchor="middle"
                      fill="var(--phys-shock)"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="700"
                    >
                      −{fmtMass(stage.structureMassT, 0)} drop
                    </text>
                  </>
                )}
                <text
                  x={x + w / 2}
                  y={bodyCenterY - 5}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize="10.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  S{stage.stageNumber} (MR={stage.massRatio.toFixed(2)})
                </text>
                <text
                  x={x + w / 2}
                  y={bodyCenterY + 11}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  +
                  {isTableMode
                    ? `${Math.round(stage.deltaVKms * 1000)}m/s`
                    : `${stage.deltaVKms.toFixed(2)}km/s`}
                </text>
                <text
                  x={x + w / 2}
                  y={bodyCenterY + bodyHalfH + 26}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {fmtMass(stage.initialMassAtIgnitionT, 0)}→
                  {fmtMass(stage.burnoutMassBeforeSepT, 0)}
                </text>
              </g>
            ))}

            {/* Payload Fairing Nose Cone */}
            <path
              d={`M ${stageVisualSegments.payloadX} ${bodyCenterY - bodyHalfH} L ${stageVisualSegments.payloadX + stageVisualSegments.payloadW * 0.55} ${bodyCenterY - bodyHalfH} Q ${stageVisualSegments.payloadX + stageVisualSegments.payloadW} ${bodyCenterY - bodyHalfH * 0.4} ${stageVisualSegments.payloadX + stageVisualSegments.payloadW + 14} ${bodyCenterY} Q ${stageVisualSegments.payloadX + stageVisualSegments.payloadW} ${bodyCenterY + bodyHalfH * 0.4} ${stageVisualSegments.payloadX + stageVisualSegments.payloadW * 0.55} ${bodyCenterY + bodyHalfH} L ${stageVisualSegments.payloadX} ${bodyCenterY + bodyHalfH} Z`}
              fill="var(--phys-expansion)"
              fillOpacity="0.22"
              stroke="var(--phys-expansion)"
              strokeWidth="2"
            />
            <text
              x={stageVisualSegments.payloadX + stageVisualSegments.payloadW / 2 + 2}
              y={bodyCenterY + 4}
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {isTableMode ? `${params.payloadKg}kg` : `${res.payloadMassT.toFixed(0)}t`}
            </text>

            {/* Header */}
            <text
              x="40"
              y="26"
              fill="var(--text-primary)"
              fontSize="11.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {stageCount}-Stage Architecture (Liftoff m₀ = {fmtMass(res.totalLiftoffMassT, 0)})
            </text>
            <text x="40" y="42" fill="var(--text-secondary)" fontSize="10.5" fontFamily="monospace">
              {stageCount > 1
                ? `Jettisoned dead tank structure mid-flight: ${fmtMass(res.droppedStructuralMassT)}`
                : `No separation: empty tank (${fmtMass(res.stages[0]?.structureMassT ?? 0)}) stays attached`}
            </text>

            <rect
              x="40"
              y="188"
              width="344"
              height="42"
              rx="6"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="52"
              y="205"
              fill="var(--text-secondary)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              Staging Gain vs Welded (No-Drop):{' '}
              <tspan fill="var(--phys-expansion)" fontWeight="700">
                {res.stagingGainKms >= 0 ? '+' : ''}
                {fmtDv(res.stagingGainKms)}
              </tspan>
            </text>
            <text x="52" y="221" fill="var(--text-muted)" fontSize="10" fontFamily="monospace">
              {uniformVe
                ? `Effective Mass Ratio Product Π MR = ${combinedMassRatioProduct.toFixed(2)} (SSTO = ${(res.totalLiftoffMassT / (res.totalLiftoffMassT - res.stages.reduce((s, x) => s + x.propellantMassT, 0))).toFixed(2)})`
                : `SSTO Zero-Payload Ceiling: ${res.theoreticalSstoZeroPayloadMaxKms.toFixed(2)} km/s`}
            </text>

            {/* Right Pane: Delta-v Budget Gauge */}
            <rect
              x="412"
              y="18"
              width="172"
              height="214"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="498"
              y="34"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Δv Budget (km/s)
            </text>

            {showLeoLine && (
              <>
                <line
                  x1="426"
                  y1={leoLineY}
                  x2="572"
                  y2={leoLineY}
                  stroke="var(--phys-expansion)"
                  strokeDasharray="4 3"
                  strokeWidth="1.8"
                />
                <text
                  x="570"
                  y={leoLineY - 4}
                  textAnchor="end"
                  fill="var(--phys-expansion)"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  LEO {LEO_DELTA_V_TARGET_KMS} km/s
                </text>
              </>
            )}

            <rect
              x="438"
              y={sstoBarY}
              width="42"
              height={gaugeTopY + gaugeHeight - sstoBarY}
              rx="4"
              fill="var(--phys-critical)"
              fillOpacity="0.32"
              stroke="var(--phys-critical)"
              strokeWidth="2"
            />
            <text
              x="459"
              y={sstoBarY - 6}
              textAnchor="middle"
              fill="var(--phys-critical)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.sstoDeltaVKms.toFixed(2)}
            </text>
            <text
              x="459"
              y="222"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Welded
            </text>

            <rect
              x="508"
              y={currentBarY}
              width="42"
              height={gaugeTopY + gaugeHeight - currentBarY}
              rx="4"
              fill={res.reachesLeoIdeal ? 'var(--phys-expansion)' : 'var(--phys-signal)'}
              fillOpacity="0.35"
              stroke={res.reachesLeoIdeal ? 'var(--phys-expansion)' : 'var(--phys-signal)'}
              strokeWidth="2"
            />
            <text
              x="529"
              y={currentBarY - 6}
              textAnchor="middle"
              fill={res.reachesLeoIdeal ? 'var(--phys-expansion)' : 'var(--phys-signal)'}
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.totalDeltaVKms.toFixed(2)}
            </text>
            <text
              x="529"
              y="222"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {stageCount}-Stage
            </text>
          </SvgStage>

          {/* Interactive Step-by-Step Numerical Burn Ledger */}
          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-primary)' }}
              >
                Step-by-Step Numerical Burn Ledger (m₀,ₖ → m_f,ₖ)
              </h3>
              <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                m_f,ₖ = m₀,ₖ − m_prop,ₖ &nbsp;|&nbsp; Drop m_s,ₖ before Stage k+1 ignites
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse font-mono text-xs">
                <thead>
                  <tr
                    className="border-b text-left text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <th className="py-1.5 pr-3">Burn</th>
                    <th className="py-1.5 pr-3">m_prop + m_struct (εₖ)</th>
                    <th className="py-1.5 pr-3">Ignition m₀,ₖ</th>
                    <th className="py-1.5 pr-3">Burnout m_f,ₖ</th>
                    <th className="py-1.5 pr-3">MR = m₀/m_f (ln)</th>
                    <th className="py-1.5 pr-3">v_e · ln(MR)</th>
                    <th className="py-1.5">Post-Burnout Action</th>
                  </tr>
                </thead>
                <tbody>
                  {res.stages.map((st, idx) => {
                    const isLast = idx === res.stages.length - 1;
                    const nextStart = st.burnoutMassBeforeSepT - st.structureMassT;
                    return (
                      <tr
                        key={st.stageNumber}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: STAGE_COLORS[idx] }}
                        >
                          Stage {st.stageNumber}
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {fmtMass(st.propellantMassT, 1)} + {fmtMass(st.structureMassT, 1)}{' '}
                          <span style={{ color: 'var(--text-muted)' }}>
                            ({st.stageStructuralRatioEps.toFixed(3)})
                          </span>
                        </td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {fmtMass(st.initialMassAtIgnitionT, 1)}
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-primary)' }}>
                          {fmtMass(st.burnoutMassBeforeSepT, 1)}
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {st.massRatio.toFixed(3)}
                          </span>{' '}
                          ({st.lnMassRatio.toFixed(4)})
                        </td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: 'var(--phys-expansion)' }}
                        >
                          {fmtDv(st.deltaVKms)}
                        </td>
                        <td
                          className="py-2 text-[11px]"
                          style={{ color: isLast ? 'var(--text-muted)' : 'var(--phys-shock)' }}
                        >
                          {isLast
                            ? `Payload + S${st.stageNumber} dry (${fmtMass(st.burnoutMassBeforeSepT, 1)})`
                            : `Drop −${fmtMass(st.structureMassT, 1)} → m₀,${st.stageNumber + 1} = ${fmtMass(nextStart, 1)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2 font-mono text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Total Multistage Δv ={' '}
                <strong style={{ color: 'var(--phys-expansion)' }}>
                  {res.stages.map((s) => fmtDv(s.deltaVKms)).join(' + ')} ={' '}
                  {fmtDv(res.totalDeltaVKms)}
                </strong>
                {uniformVe && stageCount > 1 && (
                  <span style={{ color: 'var(--text-muted)' }}>
                    {' '}
                    ({Math.round(res.stages[0].effectiveExhaustVelMs)} × ln(
                    {combinedMassRatioProduct.toFixed(2)}))
                  </span>
                )}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                No-Separation (Welded) Δv = {fmtDv(res.sstoDeltaVKms)}
              </span>
            </div>
          </div>
        </div>
      }
      secondaryViz={
        params.plotMode === 'ascent' ? (
          <Plot2D
            title="Ideal Ascent Velocity Δv(t) — Stage Ignition Staircase"
            xLabel="Cumulative Burn Time t [s]"
            yLabel="Ideal Δv [km/s]"
            series={[
              {
                id: 'dv-curve',
                label: `${stageCount}-Stage Δv(t)`,
                points: velocityTrace,
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              ...(showLeoLine
                ? [
                    {
                      axis: 'y' as const,
                      value: LEO_DELTA_V_TARGET_KMS,
                      label: `Ideal LEO Target (${LEO_DELTA_V_TARGET_KMS} km/s)`,
                      color: 'var(--phys-expansion)',
                    },
                  ]
                : []),
              {
                axis: 'y',
                value: res.sstoDeltaVKms,
                label: `No-Separation (Welded) Max (${res.sstoDeltaVKms.toFixed(2)} km/s)`,
                color: 'var(--phys-critical)',
              },
            ]}
            markers={computedAscentMarkers}
            xDomain={[0, maxTimeS]}
          />
        ) : params.plotMode === 'mass' ? (
          <Plot2D
            title="Vehicle Mass Fraction m(t) / m₀ — Structural Drop Cliffs"
            xLabel="Cumulative Burn Time t [s]"
            yLabel="Remaining Vehicle Mass [% of m₀]"
            series={[
              {
                id: 'mass-curve',
                label: 'Mass % of m₀',
                points: massTrace,
                color: 'var(--phys-theory)',
              },
            ]}
            markers={computedAscentMarkers}
            xDomain={[0, maxTimeS]}
            yDomain={[0, 102]}
          />
        ) : (
          <Plot2D
            title="Stage-1 Mass Split Optimization (2-Stage vs. 3-Stage)"
            xLabel="Stage 1 Share f₁ [% of Stage Mass]"
            yLabel="Total Ideal Δv [km/s]"
            series={[
              {
                id: 'split-2',
                label: '2-Stage Δv(f₁)',
                points: split2Curve,
                color: 'var(--phys-signal)',
              },
              {
                id: 'split-3',
                label: '3-Stage Δv(f₁)',
                points: split3Curve,
                color: 'var(--phys-theory)',
                dashed: true,
              },
            ]}
            referenceLines={
              showLeoLine
                ? [
                    {
                      axis: 'y',
                      value: LEO_DELTA_V_TARGET_KMS,
                      label: `LEO Target (${LEO_DELTA_V_TARGET_KMS} km/s)`,
                      color: 'var(--phys-expansion)',
                    },
                  ]
                : undefined
            }
            markers={[
              {
                x: res.stage1ShareFrac * 100,
                y: res.totalDeltaVKms,
                label: `Active (${(res.stage1ShareFrac * 100).toFixed(0)}%, ${res.totalDeltaVKms.toFixed(2)} km/s)`,
                color: 'var(--phys-shock)',
              },
              {
                x: res.optimalStage1Share2Stage * 100,
                y: res.maxPossible2StageDeltaVKms,
                label: `2-Stage Peak (${(res.optimalStage1Share2Stage * 100).toFixed(0)}%)`,
                color: 'var(--phys-expansion)',
              },
            ]}
            xDomain={[35, 90]}
          />
        )
      }
      telemetry={[
        {
          label: 'Total Ideal Δv',
          symbol: 'ΣΔv',
          value: isTableMode
            ? Math.round(res.totalDeltaVKms * 1000).toString()
            : res.totalDeltaVKms.toFixed(3),
          unit: isTableMode ? 'm/s' : 'km/s',
          tone: res.reachesLeoIdeal ? 'expansion' : 'signal',
          sublabel: isTableMode
            ? `${res.totalDeltaVKms.toFixed(3)} km/s`
            : `Target: ${LEO_DELTA_V_TARGET_KMS} km/s LEO`,
        },
        {
          label: 'Staging Gain',
          symbol: 'Δv − Δv_weld',
          value: `+${isTableMode ? Math.round(res.stagingGainKms * 1000).toString() : res.stagingGainKms.toFixed(2)}`,
          unit: isTableMode ? 'm/s' : 'km/s',
          tone: res.stagingGainKms > 0 ? 'expansion' : 'critical',
          sublabel: `Welded: ${fmtDv(res.sstoDeltaVKms)}`,
        },
        {
          label: 'Payload Fraction',
          symbol: 'm_pay / m₀',
          value: res.payloadFractionPct.toFixed(2),
          unit: '%',
          tone: 'signal',
          sublabel: `${fmtMass(res.payloadMassT, 0)} on ${fmtMass(res.totalLiftoffMassT, 0)}`,
        },
        {
          label: 'Dropped Dead Mass',
          symbol: 'Σm_s,drop',
          value: isTableMode
            ? Math.round(res.droppedStructuralMassT * 1000).toString()
            : res.droppedStructuralMassT.toFixed(1),
          unit: isTableMode ? 'kg' : 't',
          tone: 'theory',
          sublabel: `Π MR = ${combinedMassRatioProduct.toFixed(2)}`,
        },
      ]}
      intuition={
        <>
          <p>
            To solve any multistage problem without errors, treat{' '}
            <strong>everything above Stage k as passive payload during Burn k</strong>: initial mass
            m₀,ₖ sums every remaining component, and burnout mass m_f,ₖ subtracts <em>only</em>{' '}
            Stage k&apos;s propellant. That stage&apos;s own empty tank remains bolted on until
            burnout!
          </p>
          <p>
            Immediately between Stage k burnout and Stage k+1 ignition, jettison Stage k&apos;s dry
            structure (m₀,ₖ₊₁ = m_f,ₖ − m_s,ₖ). Watch the <strong>Numerical Burn Ledger</strong>{' '}
            above track m₀,ₖ → m_f,ₖ, mass ratio MRₖ, and the exact gain over keeping the empty
            booster welded on.
          </p>
        </>
      }
      equations={[
        {
          title: 'Multi-Stage Tsiolkovsky Equation & Dry Mass Drop',
          symbolicLatex:
            '\\Delta v_{\\text{total}} = \\sum_{k=1}^{N} v_{e,k} \\ln\\!\\left(\\frac{m_{0,k}}{m_{f,k}}\\right), \\qquad m_{f,k} = m_{0,k} - m_{p,k}, \\qquad m_{0,k+1} = m_{f,k} - m_{s,k}',
          liveLatex: `\\Delta v_{\\text{total}} = ${res.stages.map((s) => `${s.deltaVKms.toFixed(3)}`).join(' + ')} = ${res.totalDeltaVKms.toFixed(3)}\\text{ km/s}`,
        },
      ]}
      derivations={[
        {
          title: 'Bookkeeping Burnout Mass m_{f,k} Correctly',
          explanation:
            'During Burn k, Stage k accelerates m_{pay}, all upper stages above it, AND Stage k’s own structural casing m_{s,k}. Only after burnout is m_{s,k} detached so Stage k+1 starts lighter.',
          latex:
            'm_{0,k} = m_{\\text{pay}} + \\sum_{j=k}^{N} (m_{p,j} + m_{s,j}), \\qquad \\text{MR}_k = \\frac{m_{0,k}}{m_{0,k} - m_{p,k}}',
        },
        {
          title: 'Combining Mass Ratios When Exhaust Velocity v_e Is Identical',
          explanation:
            'When all stages share the same effective exhaust velocity v_e, ln(MR₁) + ln(MR₂) = ln(MR₁ · MR₂), explaining cleanly why shedding dead weight turns MR = 3 (6000/2000) into MR₁·MR₂ = 2×2 = 4.',
          latex:
            'v_{e,1}=v_{e,2}=v_e \\implies \\Delta v = v_e \\ln\\!\\left(\\prod_{k=1}^N \\text{MR}_k\\right)',
        },
      ]}
      assumptions={[
        {
          title: 'Ideal Vacuum Delta-V (No Gravity or Drag Losses)',
          detail:
            'Assumes zero atmospheric drag, zero gravity turning loss, and instantaneous stage separation between burns.',
          breaksWhen:
            'Real Earth orbital launches require ~9.3 km/s ideal Δv to achieve ~7.8 km/s LEO speed due to ~1.5 km/s gravity/drag loss.',
        },
        {
          title: 'Design Mode Uniform ε vs. Mass Ledger Non-Uniform ε_k',
          detail:
            'Mass Ledger mode handles arbitrary stage-by-stage ε_k = m_s,k/(m_p,k + m_s,k) and direct v_e inputs (m/s), whereas Design Ratios mode uses a single uniform ε across stages.',
        },
      ]}
      applications={[
        {
          title: 'Textbook Two-Stage Mass-Ledger Benchmarks',
          domain: 'Aerospace / Propulsion Exams',
          description:
            'Directly entering m_p1, m_s1, m_p2, m_s2, m_pay, and v_e reveals how discarding S1 dry mass raises overall effective MR from 3 to 4 (+863 m/s).',
        },
        {
          title: 'SpaceX Falcon 9 (Two-Stage Kerolox)',
          domain: 'Orbital Launchers',
          description:
            'Stage 1 (~411 t) accelerates Stage 2 (~111 t) and payload past the dense lower atmosphere before shedding ~27 t of empty booster aluminum-lithium casing.',
        },
      ]}
      questions={[
        {
          id: 'ms-nat-1',
          prompt:
            'At the default 2-stage LEO preset (m₀ = 550 t, m_pay = 12 t, ε = 0.075, f₁ = 0.78, Isp₁ = 290 s, Isp₂ = 350 s), calculate the total ideal Δv delivered (in km/s).',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 9.766,
            toleranceAbs: 0.12,
            unit: 'km/s',
          },
          explanation:
            'm_stages = 538 t → m₁ = 419.64 t (m_s1 = 31.473 t, m_p1 = 388.167 t) gives Δv₁ = 3.479 km/s. After shedding 31.473 t, m₀,2 = 130.36 t and m_f,2 = 20.877 t → Δv₂ = 6.287 km/s. Total = 9.766 km/s.',
          scenarioLabel: 'Load Default 2-Stage Preset',
          scenarioParams: {
            inputMode: 'parametric',
            stageMode: '2',
            totalMassT: 550,
            payloadMassT: 12,
            structuralRatioEps: 0.075,
            stage1ShareFrac: 0.78,
            ispStage1S: 290,
            ispUpperS: 350,
          },
        },
        {
          id: 'ms-nat-2',
          prompt:
            'In the Exam Mass Table preset (S1: 3,000 kg prop / 1,000 kg dry; S2: 1,000 kg prop / 500 kg dry; Payload: 500 kg; v_e = 3,000 m/s for both), what total ideal Δv (in km/s) does staging produce?',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 4.159,
            toleranceAbs: 0.08,
            unit: 'km/s',
          },
          explanation:
            'Burn 1: m₀,₁ = 6,000 kg, m_f,₁ = 3,000 kg → MR₁ = 2. Drop 1,000 kg tank → Burn 2: m₀,₂ = 2,000 kg, m_f,₂ = 1,000 kg (S2 dry + payload) → MR₂ = 2. Total Δv = 3000 × ln(2×2) / 1000 = 3 ln(4) ≈ 4.159 km/s (4,159 m/s).',
          scenarioLabel: 'Load 6,000 kg Mass Table',
          scenarioParams: {
            inputMode: 'table',
            stageMode: '2',
            s1PropKg: 3000,
            s1StructKg: 1000,
            s2PropKg: 1000,
            s2StructKg: 500,
            payloadKg: 500,
            ve1Ms: 3000,
            veUpperMs: 3000,
          },
        },
        {
          id: 'ms-q2',
          prompt:
            'Why does welding a 2-stage orbital rocket into an equivalent Single-Stage-To-Orbit (SSTO) vehicle of identical mass, Isp, and structural fraction ε fail to reach LEO?',
          options: [
            'Combustion chamber pressure drops in larger propellant tanks',
            'All empty structural tank mass ε·m_stage must be accelerated all the way to orbital speed, capping Δv at Isp·g₀·ln(1/ε)',
            'Multi-stage engines always have higher sea-level exhaust pressure',
            'Atmospheric drag vanishes only when two stages ignite sequentially',
          ],
          correctIndex: 1,
          explanation:
            'In SSTO, the dry tank mass remains attached as dead payload during the final high-velocity burn, strictly bounding Δv below Isp·g₀·ln(1/ε) ≈ 7.36 km/s at Isp = 290 s, ε = 0.075.',
          scenarioLabel: 'Load Equivalent SSTO Trap',
          scenarioParams: {
            inputMode: 'parametric',
            stageMode: '1',
            totalMassT: 550,
            payloadMassT: 12,
            structuralRatioEps: 0.075,
            ispStage1S: 290,
          },
        },
      ]}
      references={[
        {
          citation: 'Wertz, Everett & Puschell, Space Mission Engineering: The New SMAD',
          detail: 'Chapter 18: Launch Systems — Staging bookkeeping & ideal velocity budgets.',
        },
        {
          citation: 'George P. Sutton & Oscar Biblarz, Rocket Propulsion Elements (9th ed.)',
          detail: 'Chapter 4: Flight Performance — Tsiolkovsky staging & mass ratios.',
        },
      ]}
      validationSummary="Verified parametric & explicit mass-ledger staging, exact 6,000 kg -> 3,000 -> 2,000 -> 1,000 kg burn trace, and Stage-1 split optimum in Vitest."
    />
  );
}
