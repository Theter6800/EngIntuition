import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveVcrAndPsychro } from '@/physics/thermo/rankineVcr';

interface VcrParams extends Record<string, number | boolean | string> {
  tEvapC: number;
  tCondC: number;
  subcoolK: number;
  superheatK: number;
  rhPct: number;
}

const SCHEMA: ParamSchema<VcrParams> = {
  tEvapC: { type: 'number', default: -10, min: -25, max: 10, step: 2 },
  tCondC: { type: 'number', default: 40, min: 26, max: 56, step: 2 },
  subcoolK: { type: 'number', default: 4, min: 0, max: 14, step: 2 },
  superheatK: { type: 'number', default: 4, min: 0, max: 14, step: 2 },
  rhPct: { type: 'number', default: 55, min: 20, max: 95, step: 5 },
};

const PRESETS: ScenarioPreset<VcrParams>[] = [
  {
    id: 'standard-ac',
    label: 'Air Conditioning Evap (4°C → 40°C)',
    params: { tEvapC: 4, tCondC: 40, subcoolK: 6, superheatK: 4, rhPct: 60 },
  },
  {
    id: 'deep-freezer',
    label: 'Deep Freezer (−22°C Evap, Low COP)',
    params: { tEvapC: -22, tCondC: 42, subcoolK: 2, superheatK: 6, rhPct: 50 },
  },
  {
    id: 'subcool-boost',
    label: 'Liquid Subcooling Boost (ΔT_sub = 12 K)',
    params: { tEvapC: -10, tCondC: 40, subcoolK: 12, superheatK: 2, rhPct: 55 },
  },
];

