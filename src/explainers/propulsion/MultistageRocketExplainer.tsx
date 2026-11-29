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
  solveMultistageRocket,
  type StageCount,
} from '@/physics/propulsion/multistageRocket';

interface MultistageParams extends Record<string, number | boolean | string> {
  stageMode: string;
  plotMode: string;
  totalMassT: number;
  payloadMassT: number;
  structuralRatioEps: number;
  stage1ShareFrac: number;
  ispStage1S: number;
  ispUpperS: number;
}

const SCHEMA: ParamSchema<MultistageParams> = {
  stageMode: { type: 'string', default: '2', options: ['1', '2', '3'] },
  plotMode: { type: 'string', default: 'ascent', options: ['ascent', 'mass', 'split'] },
  totalMassT: { type: 'number', default: 550, min: 50, max: 3000, step: 10 },
  payloadMassT: { type: 'number', default: 12, min: 1, max: 150, step: 1 },
  structuralRatioEps: { type: 'number', default: 0.075, min: 0.03, max: 0.22, step: 0.005 },
  stage1ShareFrac: { type: 'number', default: 0.78, min: 0.35, max: 0.9, step: 0.01 },
  ispStage1S: { type: 'number', default: 290, min: 220, max: 380, step: 2 },
  ispUpperS: { type: 'number', default: 350, min: 250, max: 465, step: 2 },
};

