import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveTorsionAndVessel } from '@/physics/structures/torsionAndFailure';

interface TvParams extends Record<string, number | boolean | string> {
  torqueNm: number;
  bendingMomentNm: number;
  outerDiamMm: number;
  innerDiamMm: number;
  pressureInternalMpa: number;
}

const SCHEMA: ParamSchema<TvParams> = {
  torqueNm: { type: 'number', default: 1400, min: 200, max: 3500, step: 100 },
  bendingMomentNm: { type: 'number', default: 900, min: 0, max: 2500, step: 100 },
  outerDiamMm: { type: 'number', default: 100, min: 50, max: 160, step: 5 },
  innerDiamMm: { type: 'number', default: 65, min: 0, max: 130, step: 5 },
  pressureInternalMpa: { type: 'number', default: 20, min: 2, max: 50, step: 2 },
};

const PRESETS: ScenarioPreset<TvParams>[] = [
  {
    id: 'thick-pressure-cylinder',
    label: 'Thick Cylinder Lamé (d_o=100, d_i=65, P=20 MPa)',
    params: {
      torqueNm: 1400,
      bendingMomentNm: 900,
      outerDiamMm: 100,
      innerDiamMm: 65,
      pressureInternalMpa: 20,
    },
  },
  {
    id: 'thin-wall-boiler',
    label: 'Thin-Walled Pipe (D/t > 20, Uniform Hoop)',
    params: {
      torqueNm: 800,
      bendingMomentNm: 400,
      outerDiamMm: 140,
      innerDiamMm: 130,
      pressureInternalMpa: 6,
    },
  },
  {
    id: 'solid-drive-shaft',
    label: 'Solid Drive Shaft (Pure Torsion + Bending)',
    params: {
      torqueNm: 2200,
      bendingMomentNm: 1500,
      outerDiamMm: 60,
      innerDiamMm: 0,
      pressureInternalMpa: 2,
    },
  },
];

