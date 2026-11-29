import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveYieldCriteria } from '@/physics/structures/torsionAndFailure';

interface YieldParams extends Record<string, number | boolean | string> {
  sigma1Mpa: number;
  sigma2Mpa: number;
  yieldStrengthMpa: number;
}

const SCHEMA: ParamSchema<YieldParams> = {
  sigma1Mpa: { type: 'number', default: 120, min: -280, max: 280, step: 10 },
  sigma2Mpa: { type: 'number', default: -100, min: -280, max: 280, step: 10 },
  yieldStrengthMpa: { type: 'number', default: 250, min: 150, max: 450, step: 25 },
};

const PRESETS: ScenarioPreset<YieldParams>[] = [
  {
    id: 'pure-shear-gap',
    label: 'Pure Shear σ₂ = −σ₁ (Max Tresca vs. vM Gap!)',
    params: { sigma1Mpa: 130, sigma2Mpa: -130, yieldStrengthMpa: 250 },
  },
  {
    id: 'thin-cylinder-2to1',
    label: 'Pressure Vessel (σ₁ = 2σ₂ → vM Wins +15.5%)',
    params: { sigma1Mpa: 180, sigma2Mpa: 90, yieldStrengthMpa: 250 },
  },
  {
    id: 'equibiaxial',
    label: 'Equal Biaxial Tension (σ₁ = σ₂ → Agree 100%)',
    params: { sigma1Mpa: 180, sigma2Mpa: 180, yieldStrengthMpa: 250 },
  },
];