const PRESETS: ScenarioPreset<MultistageParams>[] = [
  {
    id: 'f9-2stage',
    label: 'Two-Stage LEO (Falcon-Class)',
    params: {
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
    id: 'ssto-fail',
    label: 'Same Vehicle Welded as SSTO',
    params: {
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

  const stageCount = Number(params.stageMode) as StageCount;

  const res = useMemo(
    () =>
      solveMultistageRocket(
        stageCount,
        params.totalMassT,
        params.payloadMassT,
        params.structuralRatioEps,
        params.stage1ShareFrac,
        params.ispStage1S,
        params.ispUpperS,
      ),
    [
      stageCount,
      params.totalMassT,
      params.payloadMassT,
      params.structuralRatioEps,
      params.stage1ShareFrac,
      params.ispStage1S,
      params.ispUpperS,
    ],
  );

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
      res.splitOptimizationCurve.map((p) => ({ x: p.stage1ShareFrac * 100, y: p.deltaV2StageKms })),
    [res.splitOptimizationCurve],
  );

  const split3Curve = useMemo(
    () =>
      res.splitOptimizationCurve.map((p) => ({ x: p.stage1ShareFrac * 100, y: p.deltaV3StageKms })),
    [res.splitOptimizationCurve],
  );

  const maxTimeS = res.ascentTrace[res.ascentTrace.length - 1]?.timeS ?? 300;
  const clampedPayloadT = res.payloadMassT;

  // Build proportional geometry for the horizontal stacked rocket SVG (x: 42..382)
  const stackStartX = 48;
  const stackTotalW = 322;
  const bodyCenterY = 104;
  const bodyHalfH = 26;

  // Ensure visual legibility while reflecting true mass distribution
  const stageVisualSegments = useMemo(() => {
    const rawWeights = res.stages.map((s) =>
      Math.max(0.08, s.stageTotalMassT / res.totalLiftoffMassT),
    );
    const payRaw = Math.max(0.06, clampedPayloadT / res.totalLiftoffMassT);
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

  // Orbital delta-v gauge geometry (right pane: x = 415..582, y = 28..215)
  const dvMaxScale = Math.max(14, Math.ceil(res.totalDeltaVKms + 1));
  const gaugeTopY = 36;
  const gaugeHeight = 168;
  const dvToY = (dv: number) =>
    gaugeTopY + gaugeHeight - Math.min(1, Math.max(0, dv / dvMaxScale)) * gaugeHeight;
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
              ? `S${st.stageNumber} Drop (${cumDv.toFixed(2)} km/s)`
              : `S${st.stageNumber} Tank Jettison (-${st.structureMassT.toFixed(1)} t)`,
          color: 'var(--phys-shock)',
        });
      }
    });
    return markers;
  }, [res.stages, res.totalLiftoffMassT, params.plotMode]);

  const regimeLabel = res.reachesLeoIdeal
    ? `Orbit Capable (${res.totalDeltaVKms.toFixed(2)} km/s ≥ 9.3 LEO)`
    : stageCount === 1
      ? `SSTO Gravity Trap (${res.totalDeltaVKms.toFixed(2)} km/s < 9.3 LEO)`
      : `Sub-Orbital (${res.totalDeltaVKms.toFixed(2)} km/s < 9.3 LEO)`;

  return (
    <ExplainerShell
      subjectId="rocket-propulsion"
      subjectTitle="Rocket Propulsion"
      title="Multistage Rocket Staging & Tsiolkovsky Equation"
      tagline="Discard empty propellant tanks mid-ascent to compound mass ratios and reach orbital velocity where single-stage rockets stall."
      regime={{
        label: `${stageCount}-Stage • ${regimeLabel}`,
        tone: res.reachesLeoIdeal ? 'expansion' : stageCount === 1 ? 'critical' : 'shock',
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
          <ParameterSlider
            label="Liftoff Mass"
            symbol="m₀"
            value={params.totalMassT}
            min={50}
            max={3000}
            step={10}
            unit="t"
            precision={0}
            description={`Stage cluster mass: ${(res.totalLiftoffMassT - res.payloadMassT).toFixed(0)} t | Payload fraction: ${res.payloadFractionPct.toFixed(2)}%`}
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
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 250"
          ariaLabel="Multistage rocket mass architecture and delta-v comparison against SSTO"
        >
          {/* Exhaust flame at left nozzle */}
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

          {/* Horizontal proportional stage blocks */}
          {stageVisualSegments.segments.map(({ stage, x, w, propW, structW, color }, idx) => (
            <g key={stage.stageNumber}>
              {/* Propellant portion */}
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
              {/* Dry structural tank slice on right end of stage */}
              <rect
                x={x + propW}
                y={bodyCenterY - bodyHalfH}
                width={structW}
                height={bodyHalfH * 2}
                fill="var(--bg-elevated)"
                stroke={color}
                strokeWidth="2"
              />
              {/* Stage separation seam */}
              {idx < stageVisualSegments.segments.length - 1 && (
                <line
                  x1={x + w}
                  y1={bodyCenterY - bodyHalfH - 12}
                  x2={x + w}
                  y2={bodyCenterY + bodyHalfH + 14}
                  stroke="var(--phys-shock)"
                  strokeDasharray="4 3"
                  strokeWidth="2"
                />
              )}
              <text
                x={x + w / 2}
                y={bodyCenterY - 4}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                S{stage.stageNumber}
              </text>
              <text
                x={x + w / 2}
                y={bodyCenterY + 12}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="10"
                fontFamily="monospace"
              >
                +{stage.deltaVKms.toFixed(2)} km/s
              </text>
              <text
                x={x + w / 2}
                y={bodyCenterY + bodyHalfH + 28}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {stage.stageTotalMassT.toFixed(0)}t (εm={stage.structureMassT.toFixed(1)}t)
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
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            {res.payloadMassT.toFixed(0)}t
          </text>

          {/* Header & Jettisoned Dry Tank Callout */}
          <text
            x="40"
            y="30"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="700"
          >
            {stageCount}-Stage Architecture (m₀ = {res.totalLiftoffMassT.toFixed(0)} t, ε ={' '}
            {res.structuralRatioEps.toFixed(3)})
          </text>
          <text x="40" y="48" fill="var(--text-secondary)" fontSize="11" fontFamily="monospace">
            {stageCount > 1
              ? `Jettisoned dead tank weight mid-flight: ${res.droppedStructuralMassT.toFixed(1)} t`
              : `No separation: dead booster structure (${(res.stages[0]?.structureMassT ?? 0).toFixed(1)} t) rides all the way!`}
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
          <text x="52" y="205" fill="var(--text-secondary)" fontSize="10.5" fontFamily="monospace">
            Staging Bonus Δv vs SSTO:{' '}
            <tspan fill="var(--phys-expansion)" fontWeight="700">
              {res.stagingGainKms >= 0 ? '+' : ''}
              {res.stagingGainKms.toFixed(2)} km/s
            </tspan>
          </text>
          <text x="52" y="221" fill="var(--text-muted)" fontSize="10" fontFamily="monospace">
            SSTO Zero-Payload Limit (m_pay→0): {res.theoreticalSstoZeroPayloadMaxKms.toFixed(2)}{' '}
            km/s
          </text>

          {/* Right Pane: Orbital Velocity Budget Gauge */}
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

          {/* LEO 9.3 km/s Target Line */}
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

          {/* SSTO Bar */}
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
            fontSize="10"
            fontFamily="monospace"
          >
            SSTO
          </text>

          {/* Current Multi-Stage Bar */}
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
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            {stageCount}-Stage
          </text>
        </SvgStage>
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
              {
                axis: 'y',
                value: LEO_DELTA_V_TARGET_KMS,
                label: `Ideal LEO Requirement (${LEO_DELTA_V_TARGET_KMS} km/s)`,
                color: 'var(--phys-expansion)',
              },
              {
                axis: 'y',
                value: res.sstoDeltaVKms,
                label: `Equivalent SSTO Max (${res.sstoDeltaVKms.toFixed(2)} km/s)`,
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
            referenceLines={[
              {
                axis: 'y',
                value: LEO_DELTA_V_TARGET_KMS,
                label: `LEO Target (${LEO_DELTA_V_TARGET_KMS} km/s)`,
                color: 'var(--phys-expansion)',
              },
            ]}
            markers={[
              {
                x: params.stage1ShareFrac * 100,
                y: res.totalDeltaVKms,
                label: `Active (${(params.stage1ShareFrac * 100).toFixed(0)}%, ${res.totalDeltaVKms.toFixed(2)} km/s)`,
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
          value: res.totalDeltaVKms.toFixed(3),
          unit: 'km/s',
          tone: res.reachesLeoIdeal ? 'expansion' : 'shock',
          sublabel: `Target: ${LEO_DELTA_V_TARGET_KMS} km/s LEO`,
        },
        {
          label: 'Staging Gain',
          symbol: 'Δv − Δv₁',
          value: `${res.stagingGainKms >= 0 ? '+' : ''}${res.stagingGainKms.toFixed(2)}`,
          unit: 'km/s',
          tone: res.stagingGainKms > 0 ? 'expansion' : 'critical',
          sublabel: `SSTO: ${res.sstoDeltaVKms.toFixed(2)} km/s`,
        },
        {
          label: 'Payload Fraction',
          symbol: 'm_pay / m₀',
          value: res.payloadFractionPct.toFixed(2),
          unit: '%',
          tone: 'signal',
          sublabel: `${res.payloadMassT.toFixed(0)} t on ${res.totalLiftoffMassT.toFixed(0)} t`,
        },
        {
          label: 'Dropped Dead Mass',
          symbol: 'Σm_s,drop',
          value: res.droppedStructuralMassT.toFixed(1),
          unit: 't',
          tone: 'theory',
          sublabel: `Opt 2S split f₁ = ${(res.optimalStage1Share2Stage * 100).toFixed(0)}%`,
        },
      ]}
      intuition={
        <>
          <p>
            According to the Tsiolkovsky rocket equation, Δv scales only with the{' '}
            <strong>natural logarithm</strong> of mass ratio m₀/m_f. A Single-Stage-To-Orbit (SSTO)
            vehicle must haul its entire empty first-stage fuel tank, booster engines, and
            interstage frame all the way into orbit—capping its maximum Δv at{' '}
            <strong>Isp g₀ ln(1/ε)</strong> even with zero payload!
          </p>
          <p>
            By dropping spent lower stages mid-flight, the upper stage ignites cleanly at a tiny
            initial mass, multiplying effective mass ratios and compounding Δv linearly across
            stages. Notice the sharp acceleration spikes in the <strong>Δv(t)</strong> trace right
            after each structural drop cliff.
          </p>
        </>
      }
      equations={[
        {
          title: 'Multi-Stage Tsiolkovsky Equation & SSTO Ceiling',
          symbolicLatex:
            '\\Delta v_{\\text{total}} = \\sum_{k=1}^{N} I_{\\text{sp},k} g_0 \\ln\\left(\\frac{m_{0,k}}{m_{f,k}}\\right), \\qquad \\Delta v_{\\text{SSTO,max}} = I_{\\text{sp}} g_0 \\ln\\!\\left(\\frac{1}{\\varepsilon}\\right)',
          liveLatex: `\\Delta v_{\\text{total}} = ${res.stages.map((s) => s.deltaVKms.toFixed(2)).join(' + ')} = ${res.totalDeltaVKms.toFixed(2)}\\text{ km/s}, \\quad \\Delta v_{\\text{SSTO,lim}} = ${res.theoreticalSstoZeroPayloadMaxKms.toFixed(2)}\\text{ km/s}`,
        },
      ]}
      derivations={[
        {
          title: 'Stage-by-Stage Dry Mass Separation',
          explanation:
            'At Stage k burnout, vehicle mass is m_{f,k} = m_{0,k} − m_{prop,k}. Separating Stage k discards its dry casing m_{s,k} = ε·m_{stage,k} BEFORE Stage k+1 ignites: m_{0,k+1} = m_{f,k} − m_{s,k}.',
          latex:
            'm_{0,k} = m_{\\text{pay}} + \\sum_{j=k}^{N} m_{\\text{stage},j}, \\qquad m_{f,k} = m_{0,k} - (1 - \\varepsilon)\\,m_{\\text{stage},k}',
        },
        {
          title: 'Lagrange Stage-Split Optimization',
          explanation:
            'For identical structural ratios ε and fixed m₀, m_pay, allocating too small a Stage-1 share f₁ leaves Stage 2 sluggish at low Δv; making f₁ too huge starves the final vacuum stage. Setting ∂Δv/∂f₁ = 0 yields equal stage mass ratios when Isp is uniform, shifting toward larger Stage 1 when upper-stage Isp is higher.',
          latex:
            '\\frac{\\partial (\\Delta v_1 + \\Delta v_2)}{\\partial f_1} = 0 \\implies f_1^* \\approx 0.72\\text{–}0.84',
        },
      ]}
      assumptions={[
        {
          title: 'Impulsive Vacuum Budget (9.3 km/s Ideal LEO)',
          detail:
            'Orbital velocity is ~7.8 km/s; gravity drag (~1.2 km/s), aerodynamic drag (~0.15 km/s), and steering losses add ~1.5 km/s to give the ~9.3 km/s launch requirement.',
          breaksWhen:
            'Low thrust-to-weight rockets (< 1.15 TWR at liftoff) suffer much higher gravity losses than 1.5 km/s.',
        },
        {
          title: 'Uniform Structural Fraction ε Across Stages',
          detail:
            'Models each stage structure as m_s,k = ε · m_stage,k, neglecting cryogenic insulation overhead on upper LH2/LOX stages.',
        },
      ]}
      applications={[
        {
          title: 'SpaceX Falcon 9 (Two-Stage Kerolox)',
          domain: 'Orbital Launchers',
          description:
            'A ~411 t Stage 1 (9 SL Merlins, Isp ≈ 282 s) accelerates a ~111 t Stage 2 (1 Vacuum Merlin, Isp = 348 s) to ~2.3 km/s before MECO separation.',
        },
        {
          title: 'Saturn V (Three-Stage Moon Rocket)',
          domain: 'Deep Space Exploration',
          description:
            'Used kerolox S-IC Stage 1 for dense atmospheric ascent followed by high-Isp hydrolox S-II and S-IVB stages (421 s) to reach ~14+ km/s total Δv.',
        },
      ]}
      questions={[
        {
          id: 'ms-nat-1',
          prompt:
            'At the default 2-stage preset (m₀ = 550 t, m_pay = 12 t, ε = 0.075, f₁ = 0.78, Isp₁ = 290 s, Isp₂ = 350 s), calculate the total ideal Δv delivered (in km/s).',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 9.766,
            toleranceAbs: 0.12,
            unit: 'km/s',
          },
          explanation:
            'm_stages = 538 t → m₁ = 419.64 t (m_s1 = 31.473 t, m_p1 = 388.167 t) gives Δv₁ = 290×9.80665×ln(550/161.833)/1000 = 3.479 km/s. After shedding 31.473 t, m₀,2 = 130.36 t and m_f,2 = 20.877 t → Δv₂ = 350×9.80665×ln(130.36/20.877)/1000 = 6.287 km/s. Total = 9.766 km/s.',
          scenarioLabel: 'Load Default 2-Stage Preset',
          scenarioParams: {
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
          detail: 'Chapter 18: Launch Systems — Staging optimization & ideal velocity budgets.',
        },
        {
          citation: 'George P. Sutton & Oscar Biblarz, Rocket Propulsion Elements (9th ed.)',
          detail: 'Chapter 4: Flight Performance — Tsiolkovsky staging & mass ratios.',
        },
      ]}
      validationSummary="Verified multi-stage dry-mass separation, SSTO ln(1/ε) zero-payload asymptote, and interior Stage-1 split maximum in Vitest."
    />
  );
}