export function TorsionVesselsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const tv = useMemo(
    () =>
      solveTorsionAndVessel(
        params.torqueNm,
        params.bendingMomentNm,
        params.outerDiamMm,
        Math.min(params.outerDiamMm - 6, params.innerDiamMm),
        params.pressureInternalMpa,
      ),
    [
      params.bendingMomentNm,
      params.innerDiamMm,
      params.outerDiamMm,
      params.pressureInternalMpa,
      params.torqueNm,
    ],
  );

  const safeInnerMm = Math.min(params.outerDiamMm - 6, params.innerDiamMm);
  const hoopRatio = tv.hoopInnerLameMpa / Math.max(1e-4, tv.thinApproxHoopMpa);

  const regime =
    safeInnerMm === 0
      ? {
          label: `Solid Torsion Shaft: τ_max = ${tv.tauMaxTorsionMpa.toFixed(1)} MPa, T_e = ${tv.equivTorqueNm.toFixed(0)} N·m`,
          tone: 'signal' as const,
        }
      : tv.isThickWall
        ? {
            label: `THICK-WALL LAMÉ CYLINDER (D/t < 20): Inner Hoop ${tv.hoopInnerLameMpa.toFixed(1)} MPa (${((hoopRatio - 1) * 100).toFixed(0)}% above Thin Formula)`,
            tone: 'shock' as const,
          }
        : {
            label: `Thin-Wall Cylinder Regime (D/t ≥ 20): σ_θ ≈ Pr/t = ${tv.thinApproxHoopMpa.toFixed(1)} MPa`,
            tone: 'expansion' as const,
          };

  return (
    <ExplainerShell
      subjectId="structural-mechanics"
      subjectTitle="Structural Mechanics & Strength of Materials"
      title="Shaft Torsion, Equivalent Torque & Lamé Pressure Vessels"
      tagline="Contrast linear torsional shear and √(M²+T²) equivalent torque with Lamé's exact hoop-and-radial stress curve across thick cylinder walls."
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
            label="Applied Torque"
            symbol="T"
            value={params.torqueNm}
            min={200}
            max={3500}
            step={100}
            unit="N·m"
            onChange={(v) => setParam('torqueNm', v)}
          />
          <ParameterSlider
            label="Bending Moment"
            symbol="M"
            value={params.bendingMomentNm}
            min={0}
            max={2500}
            step={100}
            unit="N·m"
            onChange={(v) => setParam('bendingMomentNm', v)}
          />
          <ParameterSlider
            label="Outer Diameter"
            symbol="d_o"
            value={params.outerDiamMm}
            min={50}
            max={160}
            step={5}
            unit="mm"
            onChange={(v) => setParam('outerDiamMm', v)}
          />
          <ParameterSlider
            label="Inner Bore Diameter"
            symbol="d_i"
            value={safeInnerMm}
            min={0}
            max={130}
            step={5}
            unit="mm"
            onChange={(v) => setParam('innerDiamMm', v)}
          />
          <ParameterSlider
            label="Internal Pressure"
            symbol="P_i"
            value={params.pressureInternalMpa}
            min={2}
            max={50}
            step={2}
            unit="MPa"
            onChange={(v) => setParam('pressureInternalMpa', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Hollow shaft / thick-wall cylinder cross-section and combined stress telemetry"
        >
          <circle
            cx="165"
            cy="118"
            r="76"
            fill="var(--phys-signal)"
            fillOpacity="0.22"
            stroke="var(--phys-signal)"
            strokeWidth="2.5"
          />
          {safeInnerMm > 0 && (
            <circle
              cx="165"
              cy="118"
              r={(safeInnerMm / params.outerDiamMm) * 76}
              fill="var(--bg-canvas)"
              stroke="var(--phys-shock)"
              strokeWidth="2.2"
            />
          )}
          <text
            x="165"
            y="122"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            {safeInnerMm > 0 ? `P_i=${params.pressureInternalMpa}MPa` : 'SOLID'}
          </text>

          <rect
            x="285"
            y="34"
            width="290"
            height="168"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="304"
            y="60"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Shaft + Vessel Summary
          </text>
          <text x="304" y="86" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            Max Torsion τ : {tv.tauMaxTorsionMpa.toFixed(1)} MPa ({tv.twistAngleDeg.toFixed(2)}°)
          </text>
          <text x="304" y="110" fill="var(--phys-theory)" fontSize="11" fontFamily="monospace">
            Equiv. T_e=√(M²+T²): {tv.equivTorqueNm.toFixed(0)} N·m
          </text>
          <text
            x="304"
            y="138"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Inner Hoop σ_θ,in: {tv.hoopInnerLameMpa.toFixed(1)} MPa
          </text>
          <text x="304" y="162" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            Outer Hoop σ_θ,out: {tv.hoopOuterLameMpa.toFixed(1)} MPa
          </text>
          <text x="304" y="186" fill="var(--text-muted)" fontSize="10" fontFamily="monospace">
            Thin Approx Pr/t = {tv.thinApproxHoopMpa.toFixed(1)} MPa
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Lamé Radial Stress Profile Through Cylinder Wall (Max Tensile Hoop at Inner Bore!)"
          xLabel="Radius r [mm]"
          yLabel="Wall Stress [MPa]"
          series={[
            {
              id: 'hoop',
              label: 'Hoop Tension σ_θ(r)',
              points: tv.wallProfile.map((p) => ({ x: p.rMm, y: p.sigmaHoopMpa })),
              color: 'var(--phys-shock)',
            },
            {
              id: 'radial',
              label: 'Radial Compression σ_r(r)',
              points: tv.wallProfile.map((p) => ({ x: p.rMm, y: p.sigmaRadialMpa })),
              color: 'var(--phys-signal)',
              dashed: true,
            },
          ]}
          referenceLines={[{ axis: 'y', value: 0, label: 'Zero', color: 'var(--border-strong)' }]}
        />
      }
      telemetry={[
        {
          label: 'Shear τ_max',
          symbol: 'τ',
          value: tv.tauMaxTorsionMpa.toFixed(1),
          unit: 'MPa',
          tone: 'signal',
        },
        {
          label: 'Equiv. Torque',
          symbol: 'T_e',
          value: tv.equivTorqueNm.toFixed(0),
          unit: 'N·m',
          tone: 'theory',
        },
        {
          label: 'Lamé Hoop Max',
          symbol: 'σ_θ,i',
          value: tv.hoopInnerLameMpa.toFixed(1),
          unit: 'MPa',
          tone: 'shock',
        },
        {
          label: 'Twist Angle',
          symbol: 'θ',
          value: tv.twistAngleDeg.toFixed(2),
          unit: 'deg',
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Under combined bending M and torque T on a solid shaft, Guest–Tresca maximum shear is
            governed by <strong>equivalent torque T_e = √(M² + T²)</strong>—avoiding separate Mohr
            steps cleanly!
          </p>
          <p>
            In pressure vessels, thin-wall theory assumes constant hoop stress Pr/t. When{' '}
            <strong>D/t &lt; 20 (thick cylinders)</strong>, Lamé’s equations reveal that hoop
            tension spikes sharply at the <strong>inner bore</strong>—while inner radial stress
            equals −P_i compressing the bore!
          </p>
        </>
      }
      equations={[
        {
          title: 'Torsion Formula, Equivalent Torque & Lamé Thick Cylinder',
          symbolicLatex:
            '\\tau_{\\max} = \\frac{T r}{J}, \\qquad T_e = \\sqrt{M^2 + T^2}, \\qquad \\sigma_{\\theta,\\text{in}} = P_i \\frac{r_o^2 + r_i^2}{r_o^2 - r_i^2}',
          liveLatex: `\\sigma_{\\theta,\\text{in}} = ${tv.hoopInnerLameMpa.toFixed(1)}\\text{ MPa}, \\quad T_e = ${tv.equivTorqueNm.toFixed(0)}\\text{ N}\\cdot\\text{m}`,
        },
      ]}
      derivations={[
        {
          title: 'Lamé Constant Axial Stress Invariant',
          explanation:
            'Because σ_θ(r) + σ_r(r) = 2 P_i r_i² / (r_o² − r_i²) is independent of r, an originally plane cross-section stays cleanly plane under internal pressure.',
          latex: '\\sigma_\\theta(r) + \\sigma_r(r) = \\text{constant}',
        },
      ]}
      assumptions={[
        {
          title: 'Linear Elastic Isotropic Material & Circular Cross-Section',
          detail:
            'Uses St. Venant torsion for circular sections and zero external pressure P_o = 0.',
          breaksWhen:
            'Non-circular bars warp under torsion (use Prandtl membrane / Bredt thin-wall flow instead).',
        },
      ]}
      applications={[
        {
          title: 'Hydraulic Actuators, Gun Barrels & Autofrettage',
          domain: 'Pressure Vessel & Shaft Design',
          description:
            'Shrink-fitting composite jackets puts inner bores in residual compression to offset Lamé hoop peaks.',
        },
      ]}
      questions={[
        {
          id: 'tv-q1',
          prompt:
            'GATE NAT: A circular shaft transmits bending moment M = 300 N·m and torque T = 400 N·m simultaneously. Compute equivalent torque T_e = √(M² + T²) in N·m.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 500, toleranceAbs: 1.0, unit: 'N·m' },
          explanation: 'T_e = √(300² + 400²) = 500 N·m (clean 3–4–5 triangle!).',
          scenarioLabel: 'Load Thick Cylinder + Shaft',
          scenarioParams: {
            torqueNm: 1400,
            bendingMomentNm: 900,
            outerDiamMm: 100,
            innerDiamMm: 65,
            pressureInternalMpa: 20,
          },
        },
      ]}
      references={[
        {
          citation: 'F. P. Beer, E. R. Johnston; S. Timoshenko, Strength of Materials',
          detail: 'Chapters 3 & 8: Torsion, Combined Shaft Loading, and Thick Cylinders.',
        },
      ]}
      validationSummary="Verified radial Lamé stress sum invariance and torsion equivalent torque in Vitest."
    />
  );
}
