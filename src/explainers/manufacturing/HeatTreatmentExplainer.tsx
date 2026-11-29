import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveHeatTreatment, type HeatTreatmentType } from '@/physics/manufacturing/heatTreatment';

interface HeatTreatmentParams extends Record<string, number | boolean | string> {
  treatment: string;
  plotMode: string;
  carbonPct: number;
  temperTempC: number;
}

const SCHEMA: ParamSchema<HeatTreatmentParams> = {
  treatment: {
    type: 'string',
    default: 'normalising',
    options: ['full-annealing', 'normalising', 'oil-quench', 'quench-temper', 'water-quench'],
  },
  plotMode: { type: 'string', default: 'cct', options: ['cct', 'temper'] },
  carbonPct: { type: 'number', default: 0.4, min: 0.15, max: 1.3, step: 0.05 },
  temperTempC: { type: 'number', default: 450, min: 200, max: 650, step: 25 },
};

const PRESETS: ScenarioPreset<HeatTreatmentParams>[] = [
  {
    id: 'norm-vs-anneal-hypo',
    label: 'Normalised 0.40% C (vs. Full Annealed)',
    params: { treatment: 'normalising', plotMode: 'cct', carbonPct: 0.4, temperTempC: 450 },
  },
  {
    id: 'full-anneal-hypo',
    label: 'Full Annealing (0.40% C Furnace Cool)',
    params: { treatment: 'full-annealing', plotMode: 'cct', carbonPct: 0.4, temperTempC: 450 },
  },
  {
    id: 'hyper-norm',
    label: 'Hypereutectoid 1.10% C Normalising (> Acm)',
    params: { treatment: 'normalising', plotMode: 'cct', carbonPct: 1.1, temperTempC: 450 },
  },
  {
    id: 'water-martensite',
    label: 'Water Quench Martensite (0.60% C)',
    params: { treatment: 'water-quench', plotMode: 'cct', carbonPct: 0.6, temperTempC: 450 },
  },
  {
    id: 'quench-temper-tough',
    label: 'Quench & Temper (0.45% C at 500 °C)',
    params: { treatment: 'quench-temper', plotMode: 'temper', carbonPct: 0.45, temperTempC: 500 },
  },
];

// Microstructure SVG helper: renders lamellae or martensite laths inside clipped microscope lens
function MicrostructurePattern({
  treatment,
  carbonPct,
  cx,
  cy,
}: {
  treatment: HeatTreatmentType;
  carbonPct: number;
  cx: number;
  cy: number;
}) {
  const isPearlitic = treatment === 'full-annealing' || treatment === 'normalising';
  const spacing = treatment === 'full-annealing' ? 10 : treatment === 'normalising' ? 4.2 : 3.2;

  if (isPearlitic || treatment === 'oil-quench') {
    const lines = [];
    for (let offset = -56; offset <= 56; offset += spacing) {
      lines.push(
        <line
          key={`lam-${offset}`}
          x1={cx - 60}
          y1={cy + offset}
          x2={cx + 60}
          y2={cy + offset + (treatment === 'normalising' ? 18 : 10)}
          stroke="var(--text-primary)"
          strokeOpacity={treatment === 'full-annealing' ? 0.55 : 0.72}
          strokeWidth={treatment === 'full-annealing' ? 2.1 : 1.15}
        />,
      );
    }

    // Proeutectoid ferrite patches for hypoeutectoid steel (larger blocks when furnace annealed)
    const showProFerrite = carbonPct < 0.74;
    const patchScale = treatment === 'full-annealing' ? 1.0 : 0.62;

    return (
      <g>
        {lines}
        {showProFerrite && (
          <>
            <ellipse
              cx={cx - 26}
              cy={cy - 20}
              rx={20 * patchScale}
              ry={14 * patchScale}
              fill="var(--bg-elevated)"
              stroke="var(--phys-signal)"
              strokeWidth="1.5"
            />
            <ellipse
              cx={cx + 24}
              cy={cy + 22}
              rx={18 * patchScale}
              ry={13 * patchScale}
              fill="var(--bg-elevated)"
              stroke="var(--phys-signal)"
              strokeWidth="1.5"
            />
          </>
        )}
        {treatment === 'oil-quench' && (
          <>
            <line
              x1={cx - 32}
              y1={cy - 34}
              x2={cx + 18}
              y2={cy + 14}
              stroke="var(--phys-shock)"
              strokeWidth="2.4"
            />
            <line
              x1={cx + 28}
              y1={cy - 30}
              x2={cx - 22}
              y2={cy + 28}
              stroke="var(--phys-shock)"
              strokeWidth="2.4"
            />
            <line
              x1={cx - 10}
              y1={cy + 6}
              x2={cx + 42}
              y2={cy - 12}
              stroke="var(--phys-shock)"
              strokeWidth="2"
            />
          </>
        )}
      </g>
    );
  }

  // Martensite / Tempered Martensite acicular needle pattern
  const laths = [
    [-46, -28, 12, 18],
    [-24, -44, 28, 8],
    [4, -38, -28, 22],
    [34, -22, -16, 36],
    [-42, 14, 20, -14],
    [-12, 20, 38, -22],
    [-34, 38, 18, -6],
    [10, 36, 44, 6],
  ];
  return (
    <g>
      {laths.map(([x1, y1, x2, y2], i) => (
        <line
          key={`lath-${i}`}
          x1={cx + x1}
          y1={cy + y1}
          x2={cx + x2}
          y2={cy + y2}
          stroke={treatment === 'water-quench' ? 'var(--phys-critical)' : 'var(--phys-theory)'}
          strokeWidth={treatment === 'water-quench' ? 2.5 : 1.8}
          strokeLinecap="round"
        />
      ))}
      {treatment === 'quench-temper' &&
        [-32, -16, 0, 18, 32].map((dx, i) => (
          <circle
            key={`carb-${i}`}
            cx={cx + dx}
            cy={cy + (i % 2 === 0 ? -1 : 1) * 18}
            r="2.6"
            fill="var(--phys-expansion)"
          />
        ))}
    </g>
  );
}

