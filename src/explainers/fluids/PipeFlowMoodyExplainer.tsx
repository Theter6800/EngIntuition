import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import type { FluidMediumId } from '@/physics/fluids/boundaryLayer';
import { solvePipeFlow } from '@/physics/fluids/pipeFlow';

interface PipeParams extends Record<string, number | boolean | string> {
  fluidId: FluidMediumId;
  diameterMm: number;
  velocityMs: number;
  lengthM: number;
  relRoughness: number;
}

const SCHEMA: ParamSchema<PipeParams> = {
  fluidId: { type: 'string', default: 'water', options: ['water', 'air', 'oil'] },
  diameterMm: { type: 'number', default: 50, min: 10, max: 300, step: 5 },
  velocityMs: { type: 'number', default: 1.5, min: 0.05, max: 10.0, step: 0.05 },
  lengthM: { type: 'number', default: 25, min: 1, max: 200, step: 5 },
  relRoughness: { type: 'number', default: 0.001, min: 0.0, max: 0.02, step: 0.0005 },
};

const PRESETS: ScenarioPreset<PipeParams>[] = [
  {
    id: 'lam-oil',
    label: 'Laminar Poiseuille (Oil)',
    params: { fluidId: 'oil', diameterMm: 40, velocityMs: 1.5, relRoughness: 0.001 },
  },
  {
    id: 'lam-water',
    label: 'Slow Laminar Water',
    params: { fluidId: 'water', diameterMm: 20, velocityMs: 0.05, relRoughness: 0.0005 },
  },
  {
    id: 'turb-smooth',
    label: 'Smooth Turbulent Water',
    params: { fluidId: 'water', diameterMm: 80, velocityMs: 2.5, relRoughness: 0.0 },
  },
  {
    id: 'turb-rough',
    label: 'Rough Commercial Steel',
    params: { fluidId: 'water', diameterMm: 100, velocityMs: 3.5, relRoughness: 0.01 },
  },
];

