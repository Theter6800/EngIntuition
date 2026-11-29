import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFrictionBeltBlock } from '@/physics/mechanics/frictionAndDynamics';

interface FrictionParams extends Record<string, number | boolean | string> {
  focus: 'belt' | 'block';
  mu: number;
  wrapDeg: number;
  tSlackN: number;
  blockWidthM: number;
  pushHeightM: number;
}

const SCHEMA: ParamSchema<FrictionParams> = {
  focus: { type: 'string', default: 'belt', options: ['belt', 'block'] },
  mu: { type: 'number', default: 0.3, min: 0.05, max: 0.75, step: 0.05 },
  wrapDeg: { type: 'number', default: 180, min: 30, max: 360, step: 15 },
  tSlackN: { type: 'number', default: 100, min: 50, max: 500, step: 50 },
  blockWidthM: { type: 'number', default: 0.8, min: 0.4, max: 1.6, step: 0.1 },
  pushHeightM: { type: 'number', default: 1.4, min: 0.3, max: 2.2, step: 0.1 },
};

const PRESETS: ScenarioPreset<FrictionParams>[] = [
  {
    id: 'half-wrap-pulley',
    label: '180° Flat Pulley (μ = 0.3)',
    params: { focus: 'belt', mu: 0.3, wrapDeg: 180, tSlackN: 100 },
  },
  {
    id: 'full-capstan',
    label: '360° Full Capstan Wrap (Exponential Hold!)',
    params: { focus: 'belt', mu: 0.35, wrapDeg: 360, tSlackN: 100 },
  },
  {
    id: 'tall-crate-tip',
    label: 'Tall Crate Tipping Before Slipping',
    params: { focus: 'block', mu: 0.4, blockWidthM: 0.6, pushHeightM: 1.6 },
  },
];