export function HeatTreatmentExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const treatment = params.treatment as HeatTreatmentType;

  const ht = useMemo(
    () => solveHeatTreatment(treatment, params.carbonPct, params.temperTempC),
    [treatment, params.carbonPct, params.temperTempC],
  );

  const cctStartSeries = useMemo(
    () => ht.cctStartCurve.map((p) => ({ x: p.log10Time, y: p.tempC })),
    [ht.cctStartCurve],
  );
  const cctFinishSeries = useMemo(
    () => ht.cctFinishCurve.map((p) => ({ x: p.log10Time, y: p.tempC })),
    [ht.cctFinishCurve],
  );
  const activeCoolingSeries = useMemo(
    () => ht.selectedCoolingPath.map((p) => ({ x: p.log10Time, y: p.tempC })),
    [ht.selectedCoolingPath],
  );
  const annealedCoolingSeries = useMemo(
    () => ht.annealedCoolingPath.map((p) => ({ x: p.log10Time, y: p.tempC })),
    [ht.annealedCoolingPath],
  );

  const temperUtsSeries = useMemo(
    () => ht.temperingCurve.map((p) => ({ x: p.temperTempC, y: p.utsMpa })),
    [ht.temperingCurve],
  );
  const temperHbSeries = useMemo(
    () => ht.temperingCurve.map((p) => ({ x: p.temperTempC, y: p.hardnessHb })),
    [ht.temperingCurve],
  );

  const sel = ht.selected;
  const base = ht.annealedBaseline;

  const deltaLabel = (val: number, ref: number) => {
    const pct = ((val - ref) / Math.max(1e-6, ref)) * 100;
    if (Math.abs(pct) < 1) return 'Baseline';
    return `${pct >= 0 ? '↑ +' : '↓ '}${pct.toFixed(0)}%`;
  };

  // Property bars inside right pane of SVG (x=378..586)
  const propBars = [
    {
      name: 'Strength (UTS)',
      val: sel.utsMpa,
      ref: base.utsMpa,
      max: 2100,
      unit: 'MPa',
      color: 'var(--phys-signal)',
    },
    {
      name: 'Hardness (HB)',
      val: sel.hardnessHb,
      ref: base.hardnessHb,
      max: 720,
      unit: 'HB',
      color: 'var(--phys-shock)',
    },
    {
      name: 'Ductility (%EL)',
      val: sel.ductilityPct,
      ref: base.ductilityPct,
      max: 34,
      unit: '%',
      color: 'var(--phys-expansion)',
    },
    {
      name: 'Toughness Index',
      val: sel.toughnessIndex,
      ref: base.toughnessIndex,
      max: 100,
      unit: '',
      color: 'var(--phys-theory)',
    },
  ];

  const barWidthMax = 180;

  return (
    <ExplainerShell
      subjectId="manufacturing-materials"
      subjectTitle="Manufacturing & Materials"
      title="Heat Treatment of Steels: Annealing, Normalising, Quenching & Tempering"
      tagline="Compare cooling paths across the CCT diagram and see directly how pearlite spacing, martensite formation, strength, hardness, and ductility shift."
      regime={{
        label: `${ht.steelClass} (${params.carbonPct.toFixed(2)}% C) • ${sel.label}`,
        tone:
          treatment === 'water-quench'
            ? 'critical'
            : treatment === 'normalising' || treatment === 'quench-temper'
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
            label="Heat Treatment Process"
            value={params.treatment}
            options={[
              { value: 'full-annealing', label: 'Full Anneal' },
              { value: 'normalising', label: 'Normalise' },
              { value: 'oil-quench', label: 'Oil Quench' },
              { value: 'quench-temper', label: 'Quench+Temper' },
              { value: 'water-quench', label: 'Water Quench' },
            ]}
            onChange={(v) => setParam('treatment', v)}
          />
          <SegmentedControl
            label="Analysis Plot"
            value={params.plotMode}
            options={[
              { value: 'cct', label: 'CCT Cooling Path' },
              { value: 'temper', label: 'Tempering Softening' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Carbon Content"
            symbol="wt% C"
            value={params.carbonPct}
            min={0.15}
            max={1.3}
            step={0.05}
            unit="%"
            precision={2}
            description={`A₁ = 727 °C | Upper critical = ${ht.upperCritTempC.toFixed(0)} °C | Ms = ${ht.msTempC.toFixed(0)} °C`}
            onChange={(v) => setParam('carbonPct', v)}
          />
          {treatment === 'quench-temper' && (
            <ParameterSlider
              label="Tempering Temperature"
              symbol="T_temper"
              value={params.temperTempC}
              min={200}
              max={650}
              step={25}
              unit="°C"
              precision={0}
              description="Reheating below A₁ softens brittle martensite into tough tempered martensite."
              onChange={(v) => setParam('temperTempC', v)}
            />
          )}
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage
            viewBox="0 0 600 250"
            ariaLabel="Side-by-side steel microstructure comparison between full annealing and selected heat treatment"
          >
            <defs>
              <clipPath id="ht-lens-left">
                <circle cx="96" cy="122" r="64" />
              </clipPath>
              <clipPath id="ht-lens-mid">
                <circle cx="272" cy="122" r="64" />
              </clipPath>
            </defs>

            {/* Left Microscope Lens: Full Annealing Reference */}
            <text
              x="96"
              y="26"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Reference: Full Annealed
            </text>
            <text
              x="96"
              y="40"
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Furnace Cool ({base.coolingRateCS} °C/s)
            </text>
            <circle
              cx="96"
              cy="122"
              r="64"
              fill="var(--bg-elevated)"
              stroke="var(--border-strong)"
              strokeWidth="2.5"
            />
            <g clipPath="url(#ht-lens-left)">
              <MicrostructurePattern
                treatment="full-annealing"
                carbonPct={params.carbonPct}
                cx={96}
                cy={122}
              />
            </g>
            <text
              x="96"
              y="206"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Coarse Pearlite (λ ≈ {base.pearliteSpacingUm?.toFixed(2)} μm)
            </text>

            {/* Comparison Arrow */}
            <text
              x="184"
              y="120"
              textAnchor="middle"
              fill="var(--phys-expansion)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              vs.
            </text>
            <text
              x="184"
              y="135"
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="9"
              fontFamily="monospace"
            >
              {sel.coolingRateCS >= 1 ? `${sel.coolingRateCS}°C/s` : 'Same'}
            </text>

            {/* Middle Microscope Lens: Selected Heat Treatment */}
            <text
              x="272"
              y="26"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Active: {sel.label}
            </text>
            <text
              x="272"
              y="40"
              textAnchor="middle"
              fill="var(--phys-signal)"
              fontSize="9.5"
              fontFamily="monospace"
            >
              {sel.medium}
            </text>
            <circle
              cx="272"
              cy="122"
              r="64"
              fill="var(--bg-elevated)"
              stroke="var(--phys-signal)"
              strokeWidth="2.5"
            />
            <g clipPath="url(#ht-lens-mid)">
              <MicrostructurePattern
                treatment={treatment}
                carbonPct={params.carbonPct}
                cx={272}
                cy={122}
              />
            </g>
            <text
              x="272"
              y="206"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="600"
            >
              {sel.pearliteSpacingUm !== null
                ? `Pearlite λ ≈ ${sel.pearliteSpacingUm.toFixed(2)} μm`
                : sel.martensiteFracPct > 85
                  ? treatment === 'quench-temper'
                    ? 'Tempered Martensite'
                    : 'BCT Martensite Needles'
                  : 'Mixed Microstructure'}
            </text>

            {/* Right Panel: Property Delta Bars vs. Annealed */}
            <rect
              x="362"
              y="16"
              width="226"
              height="218"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="374"
              y="34"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Property Shift vs. Full Annealed
            </text>

            {propBars.map((bar, idx) => {
              const yBase = 54 + idx * 45;
              const activeW = Math.min(barWidthMax, (bar.val / bar.max) * barWidthMax);
              const refX = 374 + Math.min(barWidthMax, (bar.ref / bar.max) * barWidthMax);
              return (
                <g key={bar.name}>
                  <text
                    x="374"
                    y={yBase}
                    fill="var(--text-secondary)"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {bar.name}:{' '}
                    <tspan fill="var(--text-primary)" fontWeight="700">
                      {bar.val.toFixed(bar.unit === '%' ? 1 : 0)} {bar.unit}
                    </tspan>
                  </text>
                  <text
                    x="576"
                    y={yBase}
                    textAnchor="end"
                    fill={
                      bar.val > bar.ref * 1.01
                        ? 'var(--phys-expansion)'
                        : bar.val < bar.ref * 0.99
                          ? 'var(--phys-shock)'
                          : 'var(--text-muted)'
                    }
                    fontSize="9.5"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {deltaLabel(bar.val, bar.ref)}
                  </text>
                  <rect
                    x="374"
                    y={yBase + 6}
                    width={barWidthMax}
                    height="12"
                    rx="3"
                    fill="var(--bg-surface)"
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                  <rect
                    x="374"
                    y={yBase + 6}
                    width={activeW}
                    height="12"
                    rx="3"
                    fill={bar.color}
                    fillOpacity="0.45"
                    stroke={bar.color}
                    strokeWidth="1.5"
                  />
                  {/* Reference Full-Annealed tick mark */}
                  <line
                    x1={refX}
                    y1={yBase + 3}
                    x2={refX}
                    y2={yBase + 21}
                    stroke="var(--text-primary)"
                    strokeWidth="2"
                  />
                </g>
              );
            })}
            <text x="374" y="226" fill="var(--text-muted)" fontSize="8.8" fontFamily="monospace">
              Vertical tick = Full Annealed baseline ({params.carbonPct.toFixed(2)}% C)
            </text>
          </SvgStage>

          {/* Complete 5-Treatment Comparison Table */}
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
                Heat Treatment Comparison Matrix ({params.carbonPct.toFixed(2)}% C — {ht.steelClass}
                )
              </h3>
              <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Austenitising rule: {sel.austenitisingRule}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] border-collapse font-mono text-xs">
                <thead>
                  <tr
                    className="border-b text-left text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <th className="py-1.5 pr-3">Process</th>
                    <th className="py-1.5 pr-3">Cooling</th>
                    <th className="py-1.5 pr-3">Soak Temp</th>
                    <th className="py-1.5 pr-3">Microstructure</th>
                    <th className="py-1.5 pr-3">UTS</th>
                    <th className="py-1.5 pr-3">Hardness</th>
                    <th className="py-1.5">Ductility</th>
                  </tr>
                </thead>
                <tbody>
                  {ht.allTreatments.map((row) => {
                    const isActive = row.treatment === treatment;
                    return (
                      <tr
                        key={row.treatment}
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
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {row.medium}
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {row.austenitisingTempC.toFixed(0)} °C
                        </td>
                        <td
                          className="py-2 pr-3 text-[11px]"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {row.dominantMicrostructure}
                          {row.pearliteSpacingUm !== null
                            ? ` (λ≈${row.pearliteSpacingUm.toFixed(2)}μm)`
                            : ''}
                        </td>
                        <td
                          className="py-2 pr-3 font-semibold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {row.utsMpa.toFixed(0)} MPa
                        </td>
                        <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {row.hardnessHb.toFixed(0)} HB
                        </td>
                        <td className="py-2" style={{ color: 'var(--text-secondary)' }}>
                          {row.ductilityPct.toFixed(1)}%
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
        params.plotMode === 'cct' ? (
          <Plot2D
            title="CCT Transformation Diagram & Cooling Paths (Temp vs. log₁₀ Time)"
            xLabel="log₁₀(Time [s])  [0 = 1s, 1 = 10s, 2 = 100s, 3 = 1000s]"
            yLabel="Temperature T [°C]"
            series={[
              {
                id: 'cct-ps',
                label: 'Pearlite Start (Ps)',
                points: cctStartSeries,
                color: 'var(--phys-signal)',
              },
              {
                id: 'cct-pf',
                label: 'Pearlite Finish (Pf)',
                points: cctFinishSeries,
                color: 'var(--phys-theory)',
                dashed: true,
              },
              {
                id: 'active-cool',
                label: `${sel.label} Cooling`,
                points: activeCoolingSeries,
                color: 'var(--phys-expansion)',
              },
              ...(treatment !== 'full-annealing'
                ? [
                    {
                      id: 'anneal-ref',
                      label: 'Full Anneal Ref',
                      points: annealedCoolingSeries,
                      color: 'var(--text-muted)',
                      dashed: true,
                    },
                  ]
                : []),
            ]}
            referenceLines={[
              {
                axis: 'y',
                value: ht.a1TempC,
                label: 'A₁ Eutectoid (727 °C)',
                color: 'var(--phys-shock)',
              },
              {
                axis: 'y',
                value: ht.msTempC,
                label: `Ms Martensite Start (${ht.msTempC.toFixed(0)} °C)`,
                color: 'var(--phys-critical)',
              },
            ]}
            xDomain={[-0.3, 4.4]}
            yDomain={[40, Math.max(980, Math.ceil(ht.upperCritTempC + 100))]}
          />
        ) : (
          <Plot2D
            title={`Tempering Softening Curve (${params.carbonPct.toFixed(2)}% C Water-Quenched Steel)`}
            xLabel="Tempering Temperature T_temper [°C]"
            yLabel="Strength / Hardness Index [MPa or HB]"
            series={[
              {
                id: 'temper-uts',
                label: 'Tempered UTS [MPa]',
                points: temperUtsSeries,
                color: 'var(--phys-signal)',
              },
              {
                id: 'temper-hb',
                label: 'Hardness [HB]',
                points: temperHbSeries,
                color: 'var(--phys-shock)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: params.temperTempC,
                y:
                  ht.temperingCurve.find((p) => p.temperTempC === params.temperTempC)?.utsMpa ??
                  sel.utsMpa,
                label: `T=${params.temperTempC}°C`,
                color: 'var(--phys-expansion)',
              },
            ]}
            xDomain={[200, 650]}
          />
        )
      }
      telemetry={[
        {
          label: 'Tensile Strength',
          symbol: 'UTS',
          value: sel.utsMpa.toFixed(0),
          unit: 'MPa',
          tone: 'signal',
          sublabel: `Annealed: ${base.utsMpa.toFixed(0)} MPa (${deltaLabel(sel.utsMpa, base.utsMpa)})`,
        },
        {
          label: 'Brinell Hardness',
          symbol: 'HB',
          value: sel.hardnessHb.toFixed(0),
          unit: 'HB',
          tone: 'shock',
          sublabel: `Annealed: ${base.hardnessHb.toFixed(0)} HB`,
        },
        {
          label: 'Ductility',
          symbol: '%EL',
          value: sel.ductilityPct.toFixed(1),
          unit: '%',
          tone: 'expansion',
          sublabel: `Annealed: ${base.ductilityPct.toFixed(1)}% (${deltaLabel(sel.ductilityPct, base.ductilityPct)})`,
        },
        {
          label: 'Pearlite Spacing',
          symbol: 'λ',
          value: sel.pearliteSpacingUm !== null ? sel.pearliteSpacingUm.toFixed(2) : '—',
          unit: sel.pearliteSpacingUm !== null ? 'μm' : 'Martensite',
          tone: 'theory',
          sublabel: `ΔT undercooling ≈ ${sel.undercoolingC.toFixed(0)} °C`,
        },
      ]}
      intuition={
        <>
          <p>
            Every steel heat treatment starts by heating into austenite, then controls{' '}
            <strong>how fast carbon can diffuse</strong> during cooling:
          </p>
          <p>
            In <strong>Full Annealing</strong> (slow furnace cool), cooling takes hours near A₁
            (tiny undercooling ΔT), giving carbon time to diffuse far and form{' '}
            <strong>coarse pearlite + soft blocky proeutectoid ferrite</strong>. In{' '}
            <strong>Normalising</strong> (still air cool), faster cooling forces larger undercooling
            below A₁: nucleation outpaces growth, creating{' '}
            <strong>finer pearlite lamellae and finer grains</strong>—delivering{' '}
            <strong>higher strength and hardness</strong> (with slightly lower ductility) than
            annealed steel.
          </p>
        </>
      }
      equations={[
        {
          title: 'Interlamellar Spacing & Hall–Petch Strengthening',
          symbolicLatex:
            '\\lambda \\propto \\frac{1}{\\Delta T}, \\qquad \\sigma_y = \\sigma_0 + k_y\\,\\lambda^{-1/2}, \\qquad M_s \\approx 539 - 423(\\%\\text{C})',
          liveLatex: `\\Delta T \\approx ${sel.undercoolingC.toFixed(0)}\\,^{\\circ}\\text{C}, \\quad \\sigma_y \\approx ${sel.yieldMpa.toFixed(0)}\\text{ MPa}, \\quad M_s \\approx ${ht.msTempC.toFixed(0)}\\,^{\\circ}\\text{C}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Normalising Gives Finer Pearlite Than Full Annealing',
          explanation:
            'Faster cooling in air delays transformation to a lower temperature (larger ΔT = A₁ − T). Carbon diffusivity drops exponentially while driving free energy ΔG increases linearly, shrinking critical pearlite interlamellar spacing λ ∝ 1/ΔT and blocking dislocation motion.',
          latex:
            '\\text{Furnace } (\\Delta T \\approx 14\\,^{\\circ}\\text{C}) \\to \\lambda_{\\text{coarse}} \\quad \\text{vs.} \\quad \\text{Air } (\\Delta T \\approx 48\\,^{\\circ}\\text{C}) \\to \\lambda_{\\text{fine}}',
        },
        {
          title: 'Hypereutectoid Austenitising Trap (Normalising vs. Annealing)',
          explanation:
            'For >0.76% C steel, slow furnace cooling from above Acm precipitates brittle continuous grain-boundary cementite. Full annealing therefore heats only to A₁ + 30–50°C, whereas normalising heats above Acm to dissolve the network cleanly and cool fast enough in air to prevent coarse embrittlement.',
          latex:
            'C > 0.76\\%: \\quad T_{\\text{anneal}} = A_1 + 40\\,^{\\circ}\\text{C}, \\qquad T_{\\text{norm}} = A_{cm} + 55\\,^{\\circ}\\text{C}',
        },
      ]}
      assumptions={[
        {
          title: 'Plain Carbon Steel (Small Section Thickness)',
          detail:
            'CCT pearlite nose shifts right with alloying elements (Cr, Mo, Ni), letting alloy steels form martensite even during oil or air cooling.',
          breaksWhen:
            'Thick shaft cores cool much slower than their outer skin (mass/hardenability effect).',
        },
      ]}
      applications={[
        {
          title: 'Normalising Forged & Welded Components',
          domain: 'Structural Manufacturing',
          description:
            'Eliminates coarse as-cast/forged dendritic grains and improves machinability of low-carbon steels where annealing leaves ferrite too gummy.',
        },
        {
          title: 'Quench & Temper Gears / Axles',
          domain: 'Machine Design',
          description:
            'Water/oil quenching hits full martensite hardness, followed by 400–600 °C tempering to restore impact toughness against shock loads.',
        },
      ]}
      questions={[
        {
          id: 'ht-q1',
          prompt:
            'Compared with fully annealed hypoeutectoid steel of the same composition, normalised steel generally possesses:',
          options: [
            'Coarser pearlite and lower hardness',
            'Finer pearlite and higher strength',
            'A fully martensitic structure',
            'Higher ductility and lower tensile strength',
          ],
          correctIndex: 1,
          explanation:
            'Normalising cools faster in still air than furnace cooling during full annealing. Greater undercooling accelerates nucleation and limits carbon diffusion, yielding finer pearlite lamellae, refined ferrite grains, and higher strength and hardness.',
          scenarioLabel: 'Compare Normalised vs. Annealed',
          scenarioParams: { treatment: 'normalising', plotMode: 'cct', carbonPct: 0.4 },
        },
        {
          id: 'ht-q2',
          prompt:
            'Why is hypereutectoid steel (e.g., 1.10% C) heated ABOVE Acm for normalising, whereas full annealing heats it only slightly above A₁?',
          options: [
            'To melt the steel partially at grain boundaries',
            'To dissolve the continuous brittle grain-boundary Fe₃C network in normalising, while avoiding coarse Fe₃C re-precipitation during slow furnace cooling in annealing',
            'Because Acm drops below A₁ for carbon above 0.8%',
            'To convert pearlite directly into retained austenite at room temperature',
          ],
          correctIndex: 1,
          explanation:
            'Heating above Acm dissolves the prior Fe₃C network; fast still-air cooling then prevents coarse grain-boundary cementite films from reforming. In slow furnace annealing, heating only to A₁ + 40°C preserves spheroidal carbides instead of coarsening networks.',
          scenarioLabel: 'Load 1.10% C Hypereutectoid',
          scenarioParams: { treatment: 'normalising', plotMode: 'cct', carbonPct: 1.1 },
        },
        {
          id: 'ht-q3',
          prompt:
            'A 0.50% C shaft is water-quenched to >90% martensite and found too brittle for service. Which subsequent step restores toughness while preserving high strength?',
          options: [
            'Reheating above A₃ followed by furnace cooling',
            'Tempering below A₁ (200–650 °C) to form tempered martensite',
            'Cryogenic cooling further below Mf',
            'Reheating into the austenite+liquid region',
          ],
          correctIndex: 1,
          explanation:
            'Tempering below the A₁ eutectoid line relieves internal quench stresses and precipitates fine dispersed carbides inside α-ferrite, raising impact toughness with controlled hardness reduction.',
          scenarioLabel: 'Load Quench & Temper Curve',
          scenarioParams: {
            treatment: 'quench-temper',
            plotMode: 'temper',
            carbonPct: 0.5,
            temperTempC: 500,
          },
        },
        {
          id: 'ht-nat-1',
          prompt:
            'Using the approximation Ms ≈ 539 − 423(%C) °C, estimate the Martensite Start temperature Ms (in °C) for a 0.60% C plain carbon steel.',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 285.2,
            toleranceAbs: 5,
            unit: '°C',
          },
          explanation: 'Ms ≈ 539 − 423 × 0.60 = 539 − 253.8 = 285.2 °C.',
          scenarioLabel: 'Load 0.60% C Water Quench',
          scenarioParams: { treatment: 'water-quench', plotMode: 'cct', carbonPct: 0.6 },
        },
      ]}
      references={[
        {
          citation: 'W. D. Callister Jr., Materials Science and Engineering (10th ed.)',
          detail:
            'Chapters 10–11: Phase transformations, TTT/CCT diagrams, and steel heat treatments.',
        },
        {
          citation: 'V. Raghavan, Physical Metallurgy: Principles and Practice',
          detail: 'Annealing, normalising, hardening, and tempering of Fe–C alloys.',
        },
      ]}
      validationSummary="Verified CCT cooling paths, normalising vs. annealing pearlite spacing & strength/ductility monotonicity, and hypereutectoid Acm/A1 rules in Vitest."
    />
  );
}
