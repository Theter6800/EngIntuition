import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveCompressor, type CompressorType } from '@/physics/thermo/compressors';

interface CompressorParams extends Record<string, number | boolean | string> {
  compressorType: string;
  plotMode: string;
  p1Kpa: number;
  pressureRatio: number;
  t1K: number;
  polytropicN: number;
  clearancePct: number;
  isentropicEffDynamic: number;
}

const SCHEMA: ParamSchema<CompressorParams> = {
  compressorType: {
    type: 'string',
    default: 'reciprocating-single',
    options: [
      'reciprocating-single',
      'reciprocating-two-stage',
      'roots-blower',
      'vane-blower',
      'centrifugal-dynamic',
    ],
  },
  plotMode: { type: 'string', default: 'pv', options: ['pv', 'clearance', 'compare'] },
  p1Kpa: { type: 'number', default: 100, min: 60, max: 180, step: 5 },
  pressureRatio: { type: 'number', default: 6.0, min: 1.5, max: 12.0, step: 0.5 },
  t1K: { type: 'number', default: 300, min: 260, max: 350, step: 5 },
  polytropicN: { type: 'number', default: 1.3, min: 1.0, max: 1.4, step: 0.02 },
  clearancePct: { type: 'number', default: 6, min: 0, max: 15, step: 1 },
  isentropicEffDynamic: { type: 'number', default: 0.82, min: 0.65, max: 0.94, step: 0.02 },
};

const PRESETS: ScenarioPreset<CompressorParams>[] = [
  {
    id: 'recip-clearance-demo',
    label: 'Reciprocating w/ Clearance (r_p=6, c=6%)',
    params: {
      compressorType: 'reciprocating-single',
      plotMode: 'pv',
      p1Kpa: 100,
      pressureRatio: 6,
      t1K: 300,
      polytropicN: 1.3,
      clearancePct: 6,
    },
  },
  {
    id: 'clearance-invariance',
    label: 'High Clearance Sweep (η_v drops, w constant)',
    params: {
      compressorType: 'reciprocating-single',
      plotMode: 'clearance',
      p1Kpa: 100,
      pressureRatio: 6,
      t1K: 300,
      polytropicN: 1.3,
      clearancePct: 12,
    },
  },
  {
    id: 'two-stage-intercool',
    label: '2-Stage Intercooled (r_p=9, Pi=√P₁P₂)',
    params: {
      compressorType: 'reciprocating-two-stage',
      plotMode: 'pv',
      p1Kpa: 100,
      pressureRatio: 9,
      t1K: 300,
      polytropicN: 1.3,
      clearancePct: 5,
    },
  },
  {
    id: 'roots-blower-demo',
    label: 'Roots Blower Backflow (r_p=3)',
    params: {
      compressorType: 'roots-blower',
      plotMode: 'pv',
      p1Kpa: 100,
      pressureRatio: 3,
      t1K: 300,
    },
  },
  {
    id: 'all-types-compare',
    label: 'Compare All 5 ATD Compressors',
    params: {
      compressorType: 'vane-blower',
      plotMode: 'compare',
      p1Kpa: 100,
      pressureRatio: 4,
      t1K: 300,
      polytropicN: 1.3,
    },
  },
];

const TYPE_LABELS: Record<CompressorType, string> = {
  'reciprocating-single': '1-Stage Reciprocating',
  'reciprocating-two-stage': '2-Stage Reciprocating (Intercooled)',
  'roots-blower': 'Roots Blower (2-Lobe Rotary)',
  'vane-blower': 'Sliding Vane Compressor',
  'centrifugal-dynamic': 'Centrifugal / Axial Dynamic',
};

