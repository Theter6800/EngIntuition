import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveMetrologyFits } from '@/physics/manufacturing/castingFormingMetrology';

interface MetroParams extends Record<string, number | boolean | string> {
  nominalMm: number;
  holeTolUm: number;
  shaftLowerUm: number;
  shaftTolUm: number;
}

const SCHEMA: ParamSchema<MetroParams> = {
  nominalMm: { type: 'number', default: 50, min: 20, max: 100, step: 10 },
  holeTolUm: { type: 'number', default: 25, min: 10, max: 60, step: 5 },
  shaftLowerUm: { type: 'number', default: -25, min: -60, max: 60, step: 5 },
  shaftTolUm: { type: 'number', default: 16, min: 8, max: 40, step: 4 },
};

const PRESETS: ScenarioPreset<MetroParams>[] = [
  {
    id: 'h7-g6-clearance',
    label: 'H7 / g6 Precision Sliding Clearance',
    params: { nominalMm: 50, holeTolUm: 25, shaftLowerUm: -25, shaftTolUm: 16 },
  },
  {
    id: 'h7-k6-transition',
    label: 'H7 / k6 Transition Key Fit',
    params: { nominalMm: 50, holeTolUm: 25, shaftLowerUm: 2, shaftTolUm: 16 },
  },
  {
    id: 'h7-p6-interference',
    label: 'H7 / p6 Press-Fit Interference',
    params: { nominalMm: 50, holeTolUm: 25, shaftLowerUm: 26, shaftTolUm: 16 },
  },
];