export function PipeFlowMoodyExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const pipe = useMemo(
    () =>
      solvePipeFlow({
        diameterMm: params.diameterMm,
        velocityMs: params.velocityMs,
        lengthM: params.lengthM,
        relativeRoughness: params.relRoughness,
        fluidId: params.fluidId,
      }),
    [params.diameterMm, params.fluidId, params.lengthM, params.relRoughness, params.velocityMs],
  );

  const regime =
    pipe.regime === 'laminar'
      ? {
          label: `Laminar Poiseuille (Re = ${pipe.reynolds.toFixed(0)} < 2300)`,
          tone: 'expansion' as const,
        }
      : pipe.regime === 'transitional'
        ? { label: `Transitional Flow (Re = ${pipe.reynolds.toFixed(0)})`, tone: 'shock' as const }
        : {
            label: `Turbulent Flow (Re = ${pipe.reynolds.toExponential(2)})`,
            tone: 'signal' as const,
          };

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics"
      title="Pipe Flow, Reynolds Regime & Moody Chart"
      tagline="Contrast parabolic laminar velocity profiles against flat turbulent plug profiles—and locate Darcy friction factor f on the Colebrook–White Moody chart."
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
              { value: 'water', label: 'Water' },
              { value: 'air', label: 'Air' },
              { value: 'oil', label: 'Oil' },
            ]}
            onChange={(v) => setParam('fluidId', v)}
          />
          <ParameterSlider
            label="Pipe Inner Diameter"
            symbol="D"
            value={params.diameterMm}
            min={10}
            max={300}
            step={5}
            unit="mm"
            precision={0}
            onChange={(v) => setParam('diameterMm', v)}
          />
          <ParameterSlider
            label="Bulk Mean Velocity"
            symbol="V"
            value={params.velocityMs}
            min={0.05}
            max={10.0}
            step={0.05}
            unit="m/s"
            onChange={(v) => setParam('velocityMs', v)}
          />
          <ParameterSlider
            label="Pipe Length"
            symbol="L"
            value={params.lengthM}
            min={1}
            max={200}
            step={5}
            unit="m"
            precision={0}
            onChange={(v) => setParam('lengthM', v)}
          />
          <ParameterSlider
            label="Relative Roughness"
            symbol="ε/D"
            value={params.relRoughness}
            min={0.0}
            max={0.02}
            step={0.0005}
            precision={4}
            description="Only affects turbulent flow; laminar f = 64/Re is independent of wall roughness!"
            onChange={(v) => setParam('relRoughness', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 215"
          ariaLabel="Pipe flow velocity profile and head loss visualization"
        >
          {/* Pipe walls */}
          <rect
            x="40"
            y="42"
            width="520"
            height="120"
            fill="var(--bg-elevated)"
            fillOpacity="0.4"
            stroke="var(--border-strong)"
            strokeWidth="3"
          />
          <line
            x1="40"
            y1="102"
            x2="560"
            y2="102"
            stroke="var(--border-subtle)"
            strokeDasharray="5 4"
          />

          {/* Velocity profile vectors at x=160 */}
          {pipe.velocityProfile
            .filter((_, idx) => idx % 4 === 0)
            .map((pt, idx) => {
              const py = 102 + pt.rNorm * 56;
              const len = Math.max(2, pt.uOverVavg * 95);
              return (
                <line
                  key={idx}
                  x1="150"
                  y1={py}
                  x2={150 + len}
                  y2={py}
                  stroke={
                    pipe.regime === 'laminar' ? 'var(--phys-expansion)' : 'var(--phys-signal)'
                  }
                  strokeWidth="2.2"
                  markerEnd={
                    pipe.regime === 'laminar' ? 'url(#arrow-expansion)' : 'url(#arrow-signal)'
                  }
                />
              );
            })}

          {/* Profile envelope curve */}
          <path
            d={pipe.velocityProfile
              .map((pt, idx) => {
                const px = 150 + pt.uOverVavg * 95;
                const py = 102 + pt.rNorm * 56;
                return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            stroke="var(--phys-shock)"
            strokeWidth="2.5"
          />

          <text
            x="380"
            y="72"
            fill="var(--text-primary)"
            fontSize="12"
            fontFamily="monospace"
            fontWeight="600"
          >
            {pipe.regime === 'laminar'
              ? 'Parabolic Profile (u_max = 2.0 V)'
              : 'Turbulent Plug Profile (u_max ≈ 1.22 V)'}
          </text>
          <text x="380" y="96" fill="var(--phys-signal)" fontSize="12" fontFamily="monospace">
            f = {pipe.frictionFactor.toFixed(4)}
          </text>
          <text x="380" y="118" fill="var(--phys-shock)" fontSize="12" fontFamily="monospace">
            ΔP = {pipe.pressureDropKpa.toFixed(2)} kPa | h_f = {pipe.headLossM.toFixed(2)} m
          </text>
          <text x="380" y="140" fill="var(--text-muted)" fontSize="11" fontFamily="monospace">
            Pump Power = {pipe.pumpingPowerW.toFixed(1)} W
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Moody Friction Factor Chart f(Re)"
          xLabel="Reynolds Number Re_D (log scale)"
          yLabel="Darcy Friction Factor f [-]"
          xScale="log"
          xDomain={[500, 1e7]}
          yDomain={[0, 0.1]}
          series={[
            {
              id: 'rough',
              label: `Active ε/D = ${params.relRoughness.toFixed(4)}`,
              points: pipe.moodyCurve.map((p) => ({ x: p.reynolds, y: Math.min(0.098, p.fRough) })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'smooth',
              label: 'Smooth Pipe (ε/D = 0)',
              points: pipe.moodyCurve.map((p) => ({
                x: p.reynolds,
                y: Math.min(0.098, p.fSmooth),
              })),
              color: 'var(--phys-theory)',
              dashed: true,
            },
          ]}
          referenceLines={[
            { axis: 'x', value: 2300, label: 'Re=2300', color: 'var(--phys-shock)' },
          ]}
          markers={[
            {
              x: Math.min(1e7, Math.max(500, pipe.reynolds)),
              y: Math.min(0.098, pipe.frictionFactor),
              label: `f=${pipe.frictionFactor.toFixed(3)}`,
              color: 'var(--phys-expansion)',
            },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Reynolds Number',
          symbol: 'Re_D',
          value: pipe.reynolds < 1e4 ? pipe.reynolds.toFixed(0) : pipe.reynolds.toExponential(2),
          tone: 'signal',
        },
        {
          label: 'Darcy Friction',
          symbol: 'f',
          value: pipe.frictionFactor.toFixed(4),
          tone: 'shock',
        },
        { label: 'Head Loss', symbol: 'h_f', value: pipe.headLossM.toFixed(2), unit: 'm' },
        {
          label: 'Flow Rate',
          symbol: 'Q',
          value: pipe.flowRateLs.toFixed(2),
          unit: 'L/s',
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            In laminar flow (Re &lt; 2300), fluid moves in smooth concentric shells, giving a sharp
            parabolic profile whose centerline velocity is <strong>2× the mean speed</strong>.
            Because the viscous sublayer blankets tiny surface bumps, wall roughness ε/D has{' '}
            <em>zero effect</em> on laminar friction f = 64/Re!
          </p>
          <p>
            Once turbulent at high Re, eddies smash through the thin viscous sublayer, flattening
            the profile and making rough walls dramatically dominate pressure drop and pumping
            power.
          </p>
        </>
      }
      equations={[
        {
          title: 'Darcy–Weisbach Head Loss & Colebrook–White',
          symbolicLatex:
            'h_f = f\\frac{L}{D}\\frac{V^2}{2g}, \\qquad \\frac{1}{\\sqrt{f}} = -2\\log_{10}\\left(\\frac{\\varepsilon/D}{3.7} + \\frac{2.51}{Re\\sqrt{f}}\\right)',
          liveLatex: `h_f = ${pipe.headLossM.toFixed(2)}\\text{ m}, \\quad \\Delta P = ${pipe.pressureDropKpa.toFixed(2)}\\text{ kPa}`,
        },
      ]}
      derivations={[
        {
          title: 'Hagen–Poiseuille Exact Laminar Friction',
          explanation:
            'Integrating cylindrical Poiseuille parabolic velocity u(r) = u_max(1 − (r/R)²) gives ΔP = 32μLV/D², which rearranges cleanly to Darcy factor f = 64/Re.',
          latex:
            'f_{\\text{lam}} = \\frac{\\Delta P}{\\frac{L}{D}\\frac{1}{2}\\rho V^2} = \\frac{64\\mu}{\\rho V D} = \\frac{64}{Re_D}',
        },
      ]}
      assumptions={[
        {
          title: 'Steady Fully Developed Circular Pipe Flow',
          detail: 'Ignores entrance length (L_e ≈ 0.06 Re D laminar) and minor valve/bend losses.',
          breaksWhen: 'Non-circular ducts require hydraulic diameter D_h = 4A/P.',
        },
      ]}
      applications={[
        {
          title: 'Cryogenic Propellant Feedlines & Hydraulic Networks',
          domain: 'Propulsion & Process',
          description:
            'Propellant tank pressurization budgets must overcome Darcy–Weisbach line losses at high mass flow rates without cavitating turbopump inlets.',
        },
      ]}
      questions={[
        {
          id: 'pipe-q1',
          prompt:
            'In fully laminar pipe flow (Re = 1200), what happens to friction factor f if you polish the pipe wall to reduce ε/D by 10×?',
          options: [
            'f drops by 10×',
            'f drops slightly',
            'f stays strictly unchanged at 64/Re',
            'Flow transitions to turbulent',
          ],
          correctIndex: 2,
          explanation:
            'In laminar flow, f = 64/Re depends only on Reynolds number—wall roughness is completely submerged inside smooth laminar shear.',
          scenarioLabel: 'Test Laminar Oil',
          scenarioParams: { fluidId: 'oil', diameterMm: 40, velocityMs: 1.5 },
        },
      ]}
      references={[
        {
          citation: 'Frank M. White, Fluid Mechanics (8th ed.)',
          detail: 'Chapter 6: Viscous Flow in Ducts and the Moody Chart.',
        },
      ]}
      validationSummary="Verified laminar 64/Re and Colebrook–White turbulent friction at Re=10⁵ (f≈0.01799) in Vitest."
    />
  );
}
