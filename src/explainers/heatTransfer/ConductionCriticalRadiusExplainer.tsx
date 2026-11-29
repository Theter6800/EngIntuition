import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveCriticalInsulation, type RadialGeometry } from '@/physics/heatTransfer/conduction';

interface CondParams extends Record<string, number | boolean | string> {
  geometry: RadialGeometry;
  rInnerMm: number;
  thicknessMm: number;
  kInsWmK: number;
  hConvWm2K: number;
  plotMode: 'heat' | 'resistance';
}

const SCHEMA: ParamSchema<CondParams> = {
  geometry: { type: 'string', default: 'cylinder', options: ['cylinder', 'sphere'] },
  rInnerMm: { type: 'number', default: 4, min: 2, max: 35, step: 1 },
  thicknessMm: { type: 'number', default: 6, min: 1, max: 40, step: 1 },
  kInsWmK: { type: 'number', default: 0.2, min: 0.04, max: 0.6, step: 0.02 },
  hConvWm2K: { type: 'number', default: 10, min: 4, max: 40, step: 2 },
  plotMode: { type: 'string', default: 'heat', options: ['heat', 'resistance'] },
};

const PRESETS: ScenarioPreset<CondParams>[] = [
  {
    id: 'thin-wire-trap',
    label: 'Electrical Wire (r₂ < r_c Paradox)',
    params: { geometry: 'cylinder', rInnerMm: 4, thicknessMm: 6, kInsWmK: 0.2, hConvWm2K: 10 },
  },
  {
    id: 'peak-cooling-crit',
    label: 'Maximum Wire Cooling (r₂ = r_c = 20 mm)',
    params: { geometry: 'cylinder', rInnerMm: 4, thicknessMm: 16, kInsWmK: 0.2, hConvWm2K: 10 },
  },
  {
    id: 'steam-pipe-safe',
    label: 'Large Steam Pipe (r₁ > r_c True Insulation)',
    params: { geometry: 'cylinder', rInnerMm: 28, thicknessMm: 20, kInsWmK: 0.08, hConvWm2K: 12 },
  },
];

export function ConductionCriticalRadiusExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const ht = useMemo(
    () =>
      solveCriticalInsulation(
        params.geometry,
        params.rInnerMm,
        params.thicknessMm,
        params.kInsWmK,
        params.hConvWm2K,
        90,
        25,
      ),
    [params.geometry, params.hConvWm2K, params.kInsWmK, params.rInnerMm, params.thicknessMm],
  );

  const cx = 190;
  const cy = 122;
  const maxShowR = Math.max(ht.rOuterMm, ht.rCritMm, ht.rInnerMm + 5);
  const pxScale = 78 / maxShowR;
  const rInPx = Math.max(10, ht.rInnerMm * pxScale);
  const rOutPx = Math.max(rInPx + 4, ht.rOuterMm * pxScale);
  const rCritPx = Math.max(6, ht.rCritMm * pxScale);

  const regime =
    ht.rInnerMm >= ht.rCritMm
      ? {
          label: `True Insulation Regime (r₁ = ${ht.rInnerMm.toFixed(0)} ≥ r_c = ${ht.rCritMm.toFixed(1)} mm): More Thickness Always Reduces Loss`,
          tone: 'expansion' as const,
        }
      : ht.rOuterMm <= ht.rCritMm
        ? {
            label: `PARADOX ZONE (r₂ = ${ht.rOuterMm.toFixed(1)} < r_c = ${ht.rCritMm.toFixed(1)} mm): Insulation INCREASES Heat Loss!`,
            tone: 'shock' as const,
          }
        : {
            label: `Past Peak Critical Radius (q̇ peaked at r_c = ${ht.rCritMm.toFixed(1)} mm, now dropping)`,
            tone: 'critical' as const,
          };

  return (
    <ExplainerShell
      subjectId="heat-transfer"
      subjectTitle="Heat Transfer"
      title="Radial Conduction & Critical Radius of Insulation"
      tagline="Adding insulation adds conductive resistance—but shrinks convective resistance by enlarging outer surface area. For thin wires or pipes, insulation boosts heat transfer until r_c = k/h."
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
            label="Geometry"
            value={params.geometry}
            options={[
              { value: 'cylinder', label: 'Cylinder (r_c = k/h)' },
              { value: 'sphere', label: 'Sphere (r_c = 2k/h)' },
            ]}
            onChange={(v) => setParam('geometry', v)}
          />
          <ParameterSlider
            label="Bare Pipe / Wire Radius"
            symbol="r₁"
            value={params.rInnerMm}
            min={2}
            max={35}
            step={1}
            unit="mm"
            onChange={(v) => setParam('rInnerMm', v)}
          />
          <ParameterSlider
            label="Insulation Thickness"
            symbol="t = r₂−r₁"
            value={params.thicknessMm}
            min={1}
            max={40}
            step={1}
            unit="mm"
            onChange={(v) => setParam('thicknessMm', v)}
          />
          <ParameterSlider
            label="Insulation Conductivity"
            symbol="k"
            value={params.kInsWmK}
            min={0.04}
            max={0.6}
            step={0.02}
            unit="W/m·K"
            precision={2}
            onChange={(v) => setParam('kInsWmK', v)}
          />
          <ParameterSlider
            label="Outer Convection Coeff."
            symbol="h"
            value={params.hConvWm2K}
            min={4}
            max={40}
            step={2}
            unit="W/m²·K"
            onChange={(v) => setParam('hConvWm2K', v)}
          />
          <SegmentedControl
            label="Plot Metric"
            value={params.plotMode}
            options={[
              { value: 'heat', label: 'Heat Rate q̇(r₂)' },
              { value: 'resistance', label: 'R_cond vs. R_conv' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 245"
          ariaLabel="Concentric insulation cross-section and thermal resistance circuit"
        >
          {/* Outer critical radius reference ring */}
          <circle
            cx={cx}
            cy={cy}
            r={rCritPx}
            fill="none"
            stroke="var(--phys-critical)"
            strokeDasharray="5 3"
            strokeWidth="1.8"
          />
          {/* Insulation sleeve */}
          <circle
            cx={cx}
            cy={cy}
            r={rOutPx}
            fill="var(--phys-signal)"
            fillOpacity="0.24"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />
          {/* Inner hot core */}
          <circle
            cx={cx}
            cy={cy}
            r={rInPx}
            fill="var(--phys-shock)"
            fillOpacity="0.72"
            stroke="var(--phys-shock)"
            strokeWidth="2"
          />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            r₁={ht.rInnerMm}
          </text>

          {/* Thermal Circuit Box on right */}
          <rect
            x="330"
            y="38"
            width="245"
            height="170"
            rx="10"
            fill="var(--bg-surface)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="348"
            y="64"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Series Thermal Circuit (ΔT = 65 K)
          </text>
          <text x="348" y="92" fill="var(--phys-signal)" fontSize="11" fontFamily="monospace">
            R_cond : {ht.rCondPerUnit.toFixed(3)} K·{params.geometry === 'cylinder' ? 'm' : ''}/W
          </text>
          <text x="348" y="114" fill="var(--phys-expansion)" fontSize="11" fontFamily="monospace">
            R_conv : {ht.rConvPerUnit.toFixed(3)} K·{params.geometry === 'cylinder' ? 'm' : ''}/W
          </text>
          <text
            x="348"
            y="138"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            R_total: {ht.rTotalPerUnit.toFixed(3)} → q̇ = {ht.qInsulated.toFixed(1)}{' '}
            {params.geometry === 'cylinder' ? 'W/m' : 'W'}
          </text>
          <text
            x="348"
            y="164"
            fill="var(--phys-critical)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Dashed r_c = {ht.rCritMm.toFixed(1)} mm (Bare q̇={ht.qBare.toFixed(1)})
          </text>
          <text x="348" y="188" fill="var(--phys-shock)" fontSize="10" fontFamily="monospace">
            Δ vs Bare: {(((ht.qInsulated - ht.qBare) / Math.max(1e-6, ht.qBare)) * 100).toFixed(1)}%
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'heat' ? (
          <Plot2D
            title="Heat Loss vs. Outer Insulation Radius r₂ — Peak Loss Exactly at r_c"
            xLabel="Outer Radius r₂ [mm]"
            yLabel={params.geometry === 'cylinder' ? 'Heat Rate q′ [W/m]' : 'Heat Rate Q̇ [W]'}
            series={[
              {
                id: 'q',
                label: 'Heat Transfer Rate',
                points: ht.sweep.map((p) => ({ x: p.outerRadiusMm, y: p.heatRateWm })),
                color: 'var(--phys-shock)',
              },
            ]}
            markers={[
              {
                x: ht.rOuterMm,
                y: ht.qInsulated,
                label: `r₂=${ht.rOuterMm.toFixed(0)}mm`,
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: ht.rCritMm,
                label: `r_c=${ht.rCritMm.toFixed(1)}mm`,
                color: 'var(--phys-critical)',
              },
            ]}
          />
        ) : (
          <Plot2D
            title="Competing Thermal Resistances: R_cond (Rising) vs. R_conv (Falling)"
            xLabel="Outer Radius r₂ [mm]"
            yLabel="Thermal Resistance"
            series={[
              {
                id: 'rcond',
                label: 'Conduction R_cond',
                points: ht.sweep.map((p) => ({ x: p.outerRadiusMm, y: p.rCondKW })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'rconv',
                label: 'Convection R_conv',
                points: ht.sweep.map((p) => ({ x: p.outerRadiusMm, y: p.rConvKW })),
                color: 'var(--phys-expansion)',
                dashed: true,
              },
              {
                id: 'rtot',
                label: 'Total R_total (Minimum at r_c)',
                points: ht.sweep.map((p) => ({ x: p.outerRadiusMm, y: p.rTotalKW })),
                color: 'var(--phys-shock)',
              },
            ]}
            referenceLines={[
              { axis: 'x', value: ht.rCritMm, label: `r_c`, color: 'var(--phys-critical)' },
            ]}
          />
        )
      }
      telemetry={[
        {
          label: 'Critical Radius',
          symbol: 'r_c',
          value: ht.rCritMm.toFixed(1),
          unit: 'mm',
          tone: 'critical',
        },
        {
          label: 'Outer Radius',
          symbol: 'r₂',
          value: ht.rOuterMm.toFixed(1),
          unit: 'mm',
          tone: 'signal',
        },
        {
          label: 'Insulated Loss',
          symbol: 'q̇',
          value: ht.qInsulated.toFixed(1),
          unit: params.geometry === 'cylinder' ? 'W/m' : 'W',
          tone: ht.heatIncreasesWithInsulation ? 'shock' : 'expansion',
        },
        {
          label: 'Bare Loss',
          symbol: 'q̇_bare',
          value: ht.qBare.toFixed(1),
          unit: params.geometry === 'cylinder' ? 'W/m' : 'W',
          tone: 'theory',
        },
      ]}
      intuition={
        <>
          <p>
            Unlike a flat wall (where outer area stays constant), wrapping a cylinder or sphere in
            insulation <strong>enlarges the outer convective area</strong> ($2\pi r_2 L$ or $4\pi
            r_2^2$), slashing R_conv even as R_cond grows.
          </p>
          <p>
            Below the <strong>critical radius r_c = k/h</strong> (or <strong>2k/h</strong> for a
            sphere), area gain dominates conduction resistance—meaning insulation actually{' '}
            <strong>cools an electrical wire better</strong>! On steam pipes, you must keep r₁ ≥ r_c
            or pick low-k insulation so adding thickness strictly saves heat.
          </p>
        </>
      }
      equations={[
        {
          title: 'Critical Radius of Insulation & Cylindrical Resistance',
          symbolicLatex:
            'r_{c,\\text{cyl}} = \\frac{k}{h}, \\qquad r_{c,\\text{sph}} = \\frac{2k}{h}, \\qquad R_{\\text{tot}} = \\frac{\\ln(r_2/r_1)}{2\\pi k L} + \\frac{1}{2\\pi r_2 L h}',
          liveLatex: `r_c = ${ht.rCritMm.toFixed(1)}\\text{ mm}, \\quad q_{\\text{bare}} = ${ht.qBare.toFixed(1)} \\to q_{\\text{ins}} = ${ht.qInsulated.toFixed(1)}`,
        },
      ]}
      derivations={[
        {
          title: 'Differentiating Total Cylindrical Resistance dR_tot/dr₂ = 0',
          explanation:
            'Setting the derivative of ln(r₂/r₁)/(2πk) + 1/(2πhr₂) to zero directly yields 1/(kr₂) = 1/(hr₂²), canceling to r_c = k/h.',
          latex:
            '\\frac{dR_{\\text{tot}}}{dr_2} = \\frac{1}{2\\pi k r_2} - \\frac{1}{2\\pi h r_2^2} = 0 \\implies r_c = \\frac{k}{h}',
        },
      ]}
      assumptions={[
        {
          title: 'Constant Outer h, Constant T₁, Steady 1D Radial Flow',
          detail:
            'Neglects radiation and circumference-varying natural convection around horizontal pipes.',
          breaksWhen:
            'Thin air gaps or temperature-dependent h change effective surface resistance.',
        },
      ]}
      applications={[
        {
          title: 'Wire Jacket Cooling vs. Steam Header Piping',
          domain: 'Thermal Engineering (GATE High-Yield)',
          description:
            'PVC/rubber insulation (k ≈ 0.16–0.2 W/m·K) on thin electrical wires stays well below r_c ≈ 15–20 mm, deliberately keeping copper conductors cooler.',
        },
      ]}
      questions={[
        {
          id: 'cr-q1',
          prompt:
            'GATE NAT: A 4 mm radius copper wire is insulated with rubber of k = 0.2 W/(m·K) in air with h = 10 W/(m²·K). Calculate the critical radius of insulation r_c (in mm).',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 20, toleranceAbs: 0.2, unit: 'mm' },
          explanation:
            'For a cylinder, r_c = k / h = 0.2 / 10 = 0.02 m = 20 mm. Notice this depends ONLY on insulation conductivity k and outer h—not wire radius r₁!',
          scenarioLabel: 'Load Electrical Wire Paradox',
          scenarioParams: {
            geometry: 'cylinder',
            rInnerMm: 4,
            thicknessMm: 6,
            kInsWmK: 0.2,
            hConvWm2K: 10,
          },
        },
        {
          id: 'cr-q2',
          prompt:
            'If a spherical tank of radius 15 mm uses the same insulation k = 0.2 W/(m·K) and h = 10 W/(m²·K), what is r_c in mm?',
          options: ['10 mm', '20 mm', '40 mm (2k/h)', '60 mm'],
          correctIndex: 2,
          explanation: 'For a sphere, r_c = 2k / h = (2 × 0.2) / 10 = 0.04 m = 40 mm.',
        },
      ]}
      references={[
        {
          citation: 'F. P. Incropera & D. P. DeWitt, Fundamentals of Heat and Mass Transfer',
          detail: 'Chapter 3: One-Dimensional Steady-State Conduction & Critical Radius.',
        },
      ]}
      validationSummary="Verified cylindrical r_c = k/h, spherical r_c = 2k/h, and heat-loss maximum at r₂ = r_c in Vitest."
    />
  );
}