export function MetrologyFitsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const met = useMemo(
    () =>
      solveMetrologyFits(
        params.nominalMm,
        params.holeTolUm,
        params.shaftLowerUm,
        params.shaftTolUm,
      ),
    [params.holeTolUm, params.nominalMm, params.shaftLowerUm, params.shaftTolUm],
  );

  const regime = {
    label: `${met.fitType} (Min Clearance = ${met.minClearanceUm >= 0 ? `+${met.minClearanceUm}` : met.minClearanceUm} μm, Max = +${met.maxClearanceUm} μm)`,
    tone:
      met.fitType === 'Clearance Fit'
        ? ('expansion' as const)
        : met.fitType === 'Transition Fit'
          ? ('critical' as const)
          : ('shock' as const),
  };

  // Tolerance band bar visualization around Zero Line (y = 130)
  const zeroY = 130;
  const umScale = 1.4;
  const holeTopY = zeroY - met.holeUpperUm * umScale;
  const holeBotY = zeroY - met.holeLowerUm * umScale;
  const shaftTopY = zeroY - met.shaftUpperUm * umScale;
  const shaftBotY = zeroY - met.shaftLowerUm * umScale;

  return (
    <ExplainerShell
      subjectId="manufacturing-materials"
      subjectTitle="Manufacturing & Engineering Materials"
      title="Metrology: Hole/Shaft Limits, Fits & Taylor’s Gauges"
      tagline="Slide shaft tolerance bands across a Hole-Basis H datum (EI = 0) to distinguish Clearance, Transition, and Interference fits—and size GO / NO-GO plug and ring gauges."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <ParameterSlider
            label="Basic Size D"
            symbol="D"
            value={params.nominalMm}
            min={20}
            max={100}
            step={10}
            unit="mm"
            onChange={(v) => setParam('nominalMm', v)}
          />
          <ParameterSlider
            label="Hole H Tolerance (0 to +ES)"
            symbol="IT_H"
            value={params.holeTolUm}
            min={10}
            max={60}
            step={5}
            unit="μm"
            onChange={(v) => setParam('holeTolUm', v)}
          />
          <ParameterSlider
            label="Shaft Lower Deviation (ei)"
            symbol="ei"
            value={params.shaftLowerUm}
            min={-60}
            max={60}
            step={5}
            unit="μm"
            onChange={(v) => setParam('shaftLowerUm', v)}
          />
          <ParameterSlider
            label="Shaft Tolerance Band"
            symbol="IT_S"
            value={params.shaftTolUm}
            min={8}
            max={40}
            step={4}
            unit="μm"
            onChange={(v) => setParam('shaftTolUm', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Zero line tolerance zones for Hole H vs Shaft deviation"
        >
          <line
            x1="60"
            y1={zeroY}
            x2="540"
            y2={zeroY}
            stroke="var(--border-strong)"
            strokeDasharray="5 4"
            strokeWidth="1.5"
          />
          <text x="64" y={zeroY - 6} fill="var(--text-muted)" fontSize="10" fontFamily="monospace">
            Zero Line ({params.nominalMm.toFixed(0)}.000 mm)
          </text>

          {/* Hole Zone */}
          <rect
            x="160"
            y={holeTopY}
            width="95"
            height={Math.max(4, holeBotY - holeTopY)}
            fill="var(--phys-signal)"
            fillOpacity="0.3"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />
          <text
            x="207"
            y={holeTopY - 8}
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            HOLE (+{met.holeUpperUm}/0 μm)
          </text>

          {/* Shaft Zone */}
          <rect
            x="335"
            y={shaftTopY}
            width="95"
            height={Math.max(4, shaftBotY - shaftTopY)}
            fill="var(--phys-shock)"
            fillOpacity="0.3"
            stroke="var(--phys-shock)"
            strokeWidth="2"
          />
          <text
            x="382"
            y={shaftTopY - 8}
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            SHAFT ({met.shaftUpperUm >= 0 ? `+${met.shaftUpperUm}` : met.shaftUpperUm}/
            {met.shaftLowerUm >= 0 ? `+${met.shaftLowerUm}` : met.shaftLowerUm} μm)
          </text>

          <text
            x="300"
            y="216"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            GO Plug: {met.goPlugMm.toFixed(3)} mm • NO-GO Plug: {met.noGoPlugMm.toFixed(3)} mm • GO
            Ring: {met.goRingMm.toFixed(3)} mm
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Fit Class',
          symbol: 'Fit',
          value: met.fitType.split(' ')[0],
          tone:
            met.fitType === 'Clearance Fit'
              ? 'expansion'
              : met.fitType === 'Transition Fit'
                ? 'critical'
                : 'shock',
        },
        {
          label: 'Min Clearance',
          symbol: 'C_min',
          value: `${met.minClearanceUm}`,
          unit: 'μm',
          tone: 'signal',
        },
        {
          label: 'Max Clearance',
          symbol: 'C_max',
          value: `${met.maxClearanceUm}`,
          unit: 'μm',
          tone: 'theory',
        },
        {
          label: 'GO Plug Size',
          symbol: 'GO_H',
          value: met.goPlugMm.toFixed(3),
          unit: 'mm',
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Clearance = Hole − Shaft:</strong> Positive values mean free play; negative
            values mean tight interference! Therefore Minimum Clearance pairs the{' '}
            <strong>Smallest Hole (EI) − Largest Shaft (es)</strong>.
          </p>
          <p>
            <strong>Taylor’s Gauge Rule:</strong> The <strong>GO gauge</strong> inspects Maximum
            Material Condition (smallest hole / largest shaft) across full engagement length, while{' '}
            <strong>NO-GO</strong> checks Minimum Material Condition locally!
          </p>
        </>
      }
      equations={[
        {
          title: 'Clearance Limits & Hole-Basis Allowance',
          symbolicLatex:
            'C_{\\max} = \\text{ES} - \\text{ei}, \\qquad C_{\\min} = \\text{EI} - \\text{es}, \\qquad \\text{Hole } H \\implies \\text{EI} = 0',
          liveLatex: `C_{\\min} = ${met.minClearanceUm}\\,\\mu\\text{m}, \\quad C_{\\max} = ${met.maxClearanceUm}\\,\\mu\\text{m}`,
        },
      ]}
      derivations={[
        {
          title: 'Max Interference = −Min Clearance',
          explanation:
            'Whenever EI − es < 0, shaft upper limit exceeds hole lower limit, yielding press-fit interference I_max = es − EI.',
          latex: 'I_{\\max} = \\text{es} - \\text{EI} = -C_{\\min}',
        },
      ]}
      assumptions={[
        {
          title: 'Rigid Nominal Inspection at Standard 20°C Reference',
          detail: 'Ignores gauge wear allowance and thermal expansion differences.',
          breaksWhen:
            'Dissimilar thermal expansion (aluminum piston in cast-iron block) shifts operating clearance at engine temperature.',
        },
      ]}
      applications={[
        {
          title: 'Bearing Housings, Press-Fit Gears & ISO IT Grades',
          domain: 'Precision Metrology',
          description:
            'Shops keep reamers/broaches standardized on H7 holes and grind shaft diameters (g6/k6/p6) to select fit class.',
        },
      ]}
      questions={[
        {
          id: 'mf-q1',
          prompt:
            'GATE NAT: A 50 mm Hole H7 (0 to +25 μm) mates with a shaft (-25 to -9 μm). Compute Minimum Clearance (in μm).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 9, toleranceAbs: 0.2, unit: 'μm' },
          explanation:
            'Min Clearance = Smallest Hole − Largest Shaft = 0 − (−9) = +9 μm (Clearance Fit!).',
          scenarioLabel: 'Load H7/g6 Clearance',
          scenarioParams: { nominalMm: 50, holeTolUm: 25, shaftLowerUm: -25, shaftTolUm: 16 },
        },
      ]}
      references={[
        {
          citation: 'R. K. Jain, Engineering Metrology (GATE Standard)',
          detail: 'Chapter 6: Limits, Fits, Tolerances & Taylor’s Principle of Gauge Design.',
        },
      ]}
      validationSummary="Verified Clearance/Transition/Interference limits and Taylor MMC/LMC gauge dimensions in Vitest."
    />
  );
}