export function CompressorsAtdExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const compType = params.compressorType as CompressorType;
  const isRecip = compType.startsWith('reciprocating');

  const res = useMemo(
    () =>
      solveCompressor(
        compType,
        params.p1Kpa,
        params.pressureRatio,
        params.t1K,
        params.polytropicN,
        params.clearancePct,
        2.0,
        params.isentropicEffDynamic,
      ),
    [
      compType,
      params.p1Kpa,
      params.pressureRatio,
      params.t1K,
      params.polytropicN,
      params.clearancePct,
      params.isentropicEffDynamic,
    ],
  );

  const pvSeries = useMemo(() => res.pvLoop.map((p) => ({ x: p.vRatio, y: p.pKpa })), [res.pvLoop]);
  const pvZeroRefSeries = useMemo(
    () => res.zeroClearancePvLoop.map((p) => ({ x: p.vRatio, y: p.pKpa })),
    [res.zeroClearancePvLoop],
  );

  // Normalized clearance sweep (% of c=0 baseline) so eta_v, W_cycle, and specific work w share % scale cleanly
  const baseWorkCycle0 = res.clearanceSweep[0]?.indicatedWorkCycleJ || 1;
  const baseSpecWork0 = res.clearanceSweep[0]?.specificWorkKjKg || 1;

  const sweepEtaSeries = useMemo(
    () => res.clearanceSweep.map((p) => ({ x: p.clearancePct, y: p.etaVPct })),
    [res.clearanceSweep],
  );
  const sweepCycleWorkSeries = useMemo(
    () =>
      res.clearanceSweep.map((p) => ({
        x: p.clearancePct,
        y: (p.indicatedWorkCycleJ / baseWorkCycle0) * 100,
      })),
    [res.clearanceSweep, baseWorkCycle0],
  );
  const sweepSpecWorkSeries = useMemo(
    () =>
      res.clearanceSweep.map((p) => ({
        x: p.clearancePct,
        y: (p.specificWorkKjKg / baseSpecWork0) * 100,
      })),
    [res.clearanceSweep, baseSpecWork0],
  );

  const rpRootsSeries = useMemo(
    () => res.rpWorkComparison.map((p) => ({ x: p.rp, y: p.rootsKjKg })),
    [res.rpWorkComparison],
  );
  const rpVaneSeries = useMemo(
    () => res.rpWorkComparison.map((p) => ({ x: p.rp, y: p.vaneKjKg })),
    [res.rpWorkComparison],
  );
  const rpSingleSeries = useMemo(
    () => res.rpWorkComparison.map((p) => ({ x: p.rp, y: p.singlePolyKjKg })),
    [res.rpWorkComparison],
  );
  const rpTwoStageSeries = useMemo(
    () => res.rpWorkComparison.map((p) => ({ x: p.rp, y: p.twoStageKjKg })),
    [res.rpWorkComparison],
  );
  const rpIsoSeries = useMemo(
    () => res.rpWorkComparison.map((p) => ({ x: p.rp, y: p.isothermalKjKg })),
    [res.rpWorkComparison],
  );

  // Dynamic geometry for cylinder clearance pocket
  const cylX = 56;
  const cylY = 66;
  const cylTotalW = 248;
  const cylH = 96;
  const clearFracVisual = (params.clearancePct / 15) * 0.24 + 0.03; // clear visual pocket at left TDC head
  const clearW = isRecip ? cylTotalW * clearFracVisual : 0;
  const sweptW = cylTotalW - clearW;
  const etaVFrac = (res.volumetricEfficiencyPct ?? 100) / 100;
  const effectiveAspiratedW = sweptW * etaVFrac;

  const regimeLabel =
    compType === 'reciprocating-single'
      ? `η_v = ${res.volumetricEfficiencyPct?.toFixed(1)}% • w = ${res.specificWorkKjKg.toFixed(1)} kJ/kg`
      : compType === 'reciprocating-two-stage'
        ? `Pi = ${res.intermediatePressureKpa?.toFixed(0)} kPa • w = ${res.specificWorkKjKg.toFixed(1)} kJ/kg`
        : `${res.efficiencyName} = ${res.efficiencyPct.toFixed(1)}% • w = ${res.specificWorkKjKg.toFixed(1)} kJ/kg`;

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics (ATD)"
      title="ATD Air Compressors: Reciprocating, Intercooled, Roots, Vane & Dynamic"
      tagline="Contrast positive-displacement clearance re-expansion, intercooling work savings, Roots backflow irreversibility, and steady-flow rotodynamic compression."
      regime={{
        label: `${TYPE_LABELS[compType]} • ${regimeLabel}`,
        tone:
          compType === 'roots-blower'
            ? 'shock'
            : compType === 'reciprocating-two-stage'
              ? 'expansion'
              : 'signal',
      }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <>
          <SegmentedControl
            label="Compressor Type"
            value={params.compressorType}
            options={[
              { value: 'reciprocating-single', label: '1-Stg Recip' },
              { value: 'reciprocating-two-stage', label: '2-Stg Interc.' },
              { value: 'roots-blower', label: 'Roots' },
              { value: 'vane-blower', label: 'Vane' },
              { value: 'centrifugal-dynamic', label: 'Centrifugal' },
            ]}
            onChange={(v) => setParam('compressorType', v)}
          />
          <SegmentedControl
            label="Diagnostic Plot"
            value={params.plotMode}
            options={[
              { value: 'pv', label: 'P–V Indicator' },
              { value: 'clearance', label: 'Clearance Sweep' },
              { value: 'compare', label: 'All 5 vs r_p' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Pressure Ratio"
            symbol="r_p = P₂/P₁"
            value={params.pressureRatio}
            min={1.5}
            max={12.0}
            step={0.5}
            precision={1}
            description={`Suction P₁ = ${res.p1Kpa.toFixed(0)} kPa → Delivery P₂ = ${res.p2Kpa.toFixed(0)} kPa`}
            onChange={(v) => setParam('pressureRatio', v)}
          />
          <ParameterSlider
            label="Suction Pressure"
            symbol="P₁"
            value={params.p1Kpa}
            min={60}
            max={180}
            step={5}
            unit="kPa"
            precision={0}
            onChange={(v) => setParam('p1Kpa', v)}
          />
          <ParameterSlider
            label="Inlet Temperature"
            symbol="T₁"
            value={params.t1K}
            min={260}
            max={350}
            step={5}
            unit="K"
            precision={0}
            onChange={(v) => setParam('t1K', v)}
          />
          {isRecip && (
            <>
              <ParameterSlider
                label="Clearance Ratio"
                symbol="c = V_c / V_s"
                value={params.clearancePct}
                min={0}
                max={15}
                step={1}
                unit="%"
                precision={0}
                description={`η_v = ${res.volumetricEfficiencyPct?.toFixed(1)}% | Specific work w = ${res.specificWorkKjKg.toFixed(1)} kJ/kg (independent of c!)`}
                onChange={(v) => setParam('clearancePct', v)}
              />
              <ParameterSlider
                label="Polytropic Index"
                symbol="n"
                value={params.polytropicN}
                min={1.0}
                max={1.4}
                step={0.02}
                precision={2}
                description="n = 1.00 (isothermal cooling) to n = 1.40 (reversible adiabatic)"
                onChange={(v) => setParam('polytropicN', v)}
              />
            </>
          )}
          {compType === 'centrifugal-dynamic' && (
            <ParameterSlider
              label="Isentropic Efficiency"
              symbol="η_c"
              value={params.isentropicEffDynamic}
              min={0.65}
              max={0.94}
              step={0.02}
              precision={2}
              onChange={(v) => setParam('isentropicEffDynamic', v)}
            />
          )}
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage
            viewBox="0 0 600 246"
            ariaLabel="ATD compressor physical mechanism and clearance versus work readout"
          >
            {/* Left Schematic depending on Compressor Architecture */}
            {isRecip && (
              <>
                <text
                  x="48"
                  y="28"
                  fill="var(--text-primary)"
                  fontSize="11.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {compType === 'reciprocating-two-stage'
                    ? `LP Stage + Intercooler (P_i = ${res.intermediatePressureKpa?.toFixed(0)} kPa) + HP Stage`
                    : `Reciprocating Cylinder (Clearance c = ${params.clearancePct}% of V_s)`}
                </text>
                <text
                  x="48"
                  y="44"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  Trapped high-P₂ gas in V_c expands from V₃ → V₄ before fresh air enters!
                </text>

                {/* Cylinder walls */}
                <rect
                  x={cylX}
                  y={cylY}
                  width={cylTotalW}
                  height={cylH}
                  rx="4"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2.5"
                />

                {/* Clearance pocket Vc */}
                <rect
                  x={cylX}
                  y={cylY}
                  width={clearW}
                  height={cylH}
                  fill="var(--phys-shock)"
                  fillOpacity="0.28"
                  stroke="var(--phys-shock)"
                  strokeWidth="1.5"
                />
                <text
                  x={cylX + clearW / 2}
                  y={cylY + cylH / 2 + 4}
                  textAnchor="middle"
                  fill="var(--phys-shock)"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  V_c
                </text>

                {/* Re-expansion dead zone eaten out of swept volume */}
                <rect
                  x={cylX + clearW}
                  y={cylY}
                  width={Math.max(0, sweptW - effectiveAspiratedW)}
                  height={cylH}
                  fill="var(--phys-critical)"
                  fillOpacity="0.16"
                />
                {/* Effective aspirated volume (V1 - V4) */}
                <rect
                  x={cylX + clearW + Math.max(0, sweptW - effectiveAspiratedW)}
                  y={cylY}
                  width={effectiveAspiratedW}
                  height={cylH}
                  fill="var(--phys-expansion)"
                  fillOpacity="0.18"
                />

                {/* Piston head at BDC */}
                <rect
                  x={cylX + cylTotalW - 14}
                  y={cylY + 2}
                  width="14"
                  height={cylH - 4}
                  fill="var(--border-strong)"
                />
                {/* Connecting rod */}
                <line
                  x1={cylX + cylTotalW}
                  y1={cylY + cylH / 2}
                  x2={cylX + cylTotalW + 46}
                  y2={cylY + cylH / 2}
                  stroke="var(--text-secondary)"
                  strokeWidth="4"
                />
                <circle
                  cx={cylX + cylTotalW + 52}
                  cy={cylY + cylH / 2}
                  r="14"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                />

                {/* Dimension callouts below cylinder */}
                <line
                  x1={cylX + clearW + Math.max(0, sweptW - effectiveAspiratedW)}
                  y1={cylY + cylH + 14}
                  x2={cylX + cylTotalW - 14}
                  y2={cylY + cylH + 14}
                  stroke="var(--phys-expansion)"
                  strokeWidth="2.5"
                />
                <text
                  x={cylX + clearW + (sweptW - effectiveAspiratedW / 2)}
                  y={cylY + cylH + 30}
                  textAnchor="middle"
                  fill="var(--phys-expansion)"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Effective Intake = {res.volumetricEfficiencyPct?.toFixed(1)}% of V_s
                </text>
                {compType === 'reciprocating-two-stage' && (
                  <rect
                    x="48"
                    y="204"
                    width="304"
                    height="24"
                    rx="4"
                    fill="var(--bg-elevated)"
                    stroke="var(--phys-theory)"
                    strokeWidth="1.5"
                  />
                )}
                {compType === 'reciprocating-two-stage' && (
                  <text
                    x="200"
                    y="220"
                    textAnchor="middle"
                    fill="var(--phys-theory)"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="600"
                  >
                    Intercooler drops T → T₁ ({res.t1K.toFixed(0)} K), saving{' '}
                    {(res.singleStagePolyWorkKjKg - res.specificWorkKjKg).toFixed(1)} kJ/kg
                  </text>
                )}
              </>
            )}

            {compType === 'roots-blower' && (
              <>
                <text
                  x="48"
                  y="28"
                  fill="var(--text-primary)"
                  fontSize="11.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Roots 2-Lobe Rotary Blower (External Compression Only)
                </text>
                <text
                  x="48"
                  y="44"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  Pocket carried at P₁ meets sudden P₂ backflow at discharge port
                </text>
                {/* Casing */}
                <rect
                  x="76"
                  y="66"
                  width="210"
                  height="120"
                  rx="55"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2.5"
                />
                {/* Two figure-8 rotors */}
                <ellipse
                  cx="146"
                  cy="126"
                  rx="44"
                  ry="22"
                  transform="rotate(35 146 126)"
                  fill="var(--phys-signal)"
                  fillOpacity="0.28"
                  stroke="var(--phys-signal)"
                  strokeWidth="2"
                />
                <ellipse
                  cx="216"
                  cy="126"
                  rx="44"
                  ry="22"
                  transform="rotate(-55 216 126)"
                  fill="var(--phys-theory)"
                  fillOpacity="0.28"
                  stroke="var(--phys-theory)"
                  strokeWidth="2"
                />
                <text
                  x="181"
                  y="208"
                  textAnchor="middle"
                  fill="var(--phys-shock)"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Irreversible P₂ → P₁ backflow → w = v₁(P₂ − P₁)
                </text>
              </>
            )}

            {compType === 'vane-blower' && (
              <>
                <text
                  x="48"
                  y="28"
                  fill="var(--text-primary)"
                  fontSize="11.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Sliding Vane Compressor (Mixed Internal + Backflow)
                </text>
                <text
                  x="48"
                  y="44"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  Eccentric rotor shrinks cell volume internally before port opening
                </text>
                <circle
                  cx="180"
                  cy="126"
                  r="62"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="196"
                  cy="132"
                  r="36"
                  fill="var(--phys-theory)"
                  fillOpacity="0.22"
                  stroke="var(--phys-theory)"
                  strokeWidth="2"
                />
                {[0, 60, 120, 180, 240, 300].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  return (
                    <line
                      key={deg}
                      x1={196 + Math.cos(rad) * 20}
                      y1={132 + Math.sin(rad) * 20}
                      x2={180 + Math.cos(rad) * 60}
                      y2={126 + Math.sin(rad) * 60}
                      stroke="var(--phys-signal)"
                      strokeWidth="2.5"
                    />
                  );
                })}
                <text
                  x="180"
                  y="210"
                  textAnchor="middle"
                  fill="var(--phys-expansion)"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Partial internal compression cuts backflow shock below Roots
                </text>
              </>
            )}

            {compType === 'centrifugal-dynamic' && (
              <>
                <text
                  x="48"
                  y="28"
                  fill="var(--text-primary)"
                  fontSize="11.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  Centrifugal / Axial Dynamic Compressor (Steady Flow)
                </text>
                <text
                  x="48"
                  y="44"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  Kinetic energy added by impeller is converted to ΔP in diffuser
                </text>
                <circle
                  cx="180"
                  cy="126"
                  r="64"
                  fill="var(--bg-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="180"
                  cy="126"
                  r="42"
                  fill="var(--phys-expansion)"
                  fillOpacity="0.18"
                  stroke="var(--phys-expansion)"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  return (
                    <line
                      key={deg}
                      x1={180 + Math.cos(rad) * 14}
                      y1={126 + Math.sin(rad) * 14}
                      x2={180 + Math.cos(rad + 0.35) * 42}
                      y2={126 + Math.sin(rad + 0.35) * 42}
                      stroke="var(--phys-signal)"
                      strokeWidth="2.5"
                    />
                  );
                })}
                <circle
                  cx="180"
                  cy="126"
                  r="14"
                  fill="var(--bg-surface)"
                  stroke="var(--text-primary)"
                  strokeWidth="2"
                />
                <text
                  x="180"
                  y="210"
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  No clearance re-expansion • SFEE w = Δh₀ / η_c
                </text>
              </>
            )}

            {/* Right Card: GATE ATD Key Insight & Live Metrics */}
            <rect
              x="368"
              y="18"
              width="218"
              height="210"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="380"
              y="38"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              ATD Energy & Clearance Check
            </text>

            <text x="380" y="62" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Specific Work w:
            </text>
            <text
              x="574"
              y="62"
              textAnchor="end"
              fill="var(--phys-signal)"
              fontSize="11.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.specificWorkKjKg.toFixed(1)} kJ/kg
            </text>

            <text x="380" y="82" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Isothermal Ideal w_min:
            </text>
            <text
              x="574"
              y="82"
              textAnchor="end"
              fill="var(--phys-expansion)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              {res.isothermalWorkKjKg.toFixed(1)} kJ/kg
            </text>

            <text x="380" y="102" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Volumetric Eff. η_v:
            </text>
            <text
              x="574"
              y="102"
              textAnchor="end"
              fill="var(--phys-shock)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.volumetricEfficiencyPct !== null
                ? `${res.volumetricEfficiencyPct.toFixed(1)}%`
                : 'Continuous'}
            </text>

            <text x="380" y="122" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Delivery Temp T₂:
            </text>
            <text
              x="574"
              y="122"
              textAnchor="end"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              {res.deliveryTempK.toFixed(1)} K ({(res.deliveryTempK - 273.15).toFixed(0)} °C)
            </text>

            <rect
              x="380"
              y="140"
              width="194"
              height="74"
              rx="6"
              fill="var(--bg-surface)"
              stroke="var(--border-subtle)"
            />
            <text
              x="388"
              y="156"
              fill="var(--phys-expansion)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Why Clearance ≠ Extra kJ/kg:
            </text>
            <text x="388" y="172" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
              Re-expansion 3→4 returns the
            </text>
            <text x="388" y="186" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
              clearance compression work. Only
            </text>
            <text
              x="388"
              y="200"
              fill="var(--text-primary)"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="600"
            >
              η_v &amp; mass/rev drop!
            </text>
          </SvgStage>

          {/* All 5 ATD Compressors Live Comparison Matrix */}
          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-primary)' }}
              >
                ATD Compressor Type Comparison (r_p = {res.pressureRatio.toFixed(1)}, P₁ ={' '}
                {res.p1Kpa.toFixed(0)} kPa → P₂ = {res.p2Kpa.toFixed(0)} kPa)
              </h3>
              <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {res.clearanceSensitivityNote}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] border-collapse font-mono text-xs">
                <thead>
                  <tr
                    className="border-b text-left text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <th className="py-1.5 pr-3">Compressor</th>
                    <th className="py-1.5 pr-3">Category</th>
                    <th className="py-1.5 pr-3">Compression Process</th>
                    <th className="py-1.5 pr-3">Specific Work w</th>
                    <th className="py-1.5 pr-3">Efficiency</th>
                    <th className="py-1.5 pr-3">T₂</th>
                    <th className="py-1.5">Notes / η_v</th>
                  </tr>
                </thead>
                <tbody>
                  {res.allTypesTable.map((row) => {
                    const isActive = row.type === compType;
                    return (
                      <tr
                        key={row.type}
                        className="border-b last:border-b-0"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: isActive ? 'var(--bg-surface)' : undefined,
                        }}
                      >
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: isActive ? 'var(--phys-signal)' : 'var(--text-primary)' }}
                        >
                          {row.label}
                        </td>
                        <td
                          className="py-2 pr-3 text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {row.category}
                        </td>
                        <td
                          className="py-2 pr-3 text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {row.workProcess}
                        </td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: 'var(--phys-expansion)' }}
                        >
                          {row.specificWorkKjKg.toFixed(1)} kJ/kg
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-primary)' }}>
                          {row.efficiencyName}: {row.efficiencyPct.toFixed(1)}%
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {row.deliveryTempK.toFixed(0)} K
                        </td>
                        <td className="py-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {row.volumetricNote}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }
      secondaryViz={
        params.plotMode === 'pv' ? (
          <Plot2D
            title="P–V Indicator Diagram (Reversible Polytropic Re-expansion vs c = 0)"
            xLabel="Normalized Cylinder Volume V / V_s"
            yLabel="Pressure P [kPa]"
            series={[
              {
                id: 'pv-active',
                label: `${TYPE_LABELS[compType]} P–V`,
                points: pvSeries,
                color: 'var(--phys-signal)',
              },
              ...(isRecip && params.clearancePct > 0
                ? [
                    {
                      id: 'pv-zero-c',
                      label: 'Zero-Clearance Ref (c=0)',
                      points: pvZeroRefSeries,
                      color: 'var(--text-muted)',
                      dashed: true,
                    },
                  ]
                : []),
            ]}
            xDomain={[0, isRecip ? 1.2 : 1.05]}
            yDomain={[0, Math.ceil(res.p2Kpa * 1.1)]}
          />
        ) : params.plotMode === 'clearance' ? (
          <Plot2D
            title="Clearance Ratio c Effect: η_v Drops While Ideal Specific Work w (kJ/kg) Is Unchanged!"
            xLabel="Clearance Ratio c [% of Swept Volume]"
            yLabel="Metric [% of Zero-Clearance Value]"
            series={[
              {
                id: 'eta-v-sweep',
                label: 'Volumetric Efficiency η_v [%]',
                points: sweepEtaSeries,
                color: 'var(--phys-shock)',
              },
              {
                id: 'w-cycle-sweep',
                label: 'Cycle Work W_cycle [% of c=0]',
                points: sweepCycleWorkSeries,
                color: 'var(--phys-theory)',
                dashed: true,
              },
              {
                id: 'w-spec-sweep',
                label: 'Specific Work w = W/m_del [100% Flat!]',
                points: sweepSpecWorkSeries,
                color: 'var(--phys-expansion)',
              },
            ]}
            markers={[
              {
                x: params.clearancePct,
                y: res.volumetricEfficiencyPct ?? 100,
                label: `η_v(${params.clearancePct}%) = ${(res.volumetricEfficiencyPct ?? 100).toFixed(1)}%`,
                color: 'var(--phys-shock)',
              },
              {
                x: params.clearancePct,
                y: 100,
                label: `w invariant (${res.specificWorkKjKg.toFixed(1)} kJ/kg)`,
                color: 'var(--phys-expansion)',
              },
            ]}
            xDomain={[0, 15]}
            yDomain={[0, 112]}
          />
        ) : (
          <Plot2D
            title="Specific Work Input Across ATD Compressors vs. Pressure Ratio r_p"
            xLabel="Pressure Ratio r_p = P₂ / P₁"
            yLabel="Specific Work w [kJ/kg]"
            series={[
              {
                id: 'roots-rp',
                label: 'Roots Blower',
                points: rpRootsSeries,
                color: 'var(--phys-critical)',
              },
              {
                id: 'vane-rp',
                label: 'Sliding Vane',
                points: rpVaneSeries,
                color: 'var(--phys-shock)',
                dashed: true,
              },
              {
                id: 'single-rp',
                label: '1-Stage Recip.',
                points: rpSingleSeries,
                color: 'var(--phys-signal)',
              },
              {
                id: 'two-rp',
                label: '2-Stage Intercooled',
                points: rpTwoStageSeries,
                color: 'var(--phys-expansion)',
              },
              {
                id: 'iso-rp',
                label: 'Isothermal Ideal Min',
                points: rpIsoSeries,
                color: 'var(--text-muted)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: res.pressureRatio,
                y: res.specificWorkKjKg,
                label: `Active (${res.specificWorkKjKg.toFixed(0)} kJ/kg)`,
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[1.5, 10]}
          />
        )
      }
      telemetry={[
        {
          label: 'Specific Work',
          symbol: 'w',
          value: res.specificWorkKjKg.toFixed(1),
          unit: 'kJ/kg',
          tone: 'signal',
          sublabel: `Iso min: ${res.isothermalWorkKjKg.toFixed(1)} kJ/kg`,
        },
        {
          label: 'Volumetric Eff.',
          symbol: 'η_v',
          value:
            res.volumetricEfficiencyPct !== null ? res.volumetricEfficiencyPct.toFixed(1) : 'N/A',
          unit: res.volumetricEfficiencyPct !== null ? '%' : 'Steady Flow',
          tone: 'shock',
          sublabel: `Delivers ${res.deliveredMassPerCycleG.toFixed(2)} g/cycle`,
        },
        {
          label: res.efficiencyName,
          symbol: 'η',
          value: res.efficiencyPct.toFixed(1),
          unit: '%',
          tone: 'expansion',
          sublabel: `r_p = ${res.pressureRatio.toFixed(1)}`,
        },
        {
          label: 'Delivery Temp',
          symbol: 'T₂',
          value: res.deliveryTempK.toFixed(1),
          unit: 'K',
          tone: 'theory',
          sublabel: `${(res.deliveryTempK - 273.15).toFixed(1)} °C`,
        },
      ]}
      intuition={
        <>
          <p>
            In an ideal reciprocating compressor, the clearance gas trapped at pressure P₂ in V_c
            <strong> re-expands reversibly</strong> down to P₁ along the same polytropic curve
            (n_exp = n_comp). The expansion work recovered equals the extra work needed to compress
            that trapped clearance pocket, so{' '}
            <strong>specific work per kg delivered (kJ/kg) is unchanged by clearance!</strong>
          </p>
          <p>
            What clearance <em>does</em> destroy is cylinder capacity: suction cannot start until
            re-expansion finishes at V₄, shrinking <strong>volumetric efficiency</strong> linearly
            as c or r_p rises. Two-stage intercooling fixes both by cutting each stage&apos;s
            pressure ratio to √r_p, while rotary Roots blowers lack internal compression and waste
            extra work via isochoric backflow.
          </p>
        </>
      }
      equations={[
        {
          title: 'Volumetric Efficiency, Polytropic Work & Roots Blower Work',
          symbolicLatex:
            '\\eta_v = 1 + c - c\\left(\\frac{P_2}{P_1}\\right)^{1/n}, \\qquad w_{\\text{poly}} = \\frac{n}{n-1}RT_1\\left[r_p^{(n-1)/n} - 1\\right], \\qquad w_{\\text{Roots}} = R T_1 (r_p - 1)',
          liveLatex: `\\eta_v = ${(res.volumetricEfficiencyPct ?? 100).toFixed(1)}\\%, \\quad w = ${res.specificWorkKjKg.toFixed(1)}\\text{ kJ/kg}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Clearance Volume Does Not Alter Specific Work per Unit Mass',
          explanation:
            'Indicated work per revolution is W_cycle = [n/(n−1)]·P₁(V₁ − V₄)[r_p^((n−1)/n) − 1]. Since effective aspirated volume is precisely V₁ − V₄ = η_v·V_s, the mass delivered per cycle is m_del = P₁(V₁ − V₄)/(RT₁). Dividing W_cycle by m_del cancels (V₁ − V₄)—and therefore cancels c completely!',
          latex:
            'w = \\frac{W_{\\text{cycle}}}{m_{\\text{del}}} = \\frac{n}{n-1}RT_1\\left[r_p^{(n-1)/n} - 1\\right] \\neq f(c)',
        },
        {
          title: 'Optimal Intermediate Pressure for Two-Stage Intercooling',
          explanation:
            'Minimizing w_total(Pi) = w₁(P₁→Pi) + w₂(Pi→P₂) with T₃ = T₁ yields equal pressure ratios across stages: Pi/P₁ = P₂/Pi.',
          latex:
            'P_{i,\\text{opt}} = \\sqrt{P_1 P_2}, \\qquad w_{2\\text{-stage,min}} = \\frac{2n}{n-1}RT_1\\left[r_p^{(n-1)/(2n)} - 1\\right]',
        },
      ]}
      assumptions={[
        {
          title: 'Reversible Polytropic Compression & Equal Re-Expansion Index',
          detail:
            'Assumes zero valve throttling pressure drop and same exponent n for compression and clearance re-expansion.',
          breaksWhen:
            'Real valve losses and heat transfer make net clearance hysteresis non-zero, slightly raising real specific work at large c.',
        },
      ]}
      applications={[
        {
          title: 'High-Pressure Industrial Air / CNG Staging',
          domain: 'Plant Utilities & Process Engineering',
          description:
            'Above r_p ≈ 7–10, single-stage η_v collapses and air leaves dangerously hot (>250 °C), requiring 2- or 3-stage intercooled reciprocating compressors.',
        },
        {
          title: 'Roots vs. Centrifugal Supercharging',
          domain: 'IC Engines & Gas Turbines',
          description:
            'Roots blowers suit low pressure ratios (r_p < 1.8) for instant boost, whereas centrifugal/axial compressors handle huge mass flow continuously at much higher isentropic efficiency.',
        },
      ]}
      questions={[
        {
          id: 'cmp-q1',
          prompt:
            'In a reciprocating air compressor operating at fixed suction and delivery pressures, what is the principal effect of increasing the clearance volume, assuming ideal polytropic compression and re-expansion?',
          options: [
            'Volumetric efficiency increases',
            'Volumetric efficiency decreases due to re-expansion of trapped air',
            'Ideal specific compression work per unit mass increases due solely to clearance',
            'The pressure ratio automatically decreases',
          ],
          correctIndex: 1,
          explanation:
            'Increasing clearance volume causes trapped high-pressure gas to re-expand further before intake opens, shrinking the aspirated volume V₁ − V₄ and lowering η_v = 1 + c − c·r_p^(1/n). Ideal specific work per kg delivered cancels η_v and stays unchanged.',
          scenarioLabel: 'Open Clearance Sweep Plot',
          scenarioParams: {
            compressorType: 'reciprocating-single',
            plotMode: 'clearance',
            pressureRatio: 6,
            clearancePct: 12,
          },
        },
        {
          id: 'cmp-q2',
          prompt:
            'Why does a Roots blower consume strictly more specific work (kJ/kg) than a sliding vane or reciprocating compressor at the same pressure ratio r_p?',
          options: [
            'Its clearance volume is larger than 20%',
            'It traps gas at P₁ with zero internal compression, causing irreversible constant-volume backflow from receiver pressure P₂',
            'It runs isothermally at higher temperature',
            'It uses centrifugal diffuser blades with shock waves',
          ],
          correctIndex: 1,
          explanation:
            'Roots blowers carry fixed pockets from suction to delivery at constant volume; receiver air at P₂ surges irreversibly into the pocket, yielding rectangular work v₁(P₂ − P₁).',
          scenarioLabel: 'Load Roots Blower P–V',
          scenarioParams: { compressorType: 'roots-blower', plotMode: 'pv', pressureRatio: 3 },
        },
        {
          id: 'cmp-nat-1',
          prompt:
            'A single-stage reciprocating air compressor operates at P₁ = 100 kPa, r_p = 6.0, clearance ratio c = 5% (0.05), and polytropic index n = 1.30. Calculate its ideal volumetric efficiency η_v (in %).',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 85.15,
            toleranceAbs: 0.6,
            unit: '%',
          },
          explanation:
            'η_v = 1 + c − c·r_p^(1/n) = 1 + 0.05 − 0.05 × 6^(1/1.3) = 1.05 − 0.05 × 3.969 = 0.8515 = 85.15%.',
          scenarioLabel: 'Load r_p = 6, c = 5%',
          scenarioParams: {
            compressorType: 'reciprocating-single',
            plotMode: 'pv',
            p1Kpa: 100,
            pressureRatio: 6,
            polytropicN: 1.3,
            clearancePct: 5,
          },
        },
        {
          id: 'cmp-nat-2',
          prompt:
            'For a two-stage reciprocating compressor compressing air from P₁ = 100 kPa to P₂ = 900 kPa (r_p = 9) with perfect intercooling, what is the optimal intercooler pressure P_i (in kPa)?',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 300,
            toleranceAbs: 2,
            unit: 'kPa',
          },
          explanation: 'P_i,opt = √(P₁ · P₂) = √(100 × 900) = 300 kPa.',
          scenarioLabel: 'Load 2-Stage r_p = 9',
          scenarioParams: {
            compressorType: 'reciprocating-two-stage',
            plotMode: 'pv',
            p1Kpa: 100,
            pressureRatio: 9,
          },
        },
      ]}
      references={[
        {
          citation: 'P. K. Nag, Engineering Thermodynamics & Applied Thermodynamics',
          detail: 'Reciprocating air compressors, clearance η_v, intercooling, and rotary blowers.',
        },
        {
          citation: 'Y. A. Çengel & M. A. Boles, Thermodynamics: An Engineering Approach',
          detail: 'Chapter 7–9: Polytropic steady-flow compressor work & multistage intercooling.',
        },
      ]}
      validationSummary="Verified clearance η_v(c) invariance of specific work w (kJ/kg), two-stage Pi = √(P₁P₂) optimum, and Roots > Vane > Polytropic ordering in Vitest."
    />
  );
}
