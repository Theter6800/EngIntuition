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
  FLUID_MEDIA,
  solveBoundaryLayer,
  type FluidMediumId,
} from '@/physics/fluids/boundaryLayer';

interface BlParams extends Record<string, number | boolean | string> {
  fluidId: FluidMediumId;
  uInfMs: number;
  lengthM: number;
  reCritLakhs: number; // in 1e5 units
  probeXFrac: number;
  plotMode: 'thickness' | 'friction';
}

const SCHEMA: ParamSchema<BlParams> = {
  fluidId: { type: 'string', default: 'air', options: ['air', 'water', 'oil'] },
  uInfMs: { type: 'number', default: 12.0, min: 0.5, max: 40.0, step: 0.5 },
  lengthM: { type: 'number', default: 2.0, min: 0.5, max: 5.0, step: 0.25 },
  reCritLakhs: { type: 'number', default: 5.0, min: 1.0, max: 10.0, step: 0.5 },
  probeXFrac: { type: 'number', default: 0.75, min: 0.1, max: 0.98, step: 0.05 },
  plotMode: { type: 'string', default: 'thickness', options: ['thickness', 'friction'] },
};

const PRESETS: ScenarioPreset<BlParams>[] = [
  {
    id: 'air-wing',
    label: 'Air Wing Chord (12 m/s)',
    params: { fluidId: 'air', uInfMs: 12, lengthM: 2, reCritLakhs: 5, probeXFrac: 0.75 },
  },
  {
    id: 'all-laminar',
    label: 'Fully Laminar (Oil)',
    params: { fluidId: 'oil', uInfMs: 4, lengthM: 2, reCritLakhs: 5, probeXFrac: 0.8 },
  },
  {
    id: 'water-hull',
    label: 'Water Hull (Tripped Early)',
    params: { fluidId: 'water', uInfMs: 3.5, lengthM: 2.5, reCritLakhs: 3, probeXFrac: 0.7 },
  },
];

