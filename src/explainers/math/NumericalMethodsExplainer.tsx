import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveNumericalMethods, type RootFuncKind } from '@/physics/math/gateMath';

interface NmParams extends Record<string, number | boolean | string> {
  funcKind: RootFuncKind;
  x0: number;
  nPanels: number;
}

const SCHEMA: ParamSchema<NmParams> = {
  funcKind: {
    type: 'string',
    default: 'cubicWellBehaved',
    options: ['cubicWellBehaved', 'flatTangentTrap', 'trigWave'],
  },
  x0: { type: 'number', default: 2.5, min: -1.8, max: 2.8, step: 0.1 },
  nPanels: { type: 'number', default: 4, min: 2, max: 16, step: 2 },
};

const PRESETS: ScenarioPreset<NmParams>[] = [
  {
    id: 'cubic-exact-simpson',
    label: 'Cubic: Rapid NR + Exact Simpson 1/3',
    params: { funcKind: 'cubicWellBehaved', x0: 2.5, nPanels: 4 },
  },
  {
    id: 'flat-slope-overshoot',
    label: 'Flat-Slope Trap (f′(x₀) ≈ 0 Overshoot!)',
    params: { funcKind: 'flatTangentTrap', x0: 1.0, nPanels: 4 },
  },
];

export function NumericalMethodsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const nm = useMemo(
    () => solveNumericalMethods(params.funcKind, params.x0, params.nPanels),
    [params.funcKind, params.nPanels, params.x0],
  );

  const regime = nm.rootConverged
    ? {
        label: `NR Converged to Root x* = ${nm.rootEst.toFixed(5)} • Simpson 1/3 Error = ${nm.simpsonError.toExponential(1)}`,
        tone: 'expansion' as const,
      }
    : {
        label: `NEAR-ZERO DERIVATIVE TRAP: Tangent Overshot (f(x₆) still non-zero — pick a better x₀!)`,
        tone: 'shock' as const,
      };

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Numerical Methods: Newton–Raphson & Simpson’s 1/3 Rule"
      tagline="Watch Newton–Raphson slide down tangent lines—until f′(x₀) ≈ 0 throws iterates far away—and verify why Simpson’s 1/3 integrates cubics with zero error."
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
            label="Test Function f(x)"
            value={params.funcKind}
            options={[
              { value: 'cubicWellBehaved', label: 'x³ − 2x − 5' },
              { value: 'flatTangentTrap', label: 'x³ − 3x + 1 (Trap)' },
              { value: 'trigWave', label: 'sin(x)+0.35x−1.2' },
            ]}
            onChange={(v) => setParam('funcKind', v)}
          />
          <ParameterSlider
            label="Initial Guess x₀"
            symbol="x₀"
            value={params.x0}
            min={-1.8}
            max={2.8}
            step={0.1}
            precision={1}
            onChange={(v) => setParam('x0', v)}
          />
          <ParameterSlider
            label="Integration Subintervals (Even)"
            symbol="N"
            value={params.nPanels}
            min={2}
            max={16}
            step={2}
            onChange={(v) => setParam('nPanels', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Newton-Raphson iteration log and numerical quadrature comparison"
        >
          <rect
            x="24"
            y="26"
            width="265"
            height="172"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="40"
            y="48"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Newton–Raphson Iterations:
          </text>
          {nm.nrSteps.slice(0, 5).map((s, idx) => (
            <text
              key={s.iter}
              x="40"
              y={74 + idx * 24}
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
            >
              k={s.iter}: x={s.x.toFixed(4)} → f={s.fx.toFixed(4)}
            </text>
          ))}

          <rect
            x="308"
            y="26"
            width="268"
            height="172"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="324"
            y="48"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            ∫₀² f(x) dx (N = {nm.nPanels} Panels):
          </text>
          <text x="324" y="82" fill="var(--text-primary)" fontSize="11" fontFamily="monospace">
            Exact Integral : {nm.exactIntegral.toFixed(5)}
          </text>
          <text x="324" y="110" fill="var(--phys-critical)" fontSize="11" fontFamily="monospace">
            Trapezoidal O(h²): {nm.trapezoidalEst.toFixed(5)}
          </text>
          <text
            x="324"
            y="138"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Simpson 1/3 O(h⁴): {nm.simpsonEst.toFixed(5)}
          </text>
          <text x="324" y="170" fill="var(--phys-theory)" fontSize="10" fontFamily="monospace">
            |Err_Simp| = {nm.simpsonError.toExponential(2)} vs |Err_Trap| ={' '}
            {nm.trapError.toExponential(2)}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Function f(x) and First Three Newton–Raphson Iterates"
          xLabel="x"
          yLabel="f(x)"
          series={[
            {
              id: 'fx',
              label: 'f(x)',
              points: nm.curve,
              color: 'var(--phys-signal)',
            },
          ]}
          markers={nm.nrSteps.slice(0, 3).map((s, idx) => ({
            x: s.x,
            y: s.fx,
            label: `x${idx}`,
            color: idx === 0 ? 'var(--phys-shock)' : 'var(--phys-expansion)',
          }))}
          referenceLines={[
            { axis: 'y', value: 0, label: 'f(x)=0 Root Line', color: 'var(--border-strong)' },
          ]}
          xDomain={[-2.2, 3.0]}
        />
      }
      telemetry={[
        {
          label: 'Root Estimate',
          symbol: 'x*',
          value: nm.rootEst.toFixed(5),
          tone: nm.rootConverged ? 'expansion' : 'shock',
        },
        {
          label: 'Last Residual',
          symbol: '|f(x₆)|',
          value: Math.abs(nm.nrSteps[5]?.fx ?? 0).toExponential(1),
          tone: 'signal',
        },
        { label: 'Simpson 1/3', symbol: 'I_simp', value: nm.simpsonEst.toFixed(5), tone: 'theory' },
        {
          label: 'Simpson Error',
          symbol: 'ε_S',
          value: nm.simpsonError.toExponential(1),
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Newton–Raphson</strong> achieves blazing <strong>quadratic convergence</strong>{' '}
            (doubling accurate digits every iteration!), yet divides directly by f′(x_n)—so starting
            near a local flat extrema f′ ≈ 0 fires the next guess across the graph!
          </p>
          <p>
            <strong>Simpson’s 1/3 Rule</strong> fits parabolas across pairs of panels; by symmetry,
            its cubic error cancels identically—giving{' '}
            <strong>exact zero error on polynomials up to degree 3</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Newton–Raphson Formula & Simpson’s 1/3 Quadrature',
          symbolicLatex:
            "x_{n+1} = x_n - \\frac{f(x_n)}{f'(x_n)}, \\qquad \\int_{x_0}^{x_2} f(x)\\,dx \\approx \\frac{h}{3}\\left(y_0 + 4y_1 + y_2\\right)",
          liveLatex: `x^* = ${nm.rootEst.toFixed(5)}, \\quad I_{\\text{Simp}} = ${nm.simpsonEst.toFixed(5)}`,
        },
      ]}
      derivations={[
        {
          title: 'Simpson 1/3 Degree-of-Precision 3 Bonus',
          explanation:
            'Its error term scales with the 4th derivative −(b−a)h⁴ f⁽⁴⁾(ξ)/180, which vanishes identically whenever degree ≤ 3.',
          latex:
            '|E_{\\text{Simp}}| = \\frac{(b-a)h^4}{180}|f^{(4)}(\\xi)| \\implies 0\\text{ for cubics}',
        },
      ]}
      assumptions={[
        {
          title: 'Simple Root f′(x*) ≠ 0 & Even Subinterval Count N for Simpson 1/3',
          detail: 'Requires even N (3/8 rule requires multiples of 3).',
          breaksWhen: 'Multiple roots degrade NR convergence from quadratic to slow linear.',
        },
      ]}
      applications={[
        {
          title: 'Colebrook Friction Factor & Compressor Map Solvers',
          domain: 'Scientific Computing',
          description:
            'Nonlinear implicit engineering equations solve in 3–5 Newton steps once started away from horizontal tangents.',
        },
      ]}
      questions={[
        {
          id: 'nm-q1',
          prompt:
            'GATE NAT: Perform one Newton–Raphson iteration on f(x) = x² − 5 starting at x₀ = 2.0. Compute x₁.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 2.25, toleranceAbs: 0.01 },
          explanation: 'f(2) = 4 − 5 = −1, f′(2) = 2(2) = 4. Thus x₁ = 2.0 − (−1)/4 = 2.25.',
          scenarioLabel: 'Load Cubic + Simpson 1/3',
          scenarioParams: { funcKind: 'cubicWellBehaved', x0: 2.5, nPanels: 4 },
        },
      ]}
      references={[
        {
          citation: 'S. S. Sastry, Introductory Methods of Numerical Analysis (GATE Standard)',
          detail: 'Chapters 2 & 6: Solution of Algebraic Equations & Numerical Integration.',
        },
      ]}
      validationSummary="Verified Newton quadratic root convergence and exact 0-error cubic Simpson quadrature in Vitest."
    />
  );
}
