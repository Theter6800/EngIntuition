import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleControl } from '@/components/ui/ToggleControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import type { FluidMediumId } from '@/physics/fluids/boundaryLayer';
import { solveVenturi, venturiDiameterAtX } from '@/physics/fluids/venturi';

interface VenturiParams extends Record<string, number | boolean | string> {
  fluidId: FluidMediumId;
  inletDiaMm: number;
  throatDiaMm: number;
  inletVelocityMs: number;
  inletPressureKpa: number;
  addViscousLoss: boolean;
  lossCoeffK: number;
}

const SCHEMA: ParamSchema<VenturiParams> = {
  fluidId: { type: 'string', default: 'water', options: ['water', 'air'] },
  inletDiaMm: { type: 'number', default: 100, min: 40, max: 200, step: 10 },
  throatDiaMm: { type: 'number', default: 50, min: 20, max: 140, step: 5 },
  inletVelocityMs: { type: 'number', default: 2.2, min: 0.5, max: 6.0, step: 0.2 },
  inletPressureKpa: { type: 'number', default: 120, min: 40, max: 300, step: 5 },
  addViscousLoss: { type: 'boolean', default: true },
  lossCoeffK: { type: 'number', default: 0.15, min: 0.0, max: 0.5, step: 0.05 },
};

const PRESETS: ScenarioPreset<VenturiParams>[] = [
  {
    id: 'ideal-meter',
    label: 'Clean Flowmeter (Water)',
    params: {
      fluidId: 'water',
      inletDiaMm: 100,
      throatDiaMm: 50,
      inletVelocityMs: 2.2,
      inletPressureKpa: 120,
      addViscousLoss: false,
    },
  },
  {
    id: 'diffuser-loss',
    label: 'Real Diffuser Head Loss',
    params: {
      fluidId: 'water',
      inletDiaMm: 100,
      throatDiaMm: 45,
      inletVelocityMs: 2.4,
      inletPressureKpa: 120,
      addViscousLoss: true,
      lossCoeffK: 0.2,
    },
  },
  {
    id: 'cavitation',
    label: 'Throat Cavitation (P₂ < P_vap)',
    params: {
      fluidId: 'water',
      inletDiaMm: 100,
      throatDiaMm: 30,
      inletVelocityMs: 2.2,
      inletPressureKpa: 101.3,
      addViscousLoss: true,
      lossCoeffK: 0.15,
    },
  },
];

