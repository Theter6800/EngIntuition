import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveBraytonModified, type BraytonModType } from '@/physics/thermo/cycleModifications';

interface BraytonModParams extends Record<string, number | boolean | string> {
  modType: string;
  plotMode: string;
  pressureRatio: number;
  tMaxK: number;
  tMinK: number;
  regenEffectiveness: number;
  etaTurbomachinery: number;
}

const SCHEMA: ParamSchema<BraytonModParams> = {
  modType: {
    type: 'string',
    default: 'regen',
    options: ['simple', 'regen', 'reheat', 'intercool', 'icrr'],
  },
  plotMode: { type: 'string', default: 'eta-rp', options: ['eta-rp', 'ts'] },
  pressureRatio: { type: 'number', default: 6, min: 2, max: 24, step: 1 },
  tMaxK: { type: 'number', default: 1400, min: 900, max: 1800, step: 50 },
  tMinK: { type: 'number', default: 300, min: 260, max: 350, step: 10 },
  regenEffectiveness: { type: 'number', default: 0.85, min: 0.5, max: 1.0, step: 0.05 },
  etaTurbomachinery: { type: 'number', default: 1.0, min: 0.75, max: 1.0, step: 0.05 },
};

const PRESETS: ScenarioPreset<BraytonModParams>[] = [
  {
    id: 'brayton-regen-viable',
    label: 'Regenerative Brayton (r_p=6, T₄ > T₂)',
    params: {
      modType: 'regen',
      plotMode: 'eta-rp',
      pressureRatio: 6,
      tMaxK: 1400,
      tMinK: 300,
      regenEffectiveness: 0.9,
      etaTurbomachinery: 1.0,
    },
  },
  {
    id: 'brayton-crossover-trap',
    label: 'Regen Crossover Failure (High r_p=20, T₂ > T₄)',
    params: {
      modType: 'regen',
      plotMode: 'eta-rp',
      pressureRatio: 20,
      tMaxK: 1100,
      tMinK: 300,
      regenEffectiveness: 0.9,
      etaTurbomachinery: 1.0,
    },
  },
  {
    id: 'brayton-reheat',
    label: 'Reheat Brayton (↑ w_net, ↓ Simple η)',
    params: {
      modType: 'reheat',
      plotMode: 'ts',
      pressureRatio: 10,
      tMaxK: 1400,
      tMinK: 300,
      etaTurbomachinery: 1.0,
    },
  },
  {
    id: 'brayton-icrr',
    label: 'Full ICRR (Intercool + Reheat + Regen)',
    params: {
      modType: 'icrr',
      plotMode: 'ts',
      pressureRatio: 10,
      tMaxK: 1400,
      tMinK: 300,
      regenEffectiveness: 0.9,
      etaTurbomachinery: 1.0,
    },
  },
];

const MOD_LABELS: Record<BraytonModType, string> = {
  simple: 'Simple Brayton',
  regen: 'Regenerative',
  reheat: 'Reheat Only',
  intercool: 'Intercooled Only',
  icrr: 'Full ICRR (Ericsson Approximant)',
};

