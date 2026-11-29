import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveRadiationShields, type EnclosureType } from '@/physics/heatTransfer/radiation';

interface RadParams extends Record<string, number | boolean | string> {
  enclosure: EnclosureType;
  t1K: number;
  t2K: number;
  epsPlate: number;
  epsShield: number;
  nShields: number;
}

const SCHEMA: ParamSchema<RadParams> = {
  enclosure: {
    type: 'string',
    default: 'parallelPlates',
    options: ['parallelPlates', 'concentricCylinders', 'concentricSpheres'],
  },
  t1K: { type: 'number', default: 1000, min: 450, max: 1600, step: 50 },
  t2K: { type: 'number', default: 400, min: 250, max: 700, step: 50 },
  epsPlate: { type: 'number', default: 0.8, min: 0.1, max: 1.0, step: 0.05 },
  epsShield: { type: 'number', default: 0.8, min: 0.05, max: 1.0, step: 0.05 },
  nShields: { type: 'number', default: 2, min: 0, max: 6, step: 1 },
};

const PRESETS: ScenarioPreset<RadParams>[] = [
  {
    id: 'equal-eps-3',
    label: 'Equal Emissivity (N = 3 → q/4 Rule)',
    params: {
      enclosure: 'parallelPlates',
      t1K: 1000,
      t2K: 400,
      epsPlate: 0.8,
      epsShield: 0.8,
      nShields: 3,
    },
  },
  {
    id: 'shiny-foil-mli',
    label: 'Low-ε Reflective Foil Shield (ε_s = 0.05)',
    params: {
      enclosure: 'parallelPlates',
      t1K: 900,
      t2K: 300,
      epsPlate: 0.85,
      epsShield: 0.05,
      nShields: 1,
    },
  },
  {
    id: 'cryo-sphere',
    label: 'Concentric Cryo Sphere Dewar',
    params: {
      enclosure: 'concentricSpheres',
      t1K: 500,
      t2K: 250,
      epsPlate: 0.5,
      epsShield: 0.1,
      nShields: 2,
    },
  },
];

