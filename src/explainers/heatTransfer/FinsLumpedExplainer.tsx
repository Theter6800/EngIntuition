import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveFinsAndLumped, type FinTipCondition } from '@/physics/heatTransfer/finsAndLumped';

interface FinParams extends Record<string, number | boolean | string> {
  tipCondition: FinTipCondition;
  lengthMm: number;
  thicknessMm: number;
  kFinWmK: number;
  hConvWm2K: number;
  plotMode: 'finProfile' | 'lumped';
}

const SCHEMA: ParamSchema<FinParams> = {
  tipCondition: {
    type: 'string',
    default: 'insulated',
    options: ['insulated', 'convective', 'infinite'],
  },
  lengthMm: { type: 'number', default: 75, min: 15, max: 180, step: 5 },
  thicknessMm: { type: 'number', default: 4, min: 1.5, max: 14, step: 0.5 },
  kFinWmK: { type: 'number', default: 200, min: 15, max: 400, step: 15 },
  hConvWm2K: { type: 'number', default: 30, min: 5, max: 180, step: 5 },
  plotMode: { type: 'string', default: 'finProfile', options: ['finProfile', 'lumped'] },
};

const PRESETS: ScenarioPreset<FinParams>[] = [
  {
    id: 'aluminum-heatsink',
    label: 'Aluminum Heat Sink (k = 200, High ε_f)',
    params: {
      tipCondition: 'insulated',
      lengthMm: 75,
      thicknessMm: 4,
      kFinWmK: 200,
      hConvWm2K: 30,
    },
  },
  {
    id: 'steel-high-biot',
    label: 'Steel Pin + High h (Bi > 0.1 Lumped Fails)',
    params: {
      tipCondition: 'convective',
      lengthMm: 90,
      thicknessMm: 10,
      kFinWmK: 45,
      hConvWm2K: 150,
    },
  },
  {
    id: 'long-copper',
    label: 'Very Long Copper Fin (mL > 3)',
    params: {
      tipCondition: 'infinite',
      lengthMm: 160,
      thicknessMm: 3,
      kFinWmK: 390,
      hConvWm2K: 60,
    },
  },
];