export function VcrPsychrometricsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const vcr = useMemo(
    () =>
      solveVcrAndPsychro(
        params.tEvapC,
        params.tCondC,
        params.subcoolK,
        params.superheatK,
        25,
        params.rhPct,
      ),
    [params.rhPct, params.subcoolK, params.superheatK, params.tCondC, params.tEvapC],
  );

  // Build schematic P-h cycle points normalized horizontally for crisp Plot2D view
  const phLoop = [
    { x: vcr.h1KjKg, y: params.tEvapC },
    { x: vcr.h2KjKg, y: params.tCondC },
    { x: vcr.h3KjKg, y: params.tCondC },
    { x: vcr.h4KjKg, y: params.tEvapC },
    { x: vcr.h1KjKg, y: params.tEvapC },
  ];

  const coilCondensing = params.tEvapC < vcr.dewPointC;
  const regime = coilCondensing
    ? {
        label: `Coil Below Dew Point (${params.tEvapC}°C < T_dp = ${vcr.dewPointC.toFixed(1)}°C): Sensible + Latent Dehumidification!`,
        tone: 'signal' as const,
      }
    : {
        label: `Dry Sensible Cooling Only (T_evap > Dew Point ${vcr.dewPointC.toFixed(1)}°C, COP = ${vcr.copRefrig.toFixed(2)})`,
        tone: 'expansion' as const,
      };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Vapor-Compression Refrigeration (VCR) & Psychrometrics"
      tagline="Trace subcooling and isenthalpic throttling (h₄ = h₃) on the enthalpy loop—and see when evaporator temperature drops below room dew point to dehumidify air."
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
            label="Evaporator Temp"
            symbol="T_evap"
            value={params.tEvapC}
            min={-25}
            max={10}
            step={2}
            unit="°C"
            onChange={(v) => setParam('tEvapC', v)}
          />
          <ParameterSlider
            label="Condenser Temp"
            symbol="T_cond"
            value={params.tCondC}
            min={26}
            max={56}
            step={2}
            unit="°C"
            onChange={(v) => setParam('tCondC', v)}
          />
          <ParameterSlider
            label="Condenser Subcooling"
            symbol="ΔT_sub"
            value={params.subcoolK}
            min={0}
            max={14}
            step={2}
            unit="K"
            onChange={(v) => setParam('subcoolK', v)}
          />
          <ParameterSlider
            label="Suction Superheat"
            symbol="ΔT_sup"
            value={params.superheatK}
            min={0}
            max={14}
            step={2}
            unit="K"
            onChange={(v) => setParam('superheatK', v)}
          />
          <ParameterSlider
            label="Room Air RH (25°C DB)"
            symbol="φ"
            value={params.rhPct}
            min={20}
            max={95}
            step={5}
            unit="%"
            onChange={(v) => setParam('rhPct', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="4-component VCR refrigeration hardware loop with enthalpies"
        >
          {[
            {
              x: 115,
              y: 120,
              title: 'Evaporator (Q_L)',
              val: `q_L = ${vcr.qEvapKjKg.toFixed(0)} kJ/kg`,
              color: 'var(--phys-signal)',
            },
            {
              x: 300,
              y: 48,
              title: 'Compressor (W_in)',
              val: `w_c = ${vcr.wCompKjKg.toFixed(1)} kJ/kg`,
              color: 'var(--phys-critical)',
            },
            {
              x: 485,
              y: 120,
              title: 'Condenser (Q_H)',
              val: `h₃ = ${vcr.h3KjKg.toFixed(0)} kJ/kg`,
              color: 'var(--phys-shock)',
            },
            {
              x: 300,
              y: 185,
              title: 'Throttle Valve (h₄=h₃)',
              val: 'Isenthalpic Expansion',
              color: 'var(--phys-theory)',
            },
          ].map((node, i) => (
            <g key={i}>
              <rect
                x={node.x - 82}
                y={node.y - 22}
                width="164"
                height="44"
                rx="8"
                fill="var(--bg-surface)"
                stroke={node.color}
                strokeWidth="2"
              />
              <text
                x={node.x}
                y={node.y - 3}
                textAnchor="middle"
                fill={node.color}
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                {node.title}
              </text>
              <text
                x={node.x}
                y={node.y + 13}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10"
                fontFamily="monospace"
              >
                {node.val}
              </text>
            </g>
          ))}
          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            COP = {vcr.copRefrig.toFixed(2)} • Room 25°C / {params.rhPct}% RH → Dew Point T_dp ={' '}
            {vcr.dewPointC.toFixed(1)}°C (ω = {vcr.humidityRatioGKg.toFixed(1)} g/kg)
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="VCR Cycle Enthalpy–Temperature Map (Vertical 3→4 Throttle Line h₃ = h₄)"
          xLabel="Specific Enthalpy h [kJ/kg]"
          yLabel="Saturation / Operating Temp [°C]"
          series={[
            {
              id: 'ph',
              label: `R-134a Loop (COP = ${vcr.copRefrig.toFixed(2)})`,
              points: phLoop,
              color: 'var(--phys-signal)',
            },
          ]}
          markers={[
            { x: vcr.h1KjKg, y: params.tEvapC, label: '1', color: 'var(--phys-signal)' },
            { x: vcr.h2KjKg, y: params.tCondC, label: '2', color: 'var(--phys-critical)' },
            { x: vcr.h3KjKg, y: params.tCondC, label: '3', color: 'var(--phys-shock)' },
            { x: vcr.h4KjKg, y: params.tEvapC, label: '4', color: 'var(--phys-theory)' },
          ]}
        />
      }
      telemetry={[
        {
          label: 'Actual COP',
          symbol: 'COP_R',
          value: vcr.copRefrig.toFixed(2),
          tone: 'expansion',
        },
        {
          label: 'Carnot Ceiling',
          symbol: 'COP_C',
          value: vcr.copCarnot.toFixed(2),
          tone: 'theory',
        },
        {
          label: 'Refrig. Effect',
          symbol: 'q_L',
          value: vcr.qEvapKjKg.toFixed(0),
          unit: 'kJ/kg',
          tone: 'signal',
        },
        {
          label: 'Air Dew Point',
          symbol: 'T_dp',
          value: vcr.dewPointC.toFixed(1),
          unit: '°C',
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Unlike Carnot’s isentropic turbine expander, real refrigerators replace the expander
            with a simple <strong>throttling capillary valve</strong> (<strong>h₄ = h₃</strong>{' '}
            vertical line). That wastes slight expansion work, yet{' '}
            <strong>subcooling the liquid</strong> at state 3 moves that vertical line
            leftward—boosting refrigeration effect (h₁ − h₄) for FREE with zero extra compressor
            work!
          </p>
          <p>
            Meanwhile, air-conditioning coils chill room air below its{' '}
            <strong>Dew Point T_dp</strong> so water vapor condenses out, lowering specific humidity
            ω along with dry-bulb temperature.
          </p>
        </>
      }
      equations={[
        {
          title: 'VCR Performance & Isenthalpic Throttling',
          symbolicLatex:
            'h_4 = h_3, \\qquad q_L = h_1 - h_4, \\qquad \\text{COP}_R = \\frac{h_1 - h_4}{h_2 - h_1}',
          liveLatex: `\\text{COP}_R = \\frac{${vcr.qEvapKjKg.toFixed(0)}}{${vcr.wCompKjKg.toFixed(1)}} = ${vcr.copRefrig.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Why 1 Ton of Refrigeration (TR) = 3.517 kW',
          explanation:
            'Defined historically as the latent heat needed to freeze 1 US short ton (2000 lb) of water at 0°C in 24 hours: 211 kJ/min = 3.517 kW.',
          latex: '1\\text{ TR} = 3.517\\text{ kW} = 211\\text{ kJ/min}',
        },
      ]}
      assumptions={[
        {
          title: 'Steady Adiabatic Throttle & Idealized Compressor Compression',
          detail:
            'Uses correlated R-134a saturation enthalpies and Magnus-Tetens moist air humidity.',
          breaksWhen:
            'Pressure drops inside evaporator/condenser coils slightly lower true system COP.',
        },
      ]}
      applications={[
        {
          title: 'HVAC Dehumidification & Cold-Chain Chillers',
          domain: 'Refrigeration & Air Conditioning',
          description:
            'Keeping suction slightly superheated protects compressor valves from liquid slugging while liquid-line subcooling maximizes COP.',
        },
      ]}
      questions={[
        {
          id: 'vcr-q1',
          prompt:
            'GATE NAT: In a VCR cycle, refrigerant leaves the evaporator at h₁ = 392 kJ/kg, leaves the compressor at h₂ = 432 kJ/kg, and leaves the condenser at h₃ = 252 kJ/kg. Compute the cycle COP.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 3.5, toleranceAbs: 0.05 },
          explanation:
            'Because throttling is isenthalpic, h₄ = h₃ = 252 kJ/kg. Thus q_L = 392 − 252 = 140 kJ/kg, w_c = 432 − 392 = 40 kJ/kg, and COP = 140 / 40 = 3.50.',
          scenarioLabel: 'Load AC Evap Preset',
          scenarioParams: { tEvapC: 4, tCondC: 40, subcoolK: 6, superheatK: 4, rhPct: 60 },
        },
      ]}
      references={[
        {
          citation: 'C. P. Arora, Refrigeration and Air Conditioning (GATE Reference)',
          detail: 'Chapters 4 & 16: Vapor-Compression Systems and Psychrometrics.',
        },
      ]}
      validationSummary="Verified h₄ = h₃ throttling invariance, subcooling COP gain, and psychrometric dew point < dry bulb in Vitest."
    />
  );
}
