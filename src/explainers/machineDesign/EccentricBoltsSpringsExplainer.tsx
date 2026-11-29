import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveEccentricJointAndSpring } from '@/physics/machineDesign/fatigueAndJoints';

interface JointParams extends Record<string, number | boolean | string> {
  loadPKn: number;
  eccentricityMm: number;
  boltSpacingMm: number;
  springIndexC: number;
}

const SCHEMA: ParamSchema<JointParams> = {
  loadPKn: { type: 'number', default: 12, min: 2, max: 30, step: 2 },
  eccentricityMm: { type: 'number', default: 140, min: 0, max: 260, step: 20 },
  boltSpacingMm: { type: 'number', default: 80, min: 40, max: 140, step: 10 },
  springIndexC: { type: 'number', default: 6, min: 3.5, max: 12, step: 0.5 },
};

const PRESETS: ScenarioPreset<JointParams>[] = [
  {
    id: 'cantilever-bracket',
    label: 'Eccentric Bracket (e = 140 mm, TR/BR Critical)',
    params: { loadPKn: 12, eccentricityMm: 140, boltSpacingMm: 80, springIndexC: 6 },
  },
  {
    id: 'centric-pure-shear',
    label: 'Zero Eccentricity (Uniform P/4 Load)',
    params: { loadPKn: 12, eccentricityMm: 0, boltSpacingMm: 80, springIndexC: 6 },
  },
  {
    id: 'tight-spring-wahl',
    label: 'Tight Coil Spring (C = 4 → High Wahl K_W)',
    params: { loadPKn: 8, eccentricityMm: 100, boltSpacingMm: 80, springIndexC: 4 },
  },
];

