import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveProbabilityDistribution, type DistKind } from '@/physics/math/gateMath';

interface ProbParams extends Record<string, number | boolean | string> {
  kind: DistKind;
  paramA: number;
  paramB: number;
  cutoffX: number;
}

const SCHEMA: ParamSchema<ProbParams> = {
  kind: { type: 'string', default: 'normal', options: ['normal', 'poisson', 'binomial'] },
  paramA: { type: 'number', default: 50, min: 1, max: 100, step: 1 },
  paramB: { type: 'number', default: 10, min: 0.1, max: 20, step: 0.5 },
  cutoffX: { type: 'number', default: 60, min: 0, max: 120, step: 1 },
};

const PRESETS: ScenarioPreset<ProbParams>[] = [
  {
    id: 'gaussian-1sigma',
    label: 'Normal N(50, 10²): 1σ Upper Tail (P > 60 ≈ 15.9%)',
    params: { kind: 'normal', paramA: 50, paramB: 10, cutoffX: 60 },
  },
  {
    id: 'poisson-arrivals',
    label: 'Poisson Arrivals (λ = 4): P(X ≤ 3)',
    params: { kind: 'poisson', paramA: 4, paramB: 1, cutoffX: 3 },
  },
  {
    id: 'binomial-coin',
    label: 'Binomial Coin Tosses (n = 10, p = 0.5)',
    params: { kind: 'binomial', paramA: 10, paramB: 0.5, cutoffX: 5 },
  },
];