export function FinsLumpedExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const fin = useMemo(
    () =>
      solveFinsAndLumped(
        params.tipCondition,
        params.lengthMm,
        params.thicknessMm,
        params.kFinWmK,
        params.hConvWm2K,
        140,
        25,
      ),
    [params.hConvWm2K, params.kFinWmK, params.lengthMm, params.thicknessMm, params.tipCondition],
  );

  // Fin SVG bar from x = 80 to x = 80 + lengthPx
  const lengthPx = 180 + (params.lengthMm / 180) * 230;
  const thickPx = 14 + params.thicknessMm * 2.2;

  const regime =
    fin.finEffectiveness < 2.0
      ? {
          label: `Poor Fin Justifiability (ε_f = ${fin.finEffectiveness.toFixed(1)} < 2 — High h or Low k!)`,
          tone: 'shock' as const,
        }
      : fin.isLumpedValid
        ? {
            label: `Effective Fin (ε_f = ${fin.finEffectiveness.toFixed(1)}) & Lumped Capacitance Valid (Bi = ${fin.biotNumber.toFixed(3)} ≤ 0.1)`,
            tone: 'expansion' as const,
          }
        : {
            label: `Internal Conduction Gradients Matter (Bi = ${fin.biotNumber.toFixed(3)} > 0.1 — Lumped Approx. Breaks)`,
            tone: 'critical' as const,
          };

  return (
    <ExplainerShell
      subjectId="heat-transfer"
      subjectTitle="Heat Transfer"
      title="Extended Surfaces (Fins) & Lumped Capacitance (Biot Number)"
      tagline="Watch base temperature decay along a cooling fin T(x)—and see when high conductivity vs. low convection justifies both fins (ε_f ≫ 2) and uniform lumped cooling (Bi < 0.1)."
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
            label="Fin Tip Boundary"
            value={params.tipCondition}
            options={[
              { value: 'insulated', label: 'Insulated Tip' },
              { value: 'convective', label: 'Convective Tip' },
              { value: 'infinite', label: 'Infinite (mL≫1)' },
            ]}
            onChange={(v) => setParam('tipCondition', v)}
          />
          <ParameterSlider
            label="Fin Length"
            symbol="L"
            value={params.lengthMm}
            min={15}
            max={180}
            step={5}
            unit="mm"
            onChange={(v) => setParam('lengthMm', v)}
          />
          <ParameterSlider
            label="Fin Thickness"
            symbol="t"
            value={params.thicknessMm}
            min={1.5}
            max={14}
            step={0.5}
            unit="mm"
            precision={1}
            onChange={(v) => setParam('thicknessMm', v)}
          />
          <ParameterSlider
            label="Thermal Conductivity"
            symbol="k"
            value={params.kFinWmK}
            min={15}
            max={400}
            step={15}
            unit="W/m·K"
            onChange={(v) => setParam('kFinWmK', v)}
          />
          <ParameterSlider
            label="Convection Coefficient"
            symbol="h"
            value={params.hConvWm2K}
            min={5}
            max={180}
            step={5}
            unit="W/m²·K"
            onChange={(v) => setParam('hConvWm2K', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'finProfile', label: 'Steady Fin T(x)' },
              { value: 'lumped', label: 'Transient T(t) [Bi]' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 235"
          ariaLabel="Heated base wall and cooling fin temperature gradient"
        >
          <defs>
            <linearGradient id="fin-heat-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--phys-shock)" stopOpacity="0.88" />
              <stop
                offset="100%"
                stopColor="var(--phys-signal)"
                stopOpacity={Math.max(0.2, 1 - fin.tTipC / 140)}
              />
            </linearGradient>
          </defs>

          {/* Base Wall */}
          <rect
            x="42"
            y="45"
            width="38"
            height="145"
            rx="4"
            fill="var(--phys-shock)"
            fillOpacity="0.82"
            stroke="var(--text-primary)"
            strokeWidth="1.5"
          />
          <text
            x="61"
            y="122"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            140°C
          </text>

          {/* Extended Fin */}
          <rect
            x="80"
            y={117 - thickPx / 2}
            width={lengthPx}
            height={thickPx}
            rx="3"
            fill="url(#fin-heat-grad)"
            stroke="var(--text-primary)"
            strokeWidth="1.6"
          />
          <text
            x={85 + lengthPx}
            y="121"
            fill="var(--phys-signal)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            T_tip = {fin.tTipC.toFixed(1)}°C
          </text>

          {/* Convective arrows from top/bottom faces */}
          {[0.2, 0.45, 0.7, 0.92].map((f) => {
            const ax = 80 + f * lengthPx;
            return (
              <g key={f}>
                <line
                  x1={ax}
                  y1={115 - thickPx / 2}
                  x2={ax}
                  y2={82 - thickPx / 2}
                  stroke="var(--phys-expansion)"
                  strokeWidth="1.6"
                  markerEnd="url(#arrow-expansion)"
                />
                <line
                  x1={ax}
                  y1={120 + thickPx / 2}
                  x2={ax}
                  y2={152 + thickPx / 2}
                  stroke="var(--phys-expansion)"
                  strokeWidth="1.6"
                  markerEnd="url(#arrow-expansion)"
                />
              </g>
            );
          })}

          <text
            x="18"
            y="24"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            mL = {fin.mL.toFixed(2)} • η_fin = {(fin.finEfficiency * 100).toFixed(1)}% • ε_fin ={' '}
            {fin.finEffectiveness.toFixed(1)} • Bi = {fin.biotNumber.toFixed(3)}
          </text>
          <text
            x="300"
            y="216"
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10"
            fontFamily="monospace"
          >
            q̇_fin = {fin.finHeatW.toFixed(2)} W • Ambient T∞ = 25°C
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'finProfile' ? (
          <Plot2D
            title="Steady Temperature Distribution T(x) Along Fin Length"
            xLabel="Distance from Base x [mm]"
            yLabel="Fin Temperature T [°C]"
            series={[
              {
                id: 't-x',
                label: `T(x) (${params.tipCondition})`,
                points: fin.finProfile.map((p) => ({ x: p.xMm, y: p.tempC })),
                color: 'var(--phys-shock)',
              },
            ]}
            referenceLines={[
              { axis: 'y', value: 25, label: 'T∞ = 25°C', color: 'var(--phys-signal)' },
            ]}
            xDomain={[0, params.lengthMm]}
          />
        ) : (
          <Plot2D
            title={`Lumped Capacitance Cooling T(t) (τ = ${fin.timeConstantS.toFixed(1)} s, Bi = ${fin.biotNumber.toFixed(3)})`}
            xLabel="Cooling Time t [s]"
            yLabel="Temperature T [°C]"
            series={[
              {
                id: 't-time',
                label: 'Exponential Decay θ/θ_i = e^(−t/τ)',
                points: fin.lumpedHistory.map((p) => ({ x: p.timeS, y: p.tempC })),
                color: 'var(--phys-signal)',
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: fin.timeConstantS,
                label: 'τ = ρVc/(hA)',
                color: 'var(--phys-critical)',
              },
            ]}
          />
        )
      }
      telemetry={[
        {
          label: 'Fin Efficiency',
          symbol: 'η_f',
          value: `${(fin.finEfficiency * 100).toFixed(1)}%`,
          tone: 'expansion',
        },
        {
          label: 'Effectiveness',
          symbol: 'ε_f',
          value: fin.finEffectiveness.toFixed(1),
          tone: fin.finEffectiveness >= 2 ? 'signal' : 'shock',
        },
        {
          label: 'Biot Number',
          symbol: 'Bi',
          value: fin.biotNumber.toFixed(3),
          tone: fin.isLumpedValid ? 'theory' : 'critical',
        },
        {
          label: 'Fin Heat Loss',
          symbol: 'q̇_f',
          value: fin.finHeatW.toFixed(2),
          unit: 'W',
          tone: 'expansion',
        },
      ]}
      intuition={
        <>
          <p>
            Fins work well only when heat conducts rapidly down the metal compared to convection off
            the skin (high <strong>k</strong>, thin cross-section, low <strong>h</strong> — so{' '}
            <strong>Biot number Bi = R_cond / R_conv ≪ 1</strong>!). That is why air-cooled
            motorcycles need aluminum fins while water-cooled jackets rarely benefit from them.
          </p>
          <p>
            In transient cooling, that exact same ratio <strong>Bi = h L_c / k ≤ 0.1</strong> tells
            you when internal conduction resistance is negligible so temperature stays nearly
            uniform inside the body and drops purely as an exponential <strong>e^(−t/τ)</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Insulated-Tip Fin Efficiency & Biot Lumped Capacitance Criterion',
          symbolicLatex:
            'm = \\sqrt{\\frac{h P}{k A_c}}, \\qquad \\eta_{\\text{ins}} = \\frac{\\tanh(mL)}{mL}, \\qquad \\text{Bi} = \\frac{h L_c}{k} \\le 0.1',
          liveLatex: `mL = ${fin.mL.toFixed(2)}, \\quad \\eta_f = ${(fin.finEfficiency * 100).toFixed(1)}\\%, \\quad \\text{Bi} = ${fin.biotNumber.toFixed(3)}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Adding Fin Length Has Diminishing Returns Past mL ≈ 2.65',
          explanation:
            'Because tanh(mL) saturates rapidly (tanh(2.65) ≈ 0.99), making a fin longer than 2.65/m barely increases heat transfer while cutting fin efficiency.',
          latex:
            'q_{\\text{ins}} = \\sqrt{hPkA_c}\\,\\theta_b\\,\\tanh(mL) \\xrightarrow{mL > 2.65} q_{\\infty}',
        },
      ]}
      assumptions={[
        {
          title: '1D Transverse-Isothermal Fin & Constant h',
          detail: 'Valid whenever transverse Biot number h(t/2)/k ≪ 1 across fin thickness.',
          breaksWhen:
            'Dense fin arrays trap viscous boundary layers, choking air velocity and reducing actual h.',
        },
      ]}
      applications={[
        {
          title: 'CPU Heat Sinks & Quenching Metallurgy',
          domain: 'Electronics Cooling & Heat Treatment',
          description:
            'Thin high-k aluminum/copper fins stay below Bi ≪ 0.1 while radiating away concentrated microprocessor watts.',
        },
      ]}
      questions={[
        {
          id: 'fl-q1',
          prompt:
            'GATE NAT: An insulated-tip fin has parameter mL = 1.0. Compute its fin efficiency η_f in percent (%) using tanh(1.0) = 0.7616.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 76.16, tolerancePct: 1.5, unit: '%' },
          explanation: 'η_f = tanh(mL) / (mL) = tanh(1.0) / 1.0 = 0.7616 = 76.16%.',
          scenarioLabel: 'Load Aluminum Heat Sink',
          scenarioParams: {
            tipCondition: 'insulated',
            lengthMm: 75,
            thicknessMm: 4,
            kFinWmK: 200,
            hConvWm2K: 30,
          },
        },
      ]}
      references={[
        {
          citation: 'F. P. Incropera & D. P. DeWitt, Fundamentals of Heat and Mass Transfer',
          detail: 'Chapters 3 & 5: Heat Transfer from Extended Surfaces & Lumped Capacitance.',
        },
      ]}
      validationSummary="Verified insulated-tip tanh(mL)/mL efficiency, Biot criterion Bi ≤ 0.1, and lumped time constant in Vitest."
    />
  );
}