export function BraytonModificationsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const modType = params.modType as BraytonModType;

  const res = useMemo(
    () =>
      solveBraytonModified(
        modType,
        params.pressureRatio,
        params.tMaxK,
        params.tMinK,
        params.regenEffectiveness,
        params.etaTurbomachinery,
      ),
    [
      modType,
      params.pressureRatio,
      params.tMaxK,
      params.tMinK,
      params.regenEffectiveness,
      params.etaTurbomachinery,
    ],
  );

  // Also summarize all 5 modifications side-by-side at active parameters
  const summaryRows = useMemo(() => {
    const types: BraytonModType[] = ['simple', 'regen', 'reheat', 'intercool', 'icrr'];
    return types.map((t) => {
      const r = solveBraytonModified(
        t,
        params.pressureRatio,
        params.tMaxK,
        params.tMinK,
        params.regenEffectiveness,
        params.etaTurbomachinery,
      );
      return {
        type: t,
        label: MOD_LABELS[t],
        etaPct: r.etaThermalPct,
        wNet: r.wNetKjKg,
        bwr: r.backWorkRatio,
        tTurbOut: r.tTurbOutK,
        regenViable: r.regenerationViable,
      };
    });
  }, [
    params.pressureRatio,
    params.tMaxK,
    params.tMinK,
    params.regenEffectiveness,
    params.etaTurbomachinery,
  ]);

  const tsActive = useMemo(() => res.tsLoop.map((p) => ({ x: p.sKjKgK, y: p.tK })), [res.tsLoop]);
  const tsSimple = useMemo(
    () => res.simpleRefTsLoop.map((p) => ({ x: p.sKjKgK, y: p.tK })),
    [res.simpleRefTsLoop],
  );

  const etaSimpleCurve = useMemo(
    () => res.etaVsRpCurve.map((p) => ({ x: p.rp, y: p.simpleEtaPct })),
    [res.etaVsRpCurve],
  );
  const etaRegenCurve = useMemo(
    () => res.etaVsRpCurve.map((p) => ({ x: p.rp, y: p.regenEtaPct })),
    [res.etaVsRpCurve],
  );
  const etaReheatCurve = useMemo(
    () => res.etaVsRpCurve.map((p) => ({ x: p.rp, y: p.reheatEtaPct })),
    [res.etaVsRpCurve],
  );
  const etaIcrrCurve = useMemo(
    () => res.etaVsRpCurve.map((p) => ({ x: p.rp, y: p.icrrEtaPct })),
    [res.etaVsRpCurve],
  );

  const hasIc = modType === 'intercool' || modType === 'icrr';
  const hasRh = modType === 'reheat' || modType === 'icrr';
  const hasRegen = modType === 'regen' || modType === 'icrr';
  const etaDelta = res.etaThermalPct - res.simpleBaselineEtaPct;
  const wDelta = res.wNetKjKg - res.simpleBaselineWNetKjKg;

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics (ATD)"
      title="Brayton Cycle Modifications: Regeneration, Reheat & Intercooling"
      tagline="Watch regeneration invert the η vs. r_p curve, see why reheat or intercooling alone lowers simple efficiency unless regenerated, and converge toward Carnot."
      regime={{
        label: `${MOD_LABELS[modType]} • η = ${res.etaThermalPct.toFixed(1)}% (w_net = ${res.wNetKjKg.toFixed(0)} kJ/kg)`,
        tone:
          hasRegen && !res.regenerationViable
            ? 'critical'
            : etaDelta > 0.5
              ? 'expansion'
              : etaDelta < -0.5
                ? 'shock'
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
            label="Brayton Cycle Modification"
            value={params.modType}
            options={[
              { value: 'simple', label: 'Simple' },
              { value: 'regen', label: 'Regen' },
              { value: 'reheat', label: 'Reheat' },
              { value: 'intercool', label: 'Intercool' },
              { value: 'icrr', label: 'ICRR' },
            ]}
            onChange={(v) => setParam('modType', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'eta-rp', label: 'η vs. r_p Crossover' },
              { value: 'ts', label: 'T–s Cycle Loop' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Pressure Ratio"
            symbol="r_p"
            value={params.pressureRatio}
            min={2}
            max={24}
            step={1}
            precision={0}
            description={`Crossover (T₂ = T₄) r_p ≈ ${res.crossoverRp.toFixed(1)}`}
            onChange={(v) => setParam('pressureRatio', v)}
          />
          <ParameterSlider
            label="Peak Turbine Inlet Temp"
            symbol="T₃ = T_max"
            value={params.tMaxK}
            min={900}
            max={1800}
            step={50}
            unit="K"
            precision={0}
            onChange={(v) => setParam('tMaxK', v)}
          />
          {hasRegen && (
            <ParameterSlider
              label="Regenerator Effectiveness"
              symbol="ε_reg"
              value={params.regenEffectiveness}
              min={0.5}
              max={1.0}
              step={0.05}
              precision={2}
              description={
                res.regenerationViable
                  ? `Preheats T_comp (${res.tCompOutK.toFixed(0)} K) → ${res.tCombustorInK.toFixed(0)} K from T_exh (${res.tTurbOutK.toFixed(0)} K)`
                  : `Blocked! T_comp (${res.tCompOutK.toFixed(0)} K) ≥ T_exh (${res.tTurbOutK.toFixed(0)} K)`
              }
              onChange={(v) => setParam('regenEffectiveness', v)}
            />
          )}
          <ParameterSlider
            label="Compressor/Turbine Eff."
            symbol="η_c,t"
            value={params.etaTurbomachinery}
            min={0.75}
            max={1.0}
            step={0.05}
            precision={2}
            onChange={(v) => setParam('etaTurbomachinery', v)}
          />
          <ParameterSlider
            label="Ambient Inlet Temp"
            symbol="T₁"
            value={params.tMinK}
            min={260}
            max={350}
            step={10}
            unit="K"
            precision={0}
            onChange={(v) => setParam('tMinK', v)}
          />
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage
            viewBox="0 0 600 246"
            ariaLabel="Brayton gas turbine flowsheet showing active intercooler, regenerator, and reheater modifications"
          >
            {/* Top loop: Compressor -> Regen/Combustor -> Turbine */}
            {/* Compressor Block */}
            <polygon
              points="45,146 115,128 115,168 45,186"
              fill="var(--phys-signal)"
              fillOpacity="0.22"
              stroke="var(--phys-signal)"
              strokeWidth="2"
            />
            <text
              x="80"
              y="160"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasIc ? 'LP+HP Comp' : 'Compressor'}
            </text>
            {hasIc && (
              <rect
                x="44"
                y="196"
                width="74"
                height="24"
                rx="4"
                fill="var(--phys-theory)"
                fillOpacity="0.22"
                stroke="var(--phys-theory)"
                strokeWidth="1.5"
              />
            )}
            {hasIc && (
              <text
                x="81"
                y="212"
                textAnchor="middle"
                fill="var(--phys-theory)"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                Intercooler
              </text>
            )}

            {/* Regenerator Heat Exchanger Block */}
            <rect
              x="148"
              y="64"
              width="98"
              height="112"
              rx="6"
              fill={
                hasRegen
                  ? res.regenerationViable
                    ? 'var(--phys-expansion)'
                    : 'var(--phys-critical)'
                  : 'var(--bg-elevated)'
              }
              fillOpacity={hasRegen ? '0.18' : '0.45'}
              stroke={
                hasRegen
                  ? res.regenerationViable
                    ? 'var(--phys-expansion)'
                    : 'var(--phys-critical)'
                  : 'var(--border-subtle)'
              }
              strokeDasharray={hasRegen ? undefined : '4 3'}
              strokeWidth="2"
            />
            <text
              x="197"
              y="108"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRegen ? 'Regenerator' : 'No Regen'}
            </text>
            <text
              x="197"
              y="124"
              textAnchor="middle"
              fill={
                hasRegen && !res.regenerationViable
                  ? 'var(--phys-critical)'
                  : 'var(--text-secondary)'
              }
              fontSize="9"
              fontFamily="monospace"
            >
              {hasRegen
                ? res.regenerationViable
                  ? `q_reg=${res.qRegenSavedKjKg.toFixed(0)} kJ/kg`
                  : 'T₂ ≥ T₄ (Zero!)'
                : '(bypass)'}
            </text>
            {hasRegen && res.regenerationViable && (
              <text
                x="197"
                y="142"
                textAnchor="middle"
                fill="var(--phys-expansion)"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                ↑ Heat Saved
              </text>
            )}

            {/* Combustor Block */}
            <rect
              x="154"
              y="18"
              width="86"
              height="32"
              rx="6"
              fill="var(--phys-shock)"
              fillOpacity="0.22"
              stroke="var(--phys-shock)"
              strokeWidth="2"
            />
            <text
              x="197"
              y="38"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              Combustor ({res.tMaxK}K)
            </text>

            {/* Turbine Block */}
            <polygon
              points="280,128 350,146 350,186 280,168"
              fill="var(--phys-expansion)"
              fillOpacity="0.22"
              stroke="var(--phys-expansion)"
              strokeWidth="2"
            />
            <text
              x="315"
              y="160"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRh ? 'HP+LP Turb' : 'Turbine'}
            </text>
            {hasRh && (
              <rect
                x="276"
                y="196"
                width="78"
                height="24"
                rx="4"
                fill="var(--phys-shock)"
                fillOpacity="0.22"
                stroke="var(--phys-shock)"
                strokeWidth="1.5"
              />
            )}
            {hasRh && (
              <text
                x="315"
                y="212"
                textAnchor="middle"
                fill="var(--phys-shock)"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                Reheater ({res.tMaxK}K)
              </text>
            )}

            {/* Pipework + Temperatures */}
            <polyline
              points="80,136 80,82 148,82"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <text x="84" y="76" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
              T_c={res.tCompOutK.toFixed(0)}K
            </text>
            <polyline
              points="197,64 197,50"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="240,34 315,34 315,136"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="315,178 315,184 246,184 246,158"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="1.8"
              strokeDasharray={hasRegen ? undefined : '3 3'}
            />
            <text x="278" y="122" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
              T_exh={res.tTurbOutK.toFixed(0)}K
            </text>

            {/* Right Card: Modification Verdict */}
            <rect
              x="372"
              y="18"
              width="214"
              height="210"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="384"
              y="38"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Modification Shift vs. Simple
            </text>
            <text x="384" y="62" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Thermal Eff. η:
            </text>
            <text
              x="574"
              y="62"
              textAnchor="end"
              fill={etaDelta >= 0 ? 'var(--phys-expansion)' : 'var(--phys-shock)'}
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.etaThermalPct.toFixed(1)}% ({etaDelta >= 0 ? '+' : ''}
              {etaDelta.toFixed(1)})
            </text>
            <text x="384" y="84" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Net Work w_net:
            </text>
            <text
              x="574"
              y="84"
              textAnchor="end"
              fill={wDelta >= 0 ? 'var(--phys-signal)' : 'var(--text-primary)'}
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.wNetKjKg.toFixed(0)} kJ/kg ({wDelta >= 0 ? '+' : ''}
              {wDelta.toFixed(0)})
            </text>
            <text x="384" y="106" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Back-Work Ratio:
            </text>
            <text
              x="574"
              y="106"
              textAnchor="end"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              {(res.backWorkRatio * 100).toFixed(1)}%
            </text>
            <text x="384" y="128" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Carnot Ceiling:
            </text>
            <text
              x="574"
              y="128"
              textAnchor="end"
              fill="var(--text-muted)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              {res.etaCarnotPct.toFixed(1)}%
            </text>
            <rect
              x="384"
              y="144"
              width="190"
              height="72"
              rx="6"
              fill="var(--bg-surface)"
              stroke="var(--border-subtle)"
            />
            <text
              x="392"
              y="160"
              fill="var(--phys-expansion)"
              fontSize="9.2"
              fontFamily="monospace"
              fontWeight="700"
            >
              ATD Rule of Thumb:
            </text>
            <text
              x="392"
              y="176"
              fill="var(--text-secondary)"
              fontSize="8.8"
              fontFamily="monospace"
            >
              {modType === 'regen'
                ? 'Regen raises η only if T₄ > T₂!'
                : modType === 'reheat'
                  ? 'Reheat ↑ w_net & ↑ T₄, ↓ η alone'
                  : modType === 'intercool'
                    ? 'Intercool ↓ w_c & ↓ T₂, ↓ η alone'
                    : modType === 'icrr'
                      ? 'ICRR converts ↑ w_net into ↑↑ η!'
                      : 'Simple η depends only on r_p'}
            </text>
            <text x="392" y="192" fill="var(--text-muted)" fontSize="8.6" fontFamily="monospace">
              Crossover r_p (T₂=T₄): {res.crossoverRp.toFixed(1)}
            </text>
          </SvgStage>

          {/* 5-Modification Comparison Matrix */}
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <h3
              className="mb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-primary)' }}
            >
              All Brayton Modifications Compared (r_p = {res.pressureRatio}, T₁ = {res.tMinK} K, T₃
              = {res.tMaxK} K)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse font-mono text-xs">
                <thead>
                  <tr
                    className="border-b text-left text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <th className="py-1.5 pr-3">Configuration</th>
                    <th className="py-1.5 pr-3">η_th (%)</th>
                    <th className="py-1.5 pr-3">w_net (kJ/kg)</th>
                    <th className="py-1.5 pr-3">Back-Work Ratio</th>
                    <th className="py-1.5">Turbine Exit T_exh</th>
                  </tr>
                </thead>
                <tbody>
                  {summaryRows.map((row) => {
                    const isActive = row.type === modType;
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
                          className="py-1.5 pr-3 font-semibold"
                          style={{ color: isActive ? 'var(--phys-signal)' : 'var(--text-primary)' }}
                        >
                          {row.label}
                        </td>
                        <td
                          className="py-1.5 pr-3 font-semibold"
                          style={{ color: 'var(--phys-expansion)' }}
                        >
                          {row.etaPct.toFixed(2)}%
                        </td>
                        <td className="py-1.5 pr-3" style={{ color: 'var(--text-primary)' }}>
                          {row.wNet.toFixed(1)} kJ/kg
                        </td>
                        <td className="py-1.5 pr-3" style={{ color: 'var(--text-secondary)' }}>
                          {(row.bwr * 100).toFixed(1)}%
                        </td>
                        <td className="py-1.5" style={{ color: 'var(--text-secondary)' }}>
                          {row.tTurbOut.toFixed(0)} K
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
        params.plotMode === 'eta-rp' ? (
          <Plot2D
            title="Thermal Efficiency η vs. Pressure Ratio r_p (Regeneration Crossover)"
            xLabel="Pressure Ratio r_p"
            yLabel="Thermal Efficiency η [%]"
            series={[
              {
                id: 'icrr-eta',
                label: 'Full ICRR',
                points: etaIcrrCurve,
                color: 'var(--phys-expansion)',
              },
              {
                id: 'simple-eta',
                label: 'Simple Brayton',
                points: etaSimpleCurve,
                color: 'var(--phys-signal)',
              },
              {
                id: 'regen-eta',
                label: 'Regenerative Only',
                points: etaRegenCurve,
                color: 'var(--phys-theory)',
                dashed: true,
              },
              {
                id: 'reheat-eta',
                label: 'Reheat Only',
                points: etaReheatCurve,
                color: 'var(--phys-shock)',
                dashed: true,
              },
            ]}
            referenceLines={[
              {
                axis: 'y',
                value: res.etaCarnotPct,
                label: `Carnot / Ericsson Limit (${res.etaCarnotPct.toFixed(1)}%)`,
                color: 'var(--text-muted)',
              },
            ]}
            markers={[
              {
                x: res.pressureRatio,
                y: res.etaThermalPct,
                label: `Active (${res.etaThermalPct.toFixed(1)}%)`,
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[2, 24]}
          />
        ) : (
          <Plot2D
            title="Modified Brayton vs. Simple Brayton on T–s Diagram"
            xLabel="Relative Entropy s [kJ/(kg·K)]"
            yLabel="Temperature T [K]"
            series={[
              {
                id: 'ts-mod',
                label: MOD_LABELS[modType],
                points: tsActive,
                color: 'var(--phys-signal)',
              },
              ...(modType !== 'simple'
                ? [
                    {
                      id: 'ts-ref',
                      label: 'Simple Brayton Ref',
                      points: tsSimple,
                      color: 'var(--text-muted)',
                      dashed: true,
                    },
                  ]
                : []),
            ]}
          />
        )
      }
      telemetry={[
        {
          label: 'Thermal Eff.',
          symbol: 'η_th',
          value: res.etaThermalPct.toFixed(1),
          unit: '%',
          tone: etaDelta >= 0 ? 'expansion' : 'shock',
          sublabel: `Simple: ${res.simpleBaselineEtaPct.toFixed(1)}%`,
        },
        {
          label: 'Net Specific Work',
          symbol: 'w_net',
          value: res.wNetKjKg.toFixed(1),
          unit: 'kJ/kg',
          tone: 'signal',
          sublabel: `Simple: ${res.simpleBaselineWNetKjKg.toFixed(1)} kJ/kg`,
        },
        {
          label: 'Regen Heat Saved',
          symbol: 'q_reg',
          value: res.qRegenSavedKjKg.toFixed(1),
          unit: 'kJ/kg',
          tone: res.regenerationViable ? 'expansion' : 'critical',
          sublabel: `Crossover r_p = ${res.crossoverRp.toFixed(1)}`,
        },
        {
          label: 'Back-Work Ratio',
          symbol: 'w_c / w_t',
          value: (res.backWorkRatio * 100).toFixed(1),
          unit: '%',
          tone: 'theory',
          sublabel: `w_c = ${res.wCompKjKg.toFixed(0)} / w_t = ${res.wTurbKjKg.toFixed(0)}`,
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Regeneration</strong> uses hot turbine exhaust (T₄) to preheat compressor
            discharge (T₂), cutting combustor fuel directly—which works <em>only</em> while{' '}
            <strong>T₄ &gt; T₂</strong>! Thus ideal regenerative efficiency <em>decreases</em> as
            r_p rises and eventually drops below simple Brayton past the crossover r_p.
          </p>
          <p>
            <strong>Reheat</strong> and <strong>Intercooling</strong> both widen the T–s area
            (boosting w_net and cutting back-work ratio), yet{' '}
            <strong>each lowers simple cycle efficiency alone</strong> because reheat exhausts
            hotter gas while intercooling dumps low-grade heat—unless paired with regeneration
            (ICRR) to capture that exhaust energy and push toward Carnot!
          </p>
        </>
      }
      equations={[
        {
          title: 'Ideal Regenerative Efficiency & Crossover Pressure Ratio',
          symbolicLatex:
            '\\eta_{\\text{ideal,regen}} = 1 - \\frac{T_1}{T_3}\\,r_p^{(\\gamma-1)/\\gamma}, \\qquad r_{p,\\text{cross}} = \\left(\\frac{T_3}{T_1}\\right)^{\\frac{\\gamma}{2(\\gamma-1)}}',
          liveLatex: `\\eta_{\\text{th}} = ${res.etaThermalPct.toFixed(2)}\\%, \\quad r_{p,\\text{cross}} = ${res.crossoverRp.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Reheat or Intercooling Without Regeneration Lowers Efficiency',
          explanation:
            'Intercooling cuts T₂ (more fuel needed to hit T₃ if no regenerator exists) while reheat raises turbine exit T₆ above T₄. Pairing both with a regenerator feeds the hotter exhaust back into the cooler compressor air, yielding ICRR.',
          latex:
            '\\lim_{\\text{stages} \\to \\infty} \\eta_{\\text{ICRR}} = 1 - \\frac{T_1}{T_3} = \\eta_{\\text{Carnot}} \\text{ (Ericsson Cycle)}',
        },
      ]}
      assumptions={[
        {
          title: 'Air-Standard Constant Specific Heats (γ = 1.4)',
          detail:
            'Assumes zero pressure losses in the regenerator, intercooler, and reheater, and optimal geometric-mean stage pressures √(P₁P₂).',
        },
      ]}
      applications={[
        {
          title: 'Industrial Power & Marine Recuperated Gas Turbines',
          domain: 'Power Generation',
          description:
            'Moderate pressure ratios (r_p ≈ 4–10) paired with plate-fin recuperators recover exhaust heat cleanly for ~42–48% simple-cycle efficiency.',
        },
      ]}
      questions={[
        {
          id: 'brm-q1',
          prompt:
            'What happens to ideal regenerative Brayton efficiency η as pressure ratio r_p increases (with T₁ and T₃ fixed)?',
          options: [
            'It increases monotonically forever just like the simple Brayton cycle',
            'It decreases with increasing r_p and becomes invalid once compressor exit T₂ reaches turbine exit T₄',
            'It remains independent of T₁ and T₃',
            'It always equals Carnot efficiency at every r_p',
          ],
          correctIndex: 1,
          explanation:
            'Ideal regenerative efficiency is 1 − (T₁/T₃)·r_p^((γ−1)/γ): higher r_p raises T₂ and lowers T₄, shrinking the regenerator ΔT until T₂ = T₄ at crossover r_p.',
          scenarioLabel: 'Inspect Crossover at r_p=20',
          scenarioParams: { modType: 'regen', plotMode: 'eta-rp', pressureRatio: 20, tMaxK: 1100 },
        },
        {
          id: 'brm-q2',
          prompt:
            'Adding intercooling OR reheat alone (without regeneration) to an ideal Brayton gas turbine generally:',
          options: [
            'Increases net work output per kg while decreasing thermal efficiency',
            'Decreases net work output while increasing thermal efficiency',
            'Leaves both net work and efficiency unchanged',
            'Raises turbine inlet pressure ratio automatically',
          ],
          correctIndex: 0,
          explanation:
            'Both widen the P–v / T–s loop (+w_net), but reheat adds heat at lower average pressure while intercooling lowers combustor inlet T₂—both lowering η unless coupled with regeneration!',
          scenarioLabel: 'Load Reheat T–s Loop',
          scenarioParams: { modType: 'reheat', plotMode: 'ts', pressureRatio: 10 },
        },
        {
          id: 'brm-nat-1',
          prompt:
            'An ideal Brayton cycle operates with T₁ = 300 K, T₃ = 1400 K, γ = 1.4. Find the crossover pressure ratio r_p,cross where compressor exit T₂ equals turbine exit T₄.',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 14.92,
            toleranceAbs: 0.4,
            unit: '',
          },
          explanation: 'r_p,cross = (1400 / 300)^(1.4 / 0.8) = 4.6667^1.75 ≈ 14.92.',
          scenarioLabel: 'Check η vs r_p Plot',
          scenarioParams: { modType: 'regen', plotMode: 'eta-rp', tMinK: 300, tMaxK: 1400 },
        },
      ]}
      references={[
        {
          citation: 'Y. A. Çengel & M. A. Boles, Thermodynamics: An Engineering Approach',
          detail: 'Chapter 9: Brayton cycle with regeneration, intercooling, and reheating.',
        },
      ]}
      validationSummary="Verified Brayton regeneration T₂=T₄ crossover, reheat/intercool simple-efficiency drop, and ICRR dominance in Vitest."
    />
  );
}