export function YieldFailureTheoriesExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const yc = useMemo(
    () => solveYieldCriteria(params.sigma1Mpa, params.sigma2Mpa, params.yieldStrengthMpa),
    [params.sigma1Mpa, params.sigma2Mpa, params.yieldStrengthMpa],
  );

  const safeBoth = yc.fosTresca >= 1.0 && yc.fosVonMises >= 1.0;
  const splitDecision = yc.fosTresca < 1.0 && yc.fosVonMises >= 1.0;

  const regime = splitDecision
    ? {
        label: `CRITICAL DISAGREEMENT: Tresca Predicts YIELD (N=${yc.fosTresca.toFixed(2)}) while von Mises Says SAFE (N=${yc.fosVonMises.toFixed(2)})!`,
        tone: 'critical' as const,
      }
    : safeBoth
      ? {
          label: `Safe Ductile Design (N_vM = ${yc.fosVonMises.toFixed(2)}, N_Tresca = ${yc.fosTresca.toFixed(2)})`,
          tone: 'expansion' as const,
        }
      : {
          label: `YIELD EXCEEDED under Both Theories (σ_vM = ${yc.vonMisesEqMpa.toFixed(0)} > S_y = ${params.yieldStrengthMpa})`,
          tone: 'shock' as const,
        };

  return (
    <ExplainerShell
      subjectId="structural-mechanics"
      subjectTitle="Structural Mechanics & Strength of Materials"
      title="Yield Failure Theories: Tresca Hexagon vs. von Mises Ellipse"
      tagline="Watch why Tresca's conservative hexagon sits strictly inside von Mises' distortion-energy ellipse—disagreeing most (15.5%) in pure shear and thin pressure vessels."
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
            label="Principal Stress σ₁"
            symbol="σ₁"
            value={params.sigma1Mpa}
            min={-280}
            max={280}
            step={10}
            unit="MPa"
            onChange={(v) => setParam('sigma1Mpa', v)}
          />
          <ParameterSlider
            label="Principal Stress σ₂"
            symbol="σ₂"
            value={params.sigma2Mpa}
            min={-280}
            max={280}
            step={10}
            unit="MPa"
            onChange={(v) => setParam('sigma2Mpa', v)}
          />
          <ParameterSlider
            label="Tensile Yield Strength"
            symbol="S_y"
            value={params.yieldStrengthMpa}
            min={150}
            max={450}
            step={25}
            unit="MPa"
            onChange={(v) => setParam('yieldStrengthMpa', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Factor of safety bar comparison for Tresca, von Mises, and Rankine"
        >
          {[
            {
              name: 'Tresca (Max Shear)',
              fos: yc.fosTresca,
              eq: yc.trescaEqMpa,
              y: 52,
              color: 'var(--phys-shock)',
            },
            {
              name: 'von Mises (Distortion)',
              fos: yc.fosVonMises,
              eq: yc.vonMisesEqMpa,
              y: 112,
              color: 'var(--phys-expansion)',
            },
            {
              name: 'Rankine (Max Normal)',
              fos: yc.fosRankine,
              eq: yc.rankineEqMpa,
              y: 172,
              color: 'var(--phys-signal)',
            },
          ].map((row) => {
            const w = Math.max(12, Math.min(240, row.fos * 78));
            return (
              <g key={row.name}>
                <text
                  x="24"
                  y={row.y + 5}
                  fill={row.color}
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {row.name}
                </text>
                <rect
                  x="200"
                  y={row.y - 12}
                  width={w}
                  height="24"
                  rx="5"
                  fill={row.color}
                  fillOpacity="0.82"
                />
                <text
                  x={208 + w}
                  y={row.y + 5}
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  N = {row.fos.toFixed(2)} (σ_eq = {row.eq.toFixed(0)} MPa)
                </text>
              </g>
            );
          })}
          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            Tresca vs. von Mises Equivalent Stress Gap: +{yc.trescaMoreConservativePct.toFixed(1)}%
            Conservative
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Principal Stress Yield Loci (σ₁ vs. σ₂): Tresca Inscribed Inside von Mises"
          xLabel="Principal Stress σ₁ [MPa]"
          yLabel="Principal Stress σ₂ [MPa]"
          series={[
            {
              id: 'vm',
              label: 'von Mises Ellipse',
              points: yc.vonMisesPolygon,
              color: 'var(--phys-expansion)',
            },
            {
              id: 'tresca',
              label: 'Tresca Hexagon',
              points: yc.trescaHexagon,
              color: 'var(--phys-shock)',
              dashed: true,
            },
          ]}
          markers={[
            {
              x: params.sigma1Mpa,
              y: params.sigma2Mpa,
              label: `(${params.sigma1Mpa}, ${params.sigma2Mpa})`,
              color: 'var(--phys-signal)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'von Mises FoS',
          symbol: 'N_vM',
          value: yc.fosVonMises.toFixed(2),
          tone: yc.fosVonMises >= 1 ? 'expansion' : 'shock',
        },
        {
          label: 'Tresca FoS',
          symbol: 'N_Tr',
          value: yc.fosTresca.toFixed(2),
          tone: yc.fosTresca >= 1 ? 'theory' : 'shock',
        },
        {
          label: 'von Mises Eq.',
          symbol: 'σ_vM',
          value: yc.vonMisesEqMpa.toFixed(1),
          unit: 'MPa',
          tone: 'signal',
        },
        {
          label: 'Rankine Eq.',
          symbol: 'σ_max',
          value: yc.rankineEqMpa.toFixed(1),
          unit: 'MPa',
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Look directly at the <strong>(σ₁, σ₂) plot</strong>: Tresca’s hexagon sits everywhere on
            or <em>inside</em> von Mises’ ellipse! That proves instantly why Tresca is ALWAYS equal
            to or more conservative than von Mises—never looser.
          </p>
          <p>
            Both touch at uniaxial tension (σ₁ = S_y) and equal biaxial tension (σ₁ = σ₂ = S_y), yet
            diverge widest by <strong>15.5% (2 vs √3)</strong> in pure shear (Quadrants II &amp; IV,
            σ₂ = −σ₁)—notice Rankine ignores opposite-sign shear and is unsafe for ductile metals!
          </p>
        </>
      }
      equations={[
        {
          title: 'von Mises Distortion Energy vs. Tresca Shear Criteria',
          symbolicLatex:
            '\\sigma_{\\text{vM}} = \\sqrt{\\sigma_1^2 - \\sigma_1\\sigma_2 + \\sigma_2^2} \\le S_y, \\qquad \\sigma_{\\text{Tr}} = \\max(|\\sigma_1-\\sigma_2|,|\\sigma_1|,|\\sigma_2|) \\le S_y',
          liveLatex: `\\sigma_{\\text{vM}} = ${yc.vonMisesEqMpa.toFixed(1)}\\text{ MPa}, \\quad \\sigma_{\\text{Tr}} = ${yc.trescaEqMpa.toFixed(1)}\\text{ MPa}`,
        },
      ]}
      derivations={[
        {
          title: 'Pure Shear Yield Strength Ratios',
          explanation:
            'Setting σ₁ = −σ₂ = τ gives √(3τ²) = S_y ⇒ S_sy = 0.577 S_y (von Mises), whereas Tresca requires 2τ = S_y ⇒ S_sy = 0.500 S_y.',
          latex:
            'S_{sy,\\text{vM}} = \\frac{S_y}{\\sqrt{3}} \\approx 0.577 S_y \\;\\;\\text{vs}\\;\\; S_{sy,\\text{Tr}} = 0.500 S_y',
        },
      ]}
      assumptions={[
        {
          title: 'Isotropic Ductile Metals (Equal Tensile & Compressive Yield)',
          detail:
            'Applies to ductile steels/aluminum where slip bands form by shear/distortion energy.',
          breaksWhen:
            'Brittle cast iron or concrete fail by normal cleavage (use Rankine or Mohr Coulomb instead).',
        },
      ]}
      applications={[
        {
          title: 'Shaft Keyways, Pressure Shells & Aerospace Brackets',
          domain: 'Structural Integrity',
          description:
            'von Mises matches precision lab yield tests on steels/titanium best; ASME codes often pick Tresca for conservative extra margin.',
        },
      ]}
      questions={[
        {
          id: 'yf-q1',
          prompt:
            'GATE NAT: A ductile shaft element (S_y = 300 MPa) undergoes pure torsion shear τ = 120 MPa (so σ₁ = +120, σ₂ = −120 MPa). Compute the von Mises Factor of Safety N_vM.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 1.44, tolerancePct: 2.0 },
          explanation:
            'σ_vM = √3 × τ = 1.732 × 120 = 207.85 MPa, giving N_vM = 300 / 207.85 = 1.44 (while Tresca gives 300 / 240 = 1.25).',
          scenarioLabel: 'Load Pure Shear Divergence',
          scenarioParams: { sigma1Mpa: 130, sigma2Mpa: -130, yieldStrengthMpa: 250 },
        },
      ]}
      references={[
        {
          citation: 'V. B. Bhandari; R. G. Budynas (Shigley’s Mechanical Engineering Design)',
          detail: 'Chapter 5: Failures Resulting from Static Loading.',
        },
      ]}
      validationSummary="Verified inscribed Tresca hexagon and exact √3 vs 2 pure-shear equivalence in Vitest."
    />
  );
}