export function VenturiLossExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const effThroat = Math.min(params.inletDiaMm - 4, params.throatDiaMm);

  const vent = useMemo(
    () =>
      solveVenturi({
        inletDiaMm: params.inletDiaMm,
        throatDiaMm: effThroat,
        inletVelocityMs: params.inletVelocityMs,
        inletPressureKpa: params.inletPressureKpa,
        fluidId: params.fluidId,
        lossCoeffK: params.addViscousLoss ? params.lossCoeffK : 0,
      }),
    [
      effThroat,
      params.addViscousLoss,
      params.fluidId,
      params.inletDiaMm,
      params.inletPressureKpa,
      params.inletVelocityMs,
      params.lossCoeffK,
    ],
  );

  // Build SVG Venturi duct contour (x in [50, 550], centerline y = 140)
  const xStart = 50;
  const xEnd = 550;
  const cy = 145;
  const rMaxPx = 46;
  const topPts: string[] = [];
  const botPts: string[] = [];
  for (let i = 0; i <= 50; i += 1) {
    const xn = i / 50;
    const x = xStart + xn * (xEnd - xStart);
    const d = venturiDiameterAtX(xn, params.inletDiaMm, effThroat);
    const halfH = (d / params.inletDiaMm) * rMaxPx;
    topPts.push(`${x.toFixed(1)},${(cy - halfH).toFixed(1)}`);
    botPts.unshift(`${x.toFixed(1)},${(cy + halfH).toFixed(1)}`);
  }

  const pScale = 75 / Math.max(50, params.inletPressureKpa);
  const h1 = Math.max(8, params.inletPressureKpa * pScale);
  const h2 = Math.max(4, Math.max(0, vent.realThroatPressureKpa) * pScale);
  const exitP = vent.samples[vent.samples.length - 1]?.realPressureKpa ?? params.inletPressureKpa;
  const h3 = Math.max(4, Math.max(0, exitP) * pScale);

  const throatX = xStart + 0.4 * (xEnd - xStart);

  const regime = vent.cavitating
    ? {
        label: `CAVITATION AT THROAT (P₂ = ${vent.realThroatPressureKpa.toFixed(1)} kPa ≤ P_vap = 2.34 kPa)`,
        tone: 'critical' as const,
        pulse: true,
      }
    : params.addViscousLoss
      ? {
          label: `Viscous Diffuser Loss (ΔP_loss = ${(params.inletPressureKpa - exitP).toFixed(1)} kPa)`,
          tone: 'shock' as const,
        }
      : {
          label: 'Ideal Reversible Bernoulli (100% Pressure Recovery)',
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics"
      title="Bernoulli Venturi Tube & Viscous Head-Loss"
      tagline="Squeeze fluid through a constriction to trade static pressure for kinetic energy—and trigger water cavitation or diffuser head loss."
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
              { value: 'air', label: 'Air (Low M)' },
            ]}
            onChange={(v) => setParam('fluidId', v)}
          />
          <ParameterSlider
            label="Inlet Diameter"
            symbol="D₁"
            value={params.inletDiaMm}
            min={40}
            max={200}
            step={10}
            unit="mm"
            precision={0}
            onChange={(v) => setParam('inletDiaMm', v)}
          />
          <ParameterSlider
            label="Throat Diameter"
            symbol="D₂"
            value={effThroat}
            min={20}
            max={140}
            step={5}
            unit="mm"
            precision={0}
            description={`Area ratio A₁/A₂ = ${vent.areaRatio.toFixed(2)} (V₂ = ${vent.throatVelocityMs.toFixed(1)} m/s)`}
            onChange={(v) => setParam('throatDiaMm', v)}
          />
          <ParameterSlider
            label="Inlet Velocity"
            symbol="V₁"
            value={params.inletVelocityMs}
            min={0.5}
            max={6.0}
            step={0.2}
            unit="m/s"
            precision={1}
            onChange={(v) => setParam('inletVelocityMs', v)}
          />
          <ParameterSlider
            label="Inlet Static Pressure"
            symbol="P₁"
            value={params.inletPressureKpa}
            min={40}
            max={300}
            step={5}
            unit="kPa"
            precision={0}
            onChange={(v) => setParam('inletPressureKpa', v)}
          />
          <ToggleControl
            label="Add Diffuser Viscous Loss"
            checked={params.addViscousLoss}
            onChange={(v) => setParam('addViscousLoss', v)}
            badge="Break Assumption"
            tone="shock"
            description="Exposes irreversible pressure loss downstream where ideal Bernoulli predicts full recovery."
          />
          {params.addViscousLoss && (
            <ParameterSlider
              label="Loss Coefficient"
              symbol="K_L"
              value={params.lossCoeffK}
              min={0}
              max={0.5}
              step={0.05}
              onChange={(v) => setParam('lossCoeffK', v)}
            />
          )}
        </>
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 225" ariaLabel="Venturi meter with piezometer pressure columns">
          {/* Piezometer columns at Inlet (x=95), Throat (x=250), Outlet (x=505) */}
          {[
            { x: 95, h: h1, lbl: `P₁=${params.inletPressureKpa.toFixed(0)}` },
            {
              x: throatX,
              h: h2,
              lbl: `P₂=${vent.realThroatPressureKpa.toFixed(0)}`,
              cav: vent.cavitating,
            },
            { x: 505, h: h3, lbl: `P₃=${exitP.toFixed(0)}` },
          ].map((col, idx) => (
            <g key={idx}>
              <rect
                x={col.x - 10}
                y={18}
                width="20"
                height="82"
                fill="var(--bg-elevated)"
                stroke="var(--border-subtle)"
              />
              <rect
                x={col.x - 9}
                y={100 - col.h}
                width="18"
                height={col.h}
                fill={col.cav ? 'var(--phys-critical)' : 'var(--phys-signal)'}
                fillOpacity="0.65"
              />
              <text
                x={col.x}
                y="13"
                textAnchor="middle"
                fill={col.cav ? 'var(--phys-critical)' : 'var(--text-secondary)'}
                fontSize="10"
                fontFamily="monospace"
              >
                {col.lbl} kPa
              </text>
            </g>
          ))}

          {/* Venturi duct contour */}
          <polygon
            points={[...topPts, ...botPts].join(' ')}
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
          />

          {/* Flow velocity arrows */}
          <line
            x1="70"
            y1={cy}
            x2="155"
            y2={cy}
            stroke="var(--phys-signal)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-signal)"
          />
          <line
            x1={throatX - 35}
            y1={cy}
            x2={throatX + 45}
            y2={cy}
            stroke={vent.cavitating ? 'var(--phys-critical)' : 'var(--phys-shock)'}
            strokeWidth="3.2"
            markerEnd={vent.cavitating ? 'url(#arrow-critical)' : 'url(#arrow-shock)'}
          />
          <line
            x1="430"
            y1={cy}
            x2="520"
            y2={cy}
            stroke="var(--phys-signal)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-signal)"
          />

          {vent.cavitating && (
            <text
              x={throatX}
              y="210"
              textAnchor="middle"
              fill="var(--phys-critical)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="600"
            >
              VAPOR BUBBLES FORMING AT THROAT!
            </text>
          )}
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Axial Static Pressure P(x) — Ideal Bernoulli vs. Viscous Diffuser Loss"
          xLabel="Normalized Position x / L [-]"
          yLabel="Static Pressure P [kPa]"
          series={[
            {
              id: 'real-p',
              label: 'Actual Pressure P(x)',
              points: vent.samples.map((s) => ({ x: s.xNorm, y: s.realPressureKpa })),
              color: 'var(--phys-signal)',
            },
            {
              id: 'ideal-p',
              label: 'Ideal Inviscid Bernoulli',
              points: vent.samples.map((s) => ({ x: s.xNorm, y: s.idealPressureKpa })),
              color: 'var(--phys-expansion)',
              dashed: true,
            },
          ]}
          referenceLines={
            params.fluidId === 'water'
              ? [
                  {
                    axis: 'y',
                    value: 2.34,
                    label: 'P_vap (2.34 kPa)',
                    color: 'var(--phys-critical)',
                  },
                ]
              : []
          }
          xDomain={[0, 1]}
        />
      }
      telemetry={[
        {
          label: 'Throat Speed',
          symbol: 'V₂',
          value: vent.throatVelocityMs.toFixed(2),
          unit: 'm/s',
          tone: 'shock',
        },
        {
          label: 'Throat Pressure',
          symbol: 'P₂',
          value: vent.realThroatPressureKpa.toFixed(1),
          unit: 'kPa',
          tone: vent.cavitating ? 'critical' : 'signal',
        },
        {
          label: 'Ideal ΔP (P₁−P₂)',
          symbol: 'ΔP',
          value: vent.idealDeltaPKpa.toFixed(2),
          unit: 'kPa',
          tone: 'expansion',
        },
        { label: 'Mass Flow', symbol: 'ṁ', value: vent.massFlowKgS.toFixed(2), unit: 'kg/s' },
      ]}
      intuition={
        <>
          <p>
            By continuity <strong>A₁V₁ = A₂V₂</strong>, squeezing pipe area by 4× forces velocity to
            jump 4×—which multiplies kinetic energy ½ρV² by <strong>16×</strong>! To pay for that
            surge in kinetic energy, static pressure drops sharply at the throat.
          </p>
          <p>
            In liquids like water, if throat speed climbs too high, static pressure can drop all the
            way to <strong>vapor pressure (2.34 kPa)</strong>, boiling the liquid cold into{' '}
            <strong>cavitation</strong> vapor bubbles that violently implode downstream!
          </p>
        </>
      }
      equations={[
        {
          title: 'Incompressible Continuity & Bernoulli Equation',
          symbolicLatex:
            'A_1 V_1 = A_2 V_2, \\qquad P_1 + \\frac{1}{2}\\rho V_1^2 = P_2 + \\frac{1}{2}\\rho V_2^2 + \\Delta P_{\\text{loss}}',
          liveLatex: `V_2 = ${vent.throatVelocityMs.toFixed(2)}\\text{ m/s}, \\quad P_2 = ${vent.realThroatPressureKpa.toFixed(1)}\\text{ kPa}`,
        },
      ]}
      derivations={[
        {
          title: 'Venturi Flowmeter Discharge Formula',
          explanation:
            'Eliminating V₁ = V₂(A₂/A₁) from Bernoulli gives throat speed directly in terms of measured pressure drop ΔP = P₁ − P₂.',
          latex: 'Q = A_2 \\sqrt{\\frac{2(P_1 - P_2)}{\\rho\\left(1 - (D_2/D_1)^4\\right)}}',
        },
      ]}
      assumptions={[
        {
          title: 'Steady Incompressible Streamline',
          detail: 'Valid for liquids and low-Mach gases (M < 0.3).',
          breaksWhen:
            'High-speed gases require compressible Area–Mach relations (see Compressible Flow track!).',
        },
      ]}
      applications={[
        {
          title: 'Venturi Flowmeters, Carburetors & Pump NPSH',
          domain: 'Propulsion & Hydraulics',
          description:
            'Rocket turbopump inducers carefully manage suction pressure margin (NPSH) above propellant vapor pressure to avoid destructive cavitation.',
        },
      ]}
      questions={[
        {
          id: 'vent-q1',
          prompt:
            'If you halve throat diameter D₂ (from 100 mm to 50 mm) at fixed inlet velocity V₁, by what factor does throat velocity V₂ increase?',
          options: ['2×', '4× (since A ∝ D²)', '8×', '16×'],
          correctIndex: 1,
          explanation:
            'Halving diameter quarters area A₂ = πD₂²/4, so continuity A₁V₁ = A₂V₂ forces V₂ to quadruple (4×)—and dynamic head ½ρV₂² jumps 16×!',
          scenarioLabel: 'Load 2:1 Diameter Ratio',
          scenarioParams: { inletDiaMm: 100, throatDiaMm: 50, addViscousLoss: false },
        },
      ]}
      references={[
        {
          citation: 'Frank M. White, Fluid Mechanics (8th ed.)',
          detail: 'Chapter 3 & Chapter 6: Bernoulli Equation and Venturi Flow Meters.',
        },
      ]}
      validationSummary="Verified Bernoulli ΔP = ½ρ(V₂²−V₁²) and water vapor-pressure cavitation threshold in Vitest."
    />
  );
}