export function ProbabilityDistributionsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const dist = useMemo(() => {
    const pA = params.kind === 'normal' ? params.paramA : Math.min(18, Math.max(1, params.paramA));
    const pB =
      params.kind === 'binomial'
        ? Math.min(0.95, Math.max(0.05, params.paramB > 1 ? 0.5 : params.paramB))
        : params.paramB;
    return solveProbabilityDistribution(params.kind, pA, pB, params.cutoffX);
  }, [params.cutoffX, params.kind, params.paramA, params.paramB]);

  const regime = {
    label: `${params.kind.toUpperCase()}: μ = ${dist.mean.toFixed(2)}, σ = ${dist.stdDev.toFixed(2)} • P(X ≤ ${dist.cutoffX.toFixed(0)}) = ${(dist.pLessEqual * 100).toFixed(1)}%`,
    tone: 'signal' as const,
  };

  return (
    <ExplainerShell
      subjectId="engineering-math"
      subjectTitle="Engineering Mathematics"
      title="Probability Distributions: Normal, Poisson & Binomial"
      tagline="Compute cumulative tails P(X ≤ x), Z-scores, and mean–variance behavior across continuous Gaussian bells and discrete defect/arrival counts."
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
            label="Distribution Family"
            value={params.kind}
            options={[
              { value: 'normal', label: 'Normal (Gaussian)' },
              { value: 'poisson', label: 'Poisson (λ)' },
              { value: 'binomial', label: 'Binomial (n, p)' },
            ]}
            onChange={(v) => {
              if (v === 'normal') setParams({ kind: v, paramA: 50, paramB: 10, cutoffX: 60 });
              else if (v === 'poisson') setParams({ kind: v, paramA: 4, paramB: 1, cutoffX: 3 });
              else setParams({ kind: v, paramA: 10, paramB: 0.5, cutoffX: 5 });
            }}
          />
          <ParameterSlider
            label={
              params.kind === 'normal'
                ? 'Mean μ'
                : params.kind === 'poisson'
                  ? 'Rate λ'
                  : 'Trials n'
            }
            symbol={params.kind === 'normal' ? 'μ' : params.kind === 'poisson' ? 'λ' : 'n'}
            value={params.paramA}
            min={params.kind === 'normal' ? 10 : 1}
            max={params.kind === 'normal' ? 90 : 16}
            step={1}
            onChange={(v) => setParam('paramA', v)}
          />
          {params.kind !== 'poisson' && (
            <ParameterSlider
              label={params.kind === 'normal' ? 'Std Dev σ' : 'Success Prob p'}
              symbol={params.kind === 'normal' ? 'σ' : 'p'}
              value={params.kind === 'binomial' ? Math.min(0.95, params.paramB) : params.paramB}
              min={params.kind === 'normal' ? 2 : 0.05}
              max={params.kind === 'normal' ? 20 : 0.95}
              step={params.kind === 'normal' ? 1 : 0.05}
              precision={params.kind === 'normal' ? 0 : 2}
              onChange={(v) => setParam('paramB', v)}
            />
          )}
          <ParameterSlider
            label="Threshold Cutoff x"
            symbol="x"
            value={params.cutoffX}
            min={0}
            max={params.kind === 'normal' ? 110 : 18}
            step={1}
            onChange={(v) => setParam('cutoffX', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 215"
          ariaLabel="Cumulative split bar P(X <= x) vs P(X > x) and distribution stats"
        >
          <text
            x="55"
            y="46"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Cumulative Split: P(X ≤ {dist.cutoffX.toFixed(0)}) ={' '}
            {(dist.pLessEqual * 100).toFixed(2)}% vs. Upper Tail {(dist.pGreater * 100).toFixed(2)}%
          </text>
          <rect
            x="55"
            y="64"
            width={Math.max(4, dist.pLessEqual * 490)}
            height="32"
            rx="5"
            fill="var(--phys-signal)"
            fillOpacity="0.82"
          />
          <rect
            x={55 + dist.pLessEqual * 490}
            y="64"
            width={Math.max(4, dist.pGreater * 490)}
            height="32"
            rx="5"
            fill="var(--phys-shock)"
            fillOpacity="0.45"
          />

          <rect
            x="55"
            y="122"
            width="490"
            height="68"
            rx="8"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="74"
            y="150"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Mean E[X] = {dist.mean.toFixed(2)} • Variance = {dist.variance.toFixed(2)} • Std Dev σ ={' '}
            {dist.stdDev.toFixed(2)}
          </text>
          <text x="74" y="174" fill="var(--phys-theory)" fontSize="11" fontFamily="monospace">
            Standardized Z = (x − μ)/σ = {dist.zScore.toFixed(2)}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title={`${params.kind.toUpperCase()} Probability Density / Mass Curve`}
          xLabel="Random Variable Value x"
          yLabel="f(x) or P(X=k)"
          series={[
            {
              id: 'pdf',
              label: 'PDF / PMF',
              points: dist.bars.map((b) => ({ x: b.x, y: b.pdf })),
              color: 'var(--phys-signal)',
            },
          ]}
          referenceLines={[
            {
              axis: 'x',
              value: dist.cutoffX,
              label: `x=${dist.cutoffX.toFixed(0)}`,
              color: 'var(--phys-shock)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'P(X ≤ x)',
          symbol: 'F(x)',
          value: `${(dist.pLessEqual * 100).toFixed(1)}%`,
          tone: 'signal',
        },
        {
          label: 'Upper Tail',
          symbol: 'P(>x)',
          value: `${(dist.pGreater * 100).toFixed(1)}%`,
          tone: 'shock',
        },
        { label: 'Z-Score', symbol: 'Z', value: dist.zScore.toFixed(2), tone: 'theory' },
        { label: 'Variance', symbol: 'Var(X)', value: dist.variance.toFixed(2), tone: 'expansion' },
      ]}
      intuition={
        <>
          <p>
            Every Gaussian distribution maps onto ONE universal bell via{' '}
            <strong>Z = (x − μ)/σ</strong>: roughly 68.3% lies inside ±1σ, 95.4% inside ±2σ, and
            99.7% inside ±3σ!
          </p>
          <p>
            For discrete counts: use <strong>Binomial(n, p)</strong> for fixed independent trials,
            and <strong>Poisson(λ)</strong> for rare arrivals where remarkably{' '}
            <strong>Mean = Variance = λ</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Z-Standardization, Binomial & Poisson Identities',
          symbolicLatex:
            'Z = \\frac{X - \\mu}{\\sigma}, \\qquad P_{\\text{Poisson}}(k) = \\frac{e^{-\\lambda}\\lambda^k}{k!}, \\qquad \\text{Var}_{\\text{Bin}} = np(1-p)',
          liveLatex: `\\mu = ${dist.mean.toFixed(2)}, \\quad \\text{Var} = ${dist.variance.toFixed(2)}, \\quad P(X \\le ${dist.cutoffX.toFixed(0)}) = ${dist.pLessEqual.toFixed(4)}`,
        },
      ]}
      derivations={[
        {
          title: 'Poisson as Rare-Event Limit of Binomial',
          explanation:
            'Sending n → ∞ and p → 0 while holding λ = np constant converges Binomial PMF directly to Poisson.',
          latex:
            '\\lim_{n\\to\\infty, np=\\lambda} \\binom{n}{k}p^k(1-p)^{n-k} = \\frac{e^{-\\lambda}\\lambda^k}{k!}',
        },
      ]}
      assumptions={[
        {
          title: 'Independent Identically Distributed (i.i.d.) Trials / Stationary Rate',
          detail: 'Uses stationary Poisson λ and independent Bernoulli trials.',
          breaksWhen:
            'Sampling small lots without replacement uses Hypergeometric instead of Binomial.',
        },
      ]}
      applications={[
        {
          title: 'Six-Sigma Manufacturing Tolerances & Defect Poisson Quality Control',
          domain: 'Quality Engineering',
          description:
            'Keeping machining spread 6σ inside blueprint tolerance ensures < 3.4 defects per million parts.',
        },
      ]}
      questions={[
        {
          id: 'pr-q1',
          prompt:
            'GATE NAT: A Poisson random variable X has mean μ = 4. Compute P(X = 0) to 4 decimal places (e⁻⁴ ≈ 0.0183).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 0.0183, toleranceAbs: 0.001 },
          explanation: 'P(X = 0) = e^(−4) × 4⁰ / 0! = e^(−4) = 0.0183.',
          scenarioLabel: 'Load Poisson λ = 4',
          scenarioParams: { kind: 'poisson', paramA: 4, paramB: 1, cutoffX: 3 },
        },
      ]}
      references={[
        {
          citation: 'Erwin Kreyszig; Sheldon M. Ross, Probability and Statistics for Engineers',
          detail: 'Chapters 24–25: Discrete & Continuous Probability Distributions.',
        },
      ]}
      validationSummary="Verified Normal symmetric CDF, Poisson Mean=Variance identity, and Binomial moments in Vitest."
    />
  );
}