export function RadiationShieldsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const rad = useMemo(
    () =>
      solveRadiationShields(
        params.enclosure,
        params.t1K,
        params.t2K,
        params.epsPlate,
        params.epsPlate,
        params.epsShield,
        params.nShields,
        0.5,
      ),
    [params.enclosure, params.epsPlate, params.epsShield, params.nShields, params.t1K, params.t2K],
  );

  const reductionPct = (1 - rad.shieldFactor) * 100;
  const regime =
    params.nShields === 0
      ? {
          label: `Unshielded Gray Enclosure (q″ = ${(rad.qUnshieldedWm2 / 1000).toFixed(2)} kW/m²)`,
          tone: 'shock' as const,
        }
      : {
          label: `${params.nShields} Shield${params.nShields > 1 ? 's' : ''}: Radiation Cut by ${reductionPct.toFixed(1)}% (Factor ${rad.shieldFactor.toFixed(3)})`,
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="heat-transfer"
      subjectTitle="Heat Transfer"
      title="Thermal Radiation Enclosures & N-Shield Attenuation"
      tagline="See why inserting N identical shields drops radiative flux by 1/(N+1)—and why a single low-emissivity reflective foil outperforms multiple black shields."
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
            label="Enclosure Geometry"
            value={params.enclosure}
            options={[
              { value: 'parallelPlates', label: 'Parallel Plates' },
              { value: 'concentricCylinders', label: 'Cylinders' },
              { value: 'concentricSpheres', label: 'Spheres' },
            ]}
            onChange={(v) => setParam('enclosure', v)}
          />
          <ParameterSlider
            label="Radiation Shields"
            symbol="N"
            value={params.nShields}
            min={0}
            max={6}
            step={1}
            onChange={(v) => setParam('nShields', v)}
          />
          <ParameterSlider
            label="Shield Emissivity"
            symbol="ε_s"
            value={params.epsShield}
            min={0.05}
            max={1.0}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('epsShield', v)}
          />
          <ParameterSlider
            label="Hot Surface Temp"
            symbol="T₁"
            value={params.t1K}
            min={450}
            max={1600}
            step={50}
            unit="K"
            onChange={(v) => setParam('t1K', v)}
          />
          <ParameterSlider
            label="Cold Surface Temp"
            symbol="T₂"
            value={params.t2K}
            min={250}
            max={700}
            step={50}
            unit="K"
            onChange={(v) => setParam('t2K', v)}
          />
          <ParameterSlider
            label="Wall Emissivity"
            symbol="ε₁ = ε₂"
            value={params.epsPlate}
            min={0.1}
            max={1.0}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('epsPlate', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Hot plate, N floating radiation shields, and cold plate network"
        >
          {/* Hot Plate */}
          <rect x="70" y="38" width="24" height="156" rx="4" fill="var(--phys-shock)" />
          <text
            x="82"
            y="28"
            textAnchor="middle"
            fill="var(--phys-shock)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            T₁={rad.t1K}K
          </text>

          {/* Cold Plate */}
          <rect x="506" y="38" width="24" height="156" rx="4" fill="var(--phys-signal)" />
          <text
            x="518"
            y="28"
            textAnchor="middle"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            T₂={rad.t2K}K
          </text>

          {/* N Shields spaced evenly */}
          {rad.shieldTempsK.map((tS, idx) => {
            const sx = 94 + ((idx + 1) / (rad.nShields + 1)) * (506 - 94);
            return (
              <g key={idx}>
                <rect
                  x={sx - 4}
                  y="46"
                  width="8"
                  height="140"
                  rx="2"
                  fill="var(--phys-critical)"
                  fillOpacity="0.8"
                />
                <text
                  x={sx}
                  y="208"
                  textAnchor="middle"
                  fill="var(--phys-critical)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {tS.toFixed(0)}K
                </text>
              </g>
            );
          })}

          {/* Radiative flux wave arrow across */}
          <line
            x1="102"
            y1="116"
            x2="496"
            y2="116"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
            strokeDasharray="6 4"
            markerEnd="url(#arrow-expansion)"
          />
          <text
            x="300"
            y="102"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            q″_net = {(rad.qShieldedWm2 / 1000).toFixed(2)} kW/m² (
            {(rad.shieldFactor * 100).toFixed(1)}% of bare)
          </text>
          <text
            x="300"
            y="226"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10"
            fontFamily="monospace"
          >
            Wien Peak λ_max(T₁) = {rad.wienPeak1Um.toFixed(2)} μm • ΣR_shielded ={' '}
            {rad.rTotalWithShields.toFixed(2)}
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Radiative Heat Flux Attenuation vs. Number of Shields N"
          xLabel="Number of Radiation Shields N [-]"
          yLabel="Net Heat Flux q″ [kW/m²]"
          series={[
            {
              id: 'qshield',
              label: `Shielded Flux (ε_s = ${params.epsShield.toFixed(2)})`,
              points: rad.shieldCurve.map((p) => ({ x: p.shieldsN, y: p.qFluxWm2 / 1000 })),
              color: 'var(--phys-expansion)',
            },
          ]}
          markers={[
            {
              x: params.nShields,
              y: rad.qShieldedWm2 / 1000,
              label: `N=${params.nShields}`,
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[0, 6]}
        />
      }
      telemetry={[
        {
          label: 'Shielded Flux',
          symbol: 'q″',
          value: (rad.qShieldedWm2 / 1000).toFixed(2),
          unit: 'kW/m²',
          tone: 'expansion',
        },
        {
          label: 'Unshielded Flux',
          symbol: 'q″₀',
          value: (rad.qUnshieldedWm2 / 1000).toFixed(2),
          unit: 'kW/m²',
          tone: 'shock',
        },
        { label: 'Flux Ratio', symbol: 'q/q₀', value: rad.shieldFactor.toFixed(3), tone: 'theory' },
        {
          label: 'Wien Peak λ₁',
          symbol: 'λ_max',
          value: rad.wienPeak1Um.toFixed(2),
          unit: 'μm',
          tone: 'signal',
        },
      ]}
      intuition={
        <>
          <p>
            Adding one floating shield between two plates adds{' '}
            <strong>three thermal resistances</strong> in series: two surface resistances
            (1−ε_s)/ε_s plus one extra space gap 1/F! When plate and shield share equal emissivity,
            total resistance multiplies by (N + 1), yielding the famous GATE shortcut{' '}
            <strong>q_shielded / q₀ = 1 / (N + 1)</strong>.
          </p>
          <p>
            Even better: make that single shield polished aluminum foil (<strong>ε_s = 0.05</strong>
            ) so (1−ε_s)/ε_s = 19 on *both* sides—adding 38 units of surface resistance from just
            ONE thin foil sheet (the secret behind spacecraft Multi-Layer Insulation & thermos
            flasks)!
          </p>
        </>
      }
      equations={[
        {
          title: 'Two-Surface Gray Radiation Network & Shield Reduction',
          symbolicLatex:
            'q_{12} = \\frac{\\sigma(T_1^4 - T_2^4)}{\\frac{1-\\varepsilon_1}{\\varepsilon_1} + \\frac{1}{F_{12}} + \\frac{A_1}{A_2}\\frac{1-\\varepsilon_2}{\\varepsilon_2}}, \\qquad \\frac{q_N}{q_0}\\bigg|_{\\text{equal }\\varepsilon} = \\frac{1}{N+1}',
          liveLatex: `q'' = ${(rad.qShieldedWm2 / 1000).toFixed(2)}\\text{ kW/m}^2, \\quad \\text{Ratio} = ${rad.shieldFactor.toFixed(3)}`,
        },
      ]}
      derivations={[
        {
          title: 'Surface Resistance vs. Space Resistance Circuit Analogy',
          explanation:
            'Radiosity J replaces nodal temperature potential E_b = σT⁴: each non-black surface contributes (1−ε)/(εA), while geometry between surfaces contributes 1/(A₁ F₁₂).',
          latex:
            'R_{\\text{surf}} = \\frac{1 - \\varepsilon}{\\varepsilon A}, \\qquad R_{\\text{space}} = \\frac{1}{A_1 F_{12}}',
        },
      ]}
      assumptions={[
        {
          title: 'Diffuse Gray Enclosures, Vacuum/Non-Participating Gas',
          detail:
            'Assumes isothermal plates, ε independent of wavelength, and zero gas conduction/convection.',
          breaksWhen:
            'In atmospheric air, natural convection in gaps limits shield effectiveness once spacing drops below ~1 cm.',
        },
      ]}
      applications={[
        {
          title: 'Spacecraft MLI Blankets & Cryogenic Dewars',
          domain: 'Thermal Control & Cryogenics',
          description:
            'Aluminized Mylar shields with ε ≈ 0.03 reduce radiative heat leak into liquid nitrogen/helium tanks by over 95%.',
        },
      ]}
      questions={[
        {
          id: 'rad-q1',
          prompt:
            'GATE NAT: Two large parallel plates with ε₁ = ε₂ = 0.8 exchange radiation q₀. If 3 identical shields with ε_s = 0.8 are inserted between them, compute q_shielded / q₀.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 0.25, toleranceAbs: 0.005 },
          explanation:
            'Because ε₁ = ε₂ = ε_s, the exact reduction factor is 1 / (N + 1) = 1 / (3 + 1) = 0.25.',
          scenarioLabel: 'Load Equal Emissivity N = 3',
          scenarioParams: {
            enclosure: 'parallelPlates',
            t1K: 1000,
            t2K: 400,
            epsPlate: 0.8,
            epsShield: 0.8,
            nShields: 3,
          },
        },
      ]}
      references={[
        {
          citation: 'F. P. Incropera & D. P. DeWitt; J. P. Holman, Heat Transfer',
          detail: 'Chapter 13: Radiation Exchange Between Surfaces & Radiation Shields.',
        },
      ]}
      validationSummary="Verified gray network series resistance, 1/(N+1) shield scaling, and Wien displacement law in Vitest."
    />
  );
}