export function BoundaryLayerExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const bl = useMemo(
    () =>
      solveBoundaryLayer(
        params.uInfMs,
        params.lengthM,
        params.fluidId,
        params.reCritLakhs * 1e5,
        params.probeXFrac,
        100,
      ),
    [params.fluidId, params.lengthM, params.probeXFrac, params.reCritLakhs, params.uInfMs],
  );

  // SVG flat plate from x=55 to x=545, plate wall at y=185
  const x0 = 55;
  const x1 = 545;
  const wallY = 185;
  const maxD = Math.max(5, ...bl.samples.map((s) => s.deltaActiveMm));
  const yScale = 125 / maxD;

  const blPolyPts = [
    `${x0},${wallY}`,
    ...bl.samples.map((s) => {
      const px = x0 + (s.xM / params.lengthM) * (x1 - x0);
      const py = wallY - Math.min(130, s.deltaActiveMm * yScale);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    }),
    `${x1},${wallY}`,
  ].join(' ');

  const transX = x0 + Math.min(1, bl.transitionXM / params.lengthM) * (x1 - x0);
  const probeX = x0 + params.probeXFrac * (x1 - x0);
  const probeHeightPx = Math.min(130, Math.max(24, bl.probeDeltaMm * yScale));

  const regime = bl.probeIsTurbulent
    ? {
        label: `Probe in TURBULENT BL (Re_x = ${(bl.probeReX / 1e5).toFixed(2)}×10⁵)`,
        tone: 'shock' as const,
      }
    : {
        label: `Probe in LAMINAR Blasius BL (Re_x = ${(bl.probeReX / 1e5).toFixed(2)}×10⁵)`,
        tone: 'signal' as const,
      };

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics"
      title="Flat-Plate Boundary Layer & Transition"
      tagline="Watch viscous no-slip shear grow from the leading edge—then thicken abruptly and boost skin friction when Re_x crosses transition."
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
            label="Fluid Medium"
            value={params.fluidId}
            options={[
              { value: 'air', label: 'Air' },
              { value: 'water', label: 'Water' },
              { value: 'oil', label: 'Oil' },
            ]}
            onChange={(v) => setParam('fluidId', v)}
          />
          <ParameterSlider
            label="Freestream Velocity"
            symbol="U∞"
            value={params.uInfMs}
            min={0.5}
            max={40}
            step={0.5}
            unit="m/s"
            precision={1}
            onChange={(v) => setParam('uInfMs', v)}
          />
          <ParameterSlider
            label="Plate Length"
            symbol="L"
            value={params.lengthM}
            min={0.5}
            max={5.0}
            step={0.25}
            unit="m"
            onChange={(v) => setParam('lengthM', v)}
          />
          <ParameterSlider
            label="Transition Re_crit"
            symbol="Re_cr"
            value={params.reCritLakhs}
            min={1.0}
            max={10.0}
            step={0.5}
            unit="×10⁵"
            precision={1}
            onChange={(v) => setParam('reCritLakhs', v)}
          />
          <ParameterSlider
            label="Probe Station"
            symbol="x/L"
            value={params.probeXFrac}
            min={0.1}
            max={0.98}
            step={0.05}
            onChange={(v) => setParam('probeXFrac', v)}
          />
          <SegmentedControl
            label="Plot Metric"
            value={params.plotMode}
            options={[
              { value: 'thickness', label: 'Thickness δ(x)' },
              { value: 'friction', label: 'Skin Friction Cf(x)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 225" ariaLabel="Flat-plate boundary layer growth and transition">
          {/* Boundary layer envelope */}
          <polygon
            points={blPolyPts}
            fill={bl.probeIsTurbulent ? 'var(--phys-shock)' : 'var(--phys-signal)'}
            fillOpacity="0.18"
            stroke="var(--phys-signal)"
            strokeWidth="2"
          />

          {/* Plate wall */}
          <line
            x1={x0}
            y1={wallY}
            x2={x1}
            y2={wallY}
            stroke="var(--border-strong)"
            strokeWidth="5"
          />

          {/* Transition marker */}
          {bl.transitionXM < params.lengthM && (
            <>
              <line
                x1={transX}
                y1="40"
                x2={transX}
                y2={wallY}
                stroke="var(--phys-critical)"
                strokeDasharray="4 4"
                strokeWidth="1.8"
              />
              <text
                x={transX + 4}
                y="46"
                fill="var(--phys-critical)"
                fontSize="10"
                fontFamily="monospace"
              >
                Transition x_tr={bl.transitionXM.toFixed(2)}m
              </text>
            </>
          )}

          {/* Probe station & velocity profile arrows */}
          <line
            x1={probeX}
            y1={wallY - probeHeightPx}
            x2={probeX}
            y2={wallY}
            stroke="var(--phys-expansion)"
            strokeWidth="2"
          />
          {[0.2, 0.4, 0.6, 0.8, 1.0].map((eta) => {
            const uFrac = bl.probeIsTurbulent
              ? Math.pow(eta, 1 / 7)
              : Math.sin(0.5 * Math.PI * eta);
            const py = wallY - eta * probeHeightPx;
            return (
              <line
                key={eta}
                x1={probeX}
                y1={py}
                x2={probeX + Math.max(6, uFrac * 42)}
                y2={py}
                stroke="var(--phys-expansion)"
                strokeWidth="1.8"
                markerEnd="url(#arrow-expansion)"
              />
            );
          })}

          <text
            x="20"
            y="24"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            {FLUID_MEDIA[params.fluidId].label} • Re_L = {(bl.reL / 1e5).toFixed(2)}×10⁵
          </text>
          <text
            x={probeX}
            y="206"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
          >
            Probe δ = {bl.probeDeltaMm.toFixed(2)} mm
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'thickness' ? (
          <Plot2D
            title="Boundary Layer Thickness δ(x) Along Plate"
            xLabel="Plate Position x [m]"
            yLabel="Thickness δ [mm]"
            series={[
              {
                id: 'active',
                label: 'Active δ(x)',
                points: bl.samples.map((s) => ({ x: s.xM, y: s.deltaActiveMm })),
                color: 'var(--phys-signal)',
              },
              {
                id: 'blasius',
                label: 'Pure Laminar Blasius',
                points: bl.samples.map((s) => ({ x: s.xM, y: s.deltaLaminarMm })),
                color: 'var(--phys-theory)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: params.probeXFrac * params.lengthM,
                y: bl.probeDeltaMm,
                label: `δ=${bl.probeDeltaMm.toFixed(1)}mm`,
                color: 'var(--phys-expansion)',
              },
            ]}
            xDomain={[0, params.lengthM]}
          />
        ) : (
          <Plot2D
            title="Local Skin Friction Coefficient Cf(x) — Jump at Turbulent Transition"
            xLabel="Plate Position x [m]"
            yLabel="Skin Friction Cf [-]"
            series={[
              {
                id: 'cf',
                label: 'Local Cf(x)',
                points: bl.samples.map((s) => ({ x: s.xM, y: s.cfActive })),
                color: 'var(--phys-shock)',
              },
            ]}
            markers={[
              {
                x: params.probeXFrac * params.lengthM,
                y: bl.probeCf,
                label: `Cf=${bl.probeCf.toFixed(4)}`,
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[0, params.lengthM]}
          />
        )
      }
      telemetry={[
        {
          label: 'Probe Thickness',
          symbol: 'δ',
          value: bl.probeDeltaMm.toFixed(2),
          unit: 'mm',
          tone: 'signal',
        },
        {
          label: 'Displacement',
          symbol: 'δ*',
          value: bl.probeDisplacementMm.toFixed(2),
          unit: 'mm',
          tone: 'theory',
        },
        {
          label: 'Local Cf',
          symbol: 'Cf,x',
          value: bl.probeCf.toExponential(2),
          tone: bl.probeIsTurbulent ? 'shock' : 'expansion',
        },
        { label: 'Total Plate CD', symbol: 'C_D', value: bl.dragCoeffTotal.toExponential(2) },
      ]}
      intuition={
        <>
          <p>
            Fluid sticks completely to a solid wall (<strong>no-slip condition u(0) = 0</strong>).
            Viscous shear diffuses outward slowly at first in smooth laminar layers (δ ∝ √x), until
            inertial disturbances outgrow viscous damping past Re_crit and erupt into turbulent
            eddies (δ ∝ x^0.8).
          </p>
          <p>
            Turbulent eddies carry high-momentum outer fluid right down near the wall—making the
            velocity profile much fuller, which sharply increases skin friction drag Cf, yet also
            makes turbulent boundary layers far more resistant to separation!
          </p>
        </>
      }
      equations={[
        {
          title: 'Blasius Laminar vs. 1/7th-Power Turbulent Growth',
          symbolicLatex:
            '\\delta_{\\text{lam}} = \\frac{5.0\\,x}{\\sqrt{Re_x}}, \\qquad \\delta_{\\text{turb}} \\approx \\frac{0.37\\,x}{Re_x^{1/5}}',
          liveLatex: `Re_L = ${bl.reL.toExponential(2)}, \\quad \\delta(L) = ${bl.deltaEndMm.toFixed(2)}\\text{ mm}`,
        },
      ]}
      derivations={[
        {
          title: 'Prandtl Order-of-Magnitude Scaling',
          explanation:
            'Balancing convective inertia ρU²/x against viscous diffusion μU/δ² inside a thin layer gives δ/x ~ 1/√Re_x directly.',
          latex:
            '\\frac{\\rho U^2}{x} \\sim \\frac{\\mu U}{\\delta^2} \\implies \\frac{\\delta}{x} \\sim Re_x^{-1/2}',
        },
      ]}
      assumptions={[
        {
          title: 'Zero Pressure Gradient Smooth Flat Plate',
          detail: 'Assumes dP/dx = 0 along the plate.',
          breaksWhen:
            'Adverse pressure gradients (dP/dx > 0) thicken δ rapidly and trigger boundary-layer separation.',
        },
      ]}
      applications={[
        {
          title: 'Golf Ball Dimples & Wing Leading-Edge Roughness',
          domain: 'Aerodynamics',
          description:
            'Dimples deliberately trip a laminar boundary layer into turbulence so high near-wall momentum delays separation and slashes pressure drag.',
        },
      ]}
      questions={[
        {
          id: 'bl-q1',
          prompt:
            'Why does local skin friction Cf jump upward when a laminar boundary layer transitions to turbulent?',
          options: [
            'Viscosity μ increases in turbulence',
            'Turbulent mixing brings fast outer fluid close to the wall, steepening wall velocity gradient ∂u/∂y',
            'Density doubles',
            'Freestream speed U∞ increases',
          ],
          correctIndex: 1,
          explanation:
            'The fuller 1/7th-power turbulent profile carries far steeper slope ∂u/∂y right at y = 0, raising wall shear stress.',
          scenarioLabel: 'Load Air Wing',
          scenarioParams: { fluidId: 'air', uInfMs: 12, lengthM: 2, plotMode: 'friction' },
        },
      ]}
      references={[
        {
          citation: 'Frank M. White, Fluid Mechanics (8th ed.)',
          detail: 'Chapter 7: Boundary-Layer Flows and Drag.',
        },
      ]}
      validationSummary="Verified Blasius 5x/√Re_x laminar thickness and turbulent transition behavior in Vitest."
    />
  );
}
