import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveRankineCycle } from '@/physics/thermo/rankineVcr';

interface RankineParams extends Record<string, number | boolean | string> {
  pBoilerMpa: number;
  pCondKpa: number;
  tMaxC: number;
  etaTurbine: number;
}

const SCHEMA: ParamSchema<RankineParams> = {
  pBoilerMpa: { type: 'number', default: 8.0, min: 1.0, max: 16.0, step: 0.5 },
  pCondKpa: { type: 'number', default: 10, min: 5, max: 60, step: 5 },
  tMaxC: { type: 'number', default: 500, min: 250, max: 620, step: 20 },
  etaTurbine: { type: 'number', default: 0.9, min: 0.72, max: 1.0, step: 0.02 },
};

const PRESETS: ScenarioPreset<RankineParams>[] = [
  {
    id: 'superheated-plant',
    label: 'Superheated Steam Plant (8 MPa, 500°C)',
    params: { pBoilerMpa: 8.0, pCondKpa: 10, tMaxC: 500, etaTurbine: 0.9 },
  },
  {
    id: 'wet-exhaust-risk',
    label: 'High Pressure / Low Superheat (Blade Erosion Risk)',
    params: { pBoilerMpa: 15.0, pCondKpa: 10, tMaxC: 360, etaTurbine: 0.95 },
  },
  {
    id: 'ideal-rankine',
    label: 'Ideal Isentropic Rankine (η_turb = 1.0)',
    params: { pBoilerMpa: 8.0, pCondKpa: 10, tMaxC: 500, etaTurbine: 1.0 },
  },
];