export function FrictionBeltExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fr = useMemo(
    () =>
      solveFrictionBeltBlock(
        params.mu,
        params.wrapDeg,
        params.tSlackN,
        params.blockWidthM,
        params.pushHeightM,
        500,
      ),
    [params.blockWidthM, params.mu, params.pushHeightM, params.tSlackN, params.wrapDeg],
  );

  const regime =
    params.focus === 'belt'
      ? {
          label: `Belt Capstan Amplification: T₁/T₂ = ${fr.beltRatio.toFixed(2)}× (Max T₁ = ${fr.tTightMaxN.toFixed(0)} N)`,
          tone: 'expansion' as const,
        }
      : fr.failsBy === 'tip'
        ? {
            label: `TIPS OVER FIRST (P_tip = ${fr.pTipN.toFixed(0)} N < P_slip = ${fr.pSlipN.toFixed(0)} N)!`,
            tone: 'shock' as const,
          }
        : {
            label: `SLIDES FIRST (P_slip = ${fr.pSlipN.toFixed(0)} N ≤ P_tip = ${fr.pTipN.toFixed(0)} N)`,
            tone: 'signal' as const,
          };

  const endAngle = ((-90 + params.wrapDeg) * Math.PI) / 180;
  const pulleyCx = 300;
  const pulleyCy = 120;
  const pulleyR = 54;
  const arcFlag = params.wrapDeg > 180 ? 1 : 0;
  const ax = pulleyCx + pulleyR * Math.cos(endAngle);
  const ay = pulleyCy + pulleyR * Math.sin(endAngle);

  return (
    <ExplainerShell
      subjectId="engineering-mechanics"
      subjectTitle="Engineering Mechanics"
      title="Belt Capstan Friction & Block Slip-vs-Tipping Thresholds"
      tagline="See why belt tension grows exponentially with wrap angle T₁/T₂ = e^(μθ)—and check whether a tall block slides or tips over first."
      regime={regime}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Mechanism Focus"
            value={params.focus}
            options={[
              { value: 'belt', label: 'Belt / Capstan Friction' },
              { value: 'block', label: 'Block Slip vs. Tipping' },
            ]}
            onChange={(v) => setParam('focus', v)}
          />
          <ParameterSlider
            label="Friction Coefficient"
            symbol="μ"
            value={params.mu}
            min={0.05}
            max={0.75}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('mu', v)}
          />
          {params.focus === 'belt' ? (
            <>
              <ParameterSlider
                label="Wrap Angle"
                symbol="θ"
                value={params.wrapDeg}
                min={30}
                max={360}
                step={15}
                unit="°"
                onChange={(v) => setParam('wrapDeg', v)}
              />
              <ParameterSlider
                label="Slack-Side Tension"
                symbol="T₂"
                value={params.tSlackN}
                min={50}
                max={500}
                step={50}
                unit="N"
                onChange={(v) => setParam('tSlackN', v)}
              />
            </>
          ) : (
            <>
              <ParameterSlider
                label="Block Base Width"
                symbol="b"
                value={params.blockWidthM}
                min={0.4}
                max={1.6}
                step={0.1}
                unit="m"
                precision={1}
                onChange={(v) => setParam('blockWidthM', v)}
              />
              <ParameterSlider
                label="Push Height"
                symbol="h"
                value={params.pushHeightM}
                min={0.3}
                max={2.2}
                step={0.1}
                unit="m"
                precision={1}
                onChange={(v) => setParam('pushHeightM', v)}
              />
            </>
          )}
        </>
      }
      primaryViz={
        params.focus === 'belt' ? (
          <SvgStage
            viewBox="0 0 600 235"
            ariaLabel="Pulley belt wrap angle showing tight side T1 and slack side T2"
          >
            <circle
              cx={pulleyCx}
              cy={pulleyCy}
              r={pulleyR}
              fill="var(--bg-elevated)"
              stroke="var(--text-primary)"
              strokeWidth="2.5"
            />
            <circle cx={pulleyCx} cy={pulleyCy} r="6" fill="var(--text-primary)" />
            <path
              d={`M ${pulleyCx} ${pulleyCy - pulleyR} A ${pulleyR} ${pulleyR} 0 ${arcFlag} 1 ${ax.toFixed(1)} ${ay.toFixed(1)}`}
              fill="none"
              stroke="var(--phys-shock)"
              strokeWidth="5"
            />
            <line
              x1={pulleyCx}
              y1={pulleyCy - pulleyR}
              x2={pulleyCx - 130}
              y2={pulleyCy - pulleyR}
              stroke="var(--phys-shock)"
              strokeWidth="4"
              markerEnd="url(#arrow-shock)"
            />
            <text
              x="155"
              y={pulleyCy - pulleyR - 12}
              fill="var(--phys-shock)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Tight T₁ = {fr.tTightMaxN.toFixed(0)} N
            </text>
            <line
              x1={pulleyCx}
              y1={pulleyCy + pulleyR}
              x2={pulleyCx - 95}
              y2={pulleyCy + pulleyR}
              stroke="var(--phys-signal)"
              strokeWidth="3"
              markerEnd="url(#arrow-signal)"
            />
            <text
              x="180"
              y={pulleyCy + pulleyR + 18}
              fill="var(--phys-signal)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Slack T₂ = {fr.tSlackN} N
            </text>
            <text
              x="300"
              y="218"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              Wrap θ = {params.wrapDeg}° ({((params.wrapDeg * Math.PI) / 180).toFixed(2)} rad) →
              Ratio e^(μθ) = {fr.beltRatio.toFixed(2)}×
            </text>
          </SvgStage>
        ) : (
          <SvgStage
            viewBox="0 0 600 235"
            ariaLabel="Block on floor comparing sliding threshold vs tipping corner moment"
          >
            <line
              x1="80"
              y1="185"
              x2="520"
              y2="185"
              stroke="var(--border-strong)"
              strokeWidth="3"
            />
            <rect
              x={300 - params.blockWidthM * 48}
              y="68"
              width={params.blockWidthM * 96}
              height="117"
              fill="var(--phys-signal)"
              fillOpacity="0.2"
              stroke="var(--phys-signal)"
              strokeWidth="2.2"
            />
            {/* Push Force P at height h */}
            <line
              x1={235 - params.blockWidthM * 48}
              y1={185 - params.pushHeightM * 48}
              x2={298 - params.blockWidthM * 48}
              y2={185 - params.pushHeightM * 48}
              stroke="var(--phys-shock)"
              strokeWidth="3"
              markerEnd="url(#arrow-shock)"
            />
            <text
              x="200"
              y={180 - params.pushHeightM * 48}
              textAnchor="end"
              fill="var(--phys-shock)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              Push P ({fr.governingForceN.toFixed(0)} N → {fr.failsBy.toUpperCase()})
            </text>
            <text
              x="300"
              y="214"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontFamily="monospace"
            >
              P_slip = μW = {fr.pSlipN.toFixed(0)} N • P_tip = W(b/2)/h = {fr.pTipN.toFixed(0)} N
            </text>
          </SvgStage>
        )
      }
      secondaryViz={
        <Plot2D
          title="Capstan Tension Ratio T₁ / T₂ = e^(μθ) Across Wrap Angle θ"
          xLabel="Wrap Angle θ [deg]"
          yLabel="Tension Amplification T₁ / T₂ [-]"
          series={[
            {
              id: 'capstan',
              label: `e^(μθ) at μ = ${params.mu.toFixed(2)}`,
              points: fr.beltCurve.map((p) => ({ x: p.wrapDeg, y: p.ratio })),
              color: 'var(--phys-shock)',
            },
          ]}
          markers={[
            {
              x: params.wrapDeg,
              y: fr.beltRatio,
              label: `${fr.beltRatio.toFixed(2)}×`,
              color: 'var(--phys-expansion)',
            },
          ]}
          xDomain={[30, 360]}
        />
      }
      telemetry={[
        {
          label: 'Tension Ratio',
          symbol: 'T₁/T₂',
          value: fr.beltRatio.toFixed(2),
          unit: '×',
          tone: 'expansion',
        },
        {
          label: 'Max Tight T₁',
          symbol: 'T₁',
          value: fr.tTightMaxN.toFixed(0),
          unit: 'N',
          tone: 'shock',
        },
        {
          label: 'Slip Threshold',
          symbol: 'P_slip',
          value: fr.pSlipN.toFixed(0),
          unit: 'N',
          tone: 'signal',
        },
        {
          label: 'Tip Threshold',
          symbol: 'P_tip',
          value: fr.pTipN.toFixed(0),
          unit: 'N',
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Wrapping a rope or flat belt around a pulley multiplies holding power{' '}
            <strong>exponentially</strong>: each tiny arc dθ feeds normal force into Coulomb
            friction, so <strong>T₁ / T₂ = e^(μθ)</strong> (with θ strictly in radians!). Doubling
            wrap from 180° to 360° <em>squares</em> the holding ratio!
          </p>
          <p>
            For pushing crates or ladder problems, always compute <strong>BOTH</strong> impending
            motion bounds: sliding (P_slip = μW) and corner tipping (P_tip = W·(b/2)/h). Whichever
            requires the <strong>smaller force</strong> happens first!
          </p>
        </>
      }
      equations={[
        {
          title: 'Capstan Belt Equation & Block Slip vs. Tipping',
          symbolicLatex:
            '\\frac{T_1}{T_2} = e^{\\mu\\theta_{\\text{rad}}}, \\qquad P_{\\text{slip}} = \\mu W, \\qquad P_{\\text{tip}} = \\frac{W(b/2)}{h}',
          liveLatex: `T_1/T_2 = e^{${params.mu.toFixed(2)} \\times ${((params.wrapDeg * Math.PI) / 180).toFixed(2)}} = ${fr.beltRatio.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Differential Capstan Balance dT = μ T dθ',
          explanation:
            'Normal force dN = T dθ creates friction dT = μ dN = μ T dθ; integrating from θ = 0 to θ_wrap gives ln(T₁/T₂) = μθ directly.',
          latex:
            '\\int_{T_2}^{T_1} \\frac{dT}{T} = \\int_0^\\theta \\mu\\,d\\phi \\implies \\frac{T_1}{T_2} = e^{\\mu\\theta}',
        },
      ]}
      assumptions={[
        {
          title: 'Impending Gross Slip & Massless Flexible Belt',
          detail:
            'Neglects belt centrifugal tension (ρAv²) at high speed and belt bending stiffness.',
          breaksWhen:
            'At high pulley speeds (> 25 m/s), centrifugal tension T_c = m′v² reduces usable grip.',
        },
      ]}
      applications={[
        {
          title: 'Ship Bollards, Band Brakes & Belt Drives',
          domain: 'Machinery & Mechanics',
          description:
            'Dockworkers hold multi-ton ship lines easily simply by taking two full turns (4π rad) around a capstan.',
        },
      ]}
      questions={[
        {
          id: 'fr-q1',
          prompt:
            'GATE NAT: A flat belt wraps 180° (π rad) around a pulley with μ = 0.30 and slack tension T₂ = 100 N. Calculate maximum tight-side tension T₁ before slip (in N).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 256.6, tolerancePct: 1.5, unit: 'N' },
          explanation: 'θ = π rad, so T₁ = 100 × e^(0.30 × π) = 100 × e^0.9425 = 256.6 N.',
          scenarioLabel: 'Load 180° Pulley',
          scenarioParams: { focus: 'belt', mu: 0.3, wrapDeg: 180, tSlackN: 100 },
        },
      ]}
      references={[
        {
          citation: 'J. L. Meriam & L. G. Kraige; S. S. Bhavikatti, Engineering Mechanics',
          detail: 'Chapter 6: Friction — Belt Friction & Impending Tipping.',
        },
      ]}
      validationSummary="Verified exponential T₁/T₂ = exp(μθ) and slip vs. tip crossover thresholds in Vitest."
    />
  );
}