export function EccentricBoltsSpringsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const ej = useMemo(
    () =>
      solveEccentricJointAndSpring(
        params.loadPKn,
        params.eccentricityMm,
        params.boltSpacingMm,
        params.springIndexC,
        8,
      ),
    [params.boltSpacingMm, params.eccentricityMm, params.loadPKn, params.springIndexC],
  );

  const regime =
    params.eccentricityMm === 0
      ? {
          label: `Centric Shear Only: Equal Bolt Load F = ${(params.loadPKn / 4).toFixed(2)} kN each`,
          tone: 'expansion' as const,
        }
      : {
          label: `TR & BR Bolts Critical (F_max = ${ej.maxBoltShearKn.toFixed(2)} kN = ${(ej.maxBoltShearKn / (params.loadPKn / 4)).toFixed(1)}× Direct Shear!)`,
          tone: 'shock' as const,
        };

  // Bracket SVG centered at CG (160, 118)
  const cgX = 160;
  const cgY = 118;
  const scale = 0.85;
  const loadX = cgX + params.eccentricityMm * 0.65;

  return (
    <ExplainerShell
      subjectId="machine-design"
      subjectTitle="Machine Design"
      title="Eccentric Bolted Joints & Helical Spring Wahl Factor"
      tagline="Combine primary direct shear (P/n) vectorially with secondary moment shear (M r / Σr²) to spot the critical bolt—and see how coil curvature spikes spring inner-fiber shear via K_W."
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
            label="Bracket Load P"
            symbol="P"
            value={params.loadPKn}
            min={2}
            max={30}
            step={2}
            unit="kN"
            onChange={(v) => setParam('loadPKn', v)}
          />
          <ParameterSlider
            label="Load Eccentricity"
            symbol="e"
            value={params.eccentricityMm}
            min={0}
            max={260}
            step={20}
            unit="mm"
            onChange={(v) => setParam('eccentricityMm', v)}
          />
          <ParameterSlider
            label="Bolt Pattern Spacing"
            symbol="s"
            value={params.boltSpacingMm}
            min={40}
            max={140}
            step={10}
            unit="mm"
            onChange={(v) => setParam('boltSpacingMm', v)}
          />
          <ParameterSlider
            label="Spring Index D/d"
            symbol="C"
            value={params.springIndexC}
            min={3.5}
            max={12}
            step={0.5}
            precision={1}
            onChange={(v) => setParam('springIndexC', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="4-bolt bracket showing critical right bolts under eccentric downward load P"
        >
          {/* Bracket arm */}
          <polygon
            points={`${cgX - 52},${cgY - 56} ${cgX + 52},${cgY - 56} ${loadX + 18},${cgY - 12} ${loadX + 18},${cgY + 12} ${cgX + 52},${cgY + 56} ${cgX - 52},${cgY + 56}`}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* 4 Bolts */}
          {ej.bolts.map((b) => {
            const bx = cgX + b.xMm * scale;
            const by = cgY - b.yMm * scale;
            const col = b.isCritical ? 'var(--phys-shock)' : 'var(--phys-signal)';
            return (
              <g key={b.id}>
                <circle
                  cx={bx}
                  cy={by}
                  r="7"
                  fill={col}
                  stroke="var(--bg-surface)"
                  strokeWidth="2"
                />
                <text
                  x={bx + (b.xMm >= 0 ? 11 : -36)}
                  y={by + 4}
                  fill={col}
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {b.fResultantKn.toFixed(1)}kN
                </text>
              </g>
            );
          })}

          {/* Applied downward load P at distance e */}
          <line
            x1={loadX}
            y1={cgY + 4}
            x2={loadX}
            y2={cgY + 62}
            stroke="var(--phys-critical)"
            strokeWidth="3"
            markerEnd="url(#arrow-critical)"
          />
          <text
            x={loadX + 8}
            y={cgY + 54}
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            P={params.loadPKn}kN (e={params.eccentricityMm})
          </text>

          {/* Helical spring summary box on right */}
          <rect
            x="372"
            y="34"
            width="205"
            height="170"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="388"
            y="60"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Helical Spring (d = 8 mm)
          </text>
          <text x="388" y="88" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Index C = D/d : {ej.springIndexC.toFixed(1)}
          </text>
          <text
            x="388"
            y="114"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Wahl Factor K_W: {ej.wahlFactorKw.toFixed(3)}
          </text>
          <text x="388" y="140" fill="var(--phys-shock)" fontSize="11" fontFamily="monospace">
            Max τ (d=8mm): {ej.springShearMpa.toFixed(0)} MPa
          </text>
          <text x="388" y="172" fill="var(--phys-expansion)" fontSize="10" fontFamily="monospace">
            F_primary = {(params.loadPKn / 4).toFixed(2)} kN/bolt
          </text>
        </SvgStage>
      }
      secondaryViz={undefined}
      telemetry={[
        {
          label: 'Critical Bolt F',
          symbol: 'F_max',
          value: ej.maxBoltShearKn.toFixed(2),
          unit: 'kN',
          tone: 'shock',
        },
        {
          label: 'Primary F₁',
          symbol: 'P/4',
          value: (params.loadPKn / 4).toFixed(2),
          unit: 'kN',
          tone: 'signal',
        },
        {
          label: 'Wahl Factor',
          symbol: 'K_W',
          value: ej.wahlFactorKw.toFixed(3),
          tone: 'critical',
        },
        {
          label: 'Max Spring τ',
          symbol: 'τ_sp',
          value: ej.springShearMpa.toFixed(0),
          unit: 'MPa',
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            In an eccentric bracket loaded on the right, downward torque tries to spin the plate
            clockwise. On the <strong>right-side bolts (TR &amp; BR)</strong>, both primary downward
            shear AND secondary rotational shear point downward—adding up dangerously, whereas on
            the left bolts they partially cancel!
          </p>
          <p>
            In helical springs, tight coils (small C = D/d) crowd shear stress sharply onto the{' '}
            <strong>inner wire surface</strong>, captured by Wahl’s correction factor{' '}
            <strong>K_W = (4C−1)/(4C−4) + 0.615/C</strong>.
          </p>
        </>
      }
      equations={[
        {
          title: 'Eccentric Secondary Shear & Helical Spring Wahl Stress',
          symbolicLatex:
            'F_{2,i} = \\frac{M\\,r_i}{\\sum r_j^2}, \\qquad K_W = \\frac{4C - 1}{4C - 4} + \\frac{0.615}{C}, \\qquad \\tau = K_W\\frac{8 F D}{\\pi d^3}',
          liveLatex: `F_{\\max} = ${ej.maxBoltShearKn.toFixed(2)}\\text{ kN}, \\quad K_W = ${ej.wahlFactorKw.toFixed(3)}`,
        },
      ]}
      derivations={[
        {
          title: 'Two Components of Wahl Factor K_W = K_s · K_c',
          explanation:
            '(4C−1)/(4C−4) accounts for beam-like curved-wire stress concentration at the inner fiber, while 0.615/C accounts for direct transverse shear P/A.',
          latex:
            'K_W = \\underbrace{\\frac{4C - 1}{4C - 4}}_{\\text{Curvature}} + \\underbrace{\\frac{0.615}{C}}_{\\text{Direct Shear}}',
        },
      ]}
      assumptions={[
        {
          title: 'Rigid Bracket Plate & Identical Bolt Shear Stiffness',
          detail: 'Locates rotation center at geometric centroid of equal-area bolts.',
          breaksWhen:
            'Eccentric tension brackets (out-of-plane prying) tilt around the bottom toe instead of bolt CG.',
        },
      ]}
      applications={[
        {
          title: 'Structural Column Brackets & Valve Return Springs',
          domain: 'Machine Design',
          description:
            'Keeping spring index C between 6 and 9 balances compact coil volume against excessive Wahl stress concentration.',
        },
      ]}
      questions={[
        {
          id: 'eb-q1',
          prompt:
            'GATE NAT: A helical compression spring has spring index C = D / d = 6. Compute the Wahl stress correction factor K_W.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 1.2525, tolerancePct: 1.5 },
          explanation:
            'K_W = (4×6 − 1)/(4×6 − 4) + 0.615/6 = 23/20 + 0.1025 = 1.15 + 0.1025 = 1.2525.',
          scenarioLabel: 'Load C = 6 Spring',
          scenarioParams: { loadPKn: 12, eccentricityMm: 140, boltSpacingMm: 80, springIndexC: 6 },
        },
      ]}
      references={[
        {
          citation: 'V. B. Bhandari, Design of Machine Elements (GATE Reference)',
          detail: 'Chapters 7 & 10: Riveted/Bolted Eccentric Joints & Helical Springs.',
        },
      ]}
      validationSummary="Verified critical bolt identification and exact Wahl factor K_W formula in Vitest."
    />
  );
}