export function RankineCycleExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const rk = useMemo(
    () => solveRankineCycle(params.pBoilerMpa, params.pCondKpa, params.tMaxC, params.etaTurbine),
    [params.etaTurbine, params.pBoilerMpa, params.pCondKpa, params.tMaxC],
  );

  const wetErosion = rk.x4Exit < 0.88;
  const regime = wetErosion
    ? {
        label: `WET TURBINE EROSION ALERT: Exhaust Dryness x₄ = ${(rk.x4Exit * 100).toFixed(1)}% (< 88%)`,
        tone: 'shock' as const,
      }
    : {
        label: `Healthy Rankine Steam Plant: η = ${(rk.etaThermal * 100).toFixed(1)}% (Pump BWR ${(rk.backWorkRatio * 100).toFixed(2)}%)`,
        tone: 'expansion' as const,
      };

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics"
      title="Rankine Vapor Power Cycle & T–s Saturation Dome"
      tagline="Compress liquid instead of gas—slashing pump Back-Work Ratio below 2%—and balance boiler pressure against turbine exhaust moisture x₄."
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
            label="Boiler Pressure"
            symbol="P_boiler"
            value={params.pBoilerMpa}
            min={1.0}
            max={16.0}
            step={0.5}
            unit="MPa"
            precision={1}
            onChange={(v) => setParam('pBoilerMpa', v)}
          />
          <ParameterSlider
            label="Turbine Inlet Temp"
            symbol="T₃"
            value={params.tMaxC}
            min={250}
            max={620}
            step={20}
            unit="°C"
            onChange={(v) => setParam('tMaxC', v)}
          />
          <ParameterSlider
            label="Condenser Pressure"
            symbol="P_cond"
            value={params.pCondKpa}
            min={5}
            max={60}
            step={5}
            unit="kPa"
            onChange={(v) => setParam('pCondKpa', v)}
          />
          <ParameterSlider
            label="Turbine Isentropic Eff."
            symbol="η_T"
            value={params.etaTurbine}
            min={0.72}
            max={1.0}
            step={0.02}
            precision={2}
            onChange={(v) => setParam('etaTurbine', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="4-component Rankine steam power plant loop with enthalpies"
        >
          {[
            {
              x: 105,
              y: 165,
              title: '1–2 Feed Pump',
              val: `w_p = ${rk.wPumpKjKg.toFixed(1)} kJ/kg`,
              color: 'var(--phys-theory)',
            },
            {
              x: 255,
              y: 60,
              title: `Boiler (${params.pBoilerMpa} MPa)`,
              val: `q_in = ${rk.qInKjKg.toFixed(0)} kJ/kg`,
              color: 'var(--phys-shock)',
            },
            {
              x: 465,
              y: 60,
              title: `Turbine (T₃=${rk.tMaxC.toFixed(0)}°C)`,
              val: `w_T = ${rk.wTurbKjKg.toFixed(0)} kJ/kg`,
              color: 'var(--phys-expansion)',
            },
            {
              x: 350,
              y: 165,
              title: `Condenser (${params.pCondKpa} kPa)`,
              val: `x₄ = ${(rk.x4Exit * 100).toFixed(1)}%`,
              color: 'var(--phys-signal)',
            },
          ].map((box, i) => (
            <g key={i}>
              <rect
                x={box.x - 78}
                y={box.y - 24}
                width="156"
                height="48"
                rx="8"
                fill="var(--bg-surface)"
                stroke={box.color}
                strokeWidth="2"
              />
              <text
                x={box.x}
                y={box.y - 4}
                textAnchor="middle"
                fill={box.color}
                fontSize="10"
                fontFamily="monospace"
                fontWeight="700"
              >
                {box.title}
              </text>
              <text
                x={box.x}
                y={box.y + 13}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontFamily="monospace"
              >
                {box.val}
              </text>
            </g>
          ))}

          <line
            x1="145"
            y1="140"
            x2="215"
            y2="86"
            stroke="var(--phys-shock)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-shock)"
          />
          <line
            x1="335"
            y1="60"
            x2="385"
            y2="60"
            stroke="var(--phys-expansion)"
            strokeWidth="2.4"
            markerEnd="url(#arrow-expansion)"
          />
          <line
            x1="435"
            y1="86"
            x2="395"
            y2="140"
            stroke="var(--phys-signal)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-signal)"
          />
          <line
            x1="270"
            y1="165"
            x2="186"
            y2="165"
            stroke="var(--phys-theory)"
            strokeWidth="2.2"
            markerEnd="url(#arrow-theory)"
          />

          <text
            x="300"
            y="216"
            textAnchor="middle"
            fill="var(--phys-expansion)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            Tiny Pump Penalty: w_p / w_T = {(rk.backWorkRatio * 100).toFixed(2)}% (vs ~50% in Air
            Brayton!)
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Rankine Steam Cycle on Temperature–Entropy (T–s) Vapor Saturation Dome"
          xLabel="Specific Entropy s [kJ/(kg·K)]"
          yLabel="Temperature T [°C]"
          series={[
            {
              id: 'dome',
              label: 'Water/Steam Saturation Dome',
              points: rk.satDome.map((p) => ({ x: p.sKjKgK, y: p.tC })),
              color: 'var(--border-strong)',
              dashed: true,
            },
            {
              id: 'cycle',
              label: `Rankine Loop (η = ${(rk.etaThermal * 100).toFixed(1)}%)`,
              points: rk.tsLoop.map((p) => ({ x: p.sKjKgK, y: p.tC })),
              color: 'var(--phys-shock)',
            },
          ]}
          xDomain={[0, 8.8]}
        />
      }
      telemetry={[
        {
          label: 'Thermal Eff.',
          symbol: 'η_th',
          value: `${(rk.etaThermal * 100).toFixed(1)}%`,
          tone: 'expansion',
        },
        {
          label: 'Net Work',
          symbol: 'w_net',
          value: rk.wNetKjKg.toFixed(0),
          unit: 'kJ/kg',
          tone: 'signal',
        },
        {
          label: 'Exit Dryness',
          symbol: 'x₄',
          value: `${(Math.min(1, rk.x4Exit) * 100).toFixed(1)}%`,
          tone: wetErosion ? 'shock' : 'theory',
        },
        {
          label: 'Back-Work Ratio',
          symbol: 'BWR',
          value: `${(rk.backWorkRatio * 100).toFixed(2)}%`,
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Why use steam instead of gas? Because pump work equals <strong>v dP</strong>! Saturated
            liquid specific volume v_f ≈ 0.001 m³/kg is <strong>~1000× smaller</strong> than steam
            vapor, making pump work less than 1% of turbine output.
          </p>
          <p>
            Notice the trade-off on the T–s dome: raising boiler pressure lifts mean heat-addition
            temperature (boosting η), yet shifts the expansion line left—dropping exit quality{' '}
            <strong>x₄ below 88%</strong> unless you <strong>superheat</strong> steam or add reheat!
          </p>
        </>
      }
      equations={[
        {
          title: 'Incompressible Pump Work & Rankine Efficiency',
          symbolicLatex:
            'w_{\\text{pump}} \\approx v_f(P_b - P_c), \\qquad \\eta_{\\text{Rankine}} = \\frac{(h_3 - h_4) - w_{\\text{pump}}}{h_3 - h_2}',
          liveLatex: `w_{\\text{pump}} = ${rk.wPumpKjKg.toFixed(1)}\\text{ kJ/kg}, \\quad w_{\\text{net}} = ${rk.wNetKjKg.toFixed(0)}\\text{ kJ/kg}`,
        },
      ]}
      derivations={[
        {
          title: 'Raising Mean Temperature of Heat Addition T_m1',
          explanation:
            'Rewriting η = 1 − T_cond / T_m1 shows every modification (raising P_boiler, superheating T₃, or regenerative feedwater heating) works simply by raising T_m1.',
          latex:
            '\\eta_{\\text{rev}} = 1 - \\frac{T_{\\text{cond}}}{T_{m1}}, \\qquad T_{m1} = \\frac{q_{\\text{in}}}{s_3 - s_2}',
        },
      ]}
      assumptions={[
        {
          title: 'Interpolated Steam Saturation Properties & Ideal Pump',
          detail:
            'Uses standard saturated liquid/vapor steam tables (5 kPa–16 MPa) and steady adiabatic turbine.',
          breaksWhen:
            'Supercritical boilers (> 22.06 MPa) bypass boiling cleanly above the critical dome.',
        },
      ]}
      applications={[
        {
          title: 'Thermal Power Plants & Combined-Cycle Bottoming',
          domain: 'Power Generation',
          description:
            'Coal, nuclear, and CCGT steam turbines use superheating + reheat + 6–8 regenerative feedwater heaters to keep x₄ > 90% and push η past 42%.',
        },
      ]}
      questions={[
        {
          id: 'rk-q1',
          prompt:
            'GATE NAT: Saturated water (v_f = 0.001 m³/kg) enters a feed pump at 10 kPa and is pumped to 8 MPa (8000 kPa). Estimate ideal pump work w_pump in kJ/kg.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 7.99, toleranceAbs: 0.25, unit: 'kJ/kg' },
          explanation:
            'w_pump = v_f (P_2 − P_1) = 0.001 × (8000 − 10) = 7.99 kJ/kg (tiny compared to ~1200 kJ/kg turbine work!).',
          scenarioLabel: 'Load 8 MPa Steam Plant',
          scenarioParams: { pBoilerMpa: 8.0, pCondKpa: 10, tMaxC: 500, etaTurbine: 0.9 },
        },
      ]}
      references={[
        {
          citation: 'Yunus A. Çengel & Michael A. Boles; P. K. Nag, Power Plant Engineering',
          detail: 'Chapter 10: Vapor and Combined Power Cycles (Rankine, Reheat, Regeneration).',
        },
      ]}
      validationSummary="Verified Rankine pump BWR < 2%, steam dome saturation interpolation, and Carnot bound in Vitest."
    />
  );
}
