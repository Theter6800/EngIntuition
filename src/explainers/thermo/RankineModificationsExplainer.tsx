import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveRankineModified, type RankineModType } from '@/physics/thermo/cycleModifications';

interface RankineModParams extends Record<string, number | boolean | string> {
  modType: string;
  plotMode: string;
  pBoilerMpa: number;
  pCondKpa: number;
  pIntMpa: number;
  tMaxC: number;
  etaTurbine: number;
}

const SCHEMA: ParamSchema<RankineModParams> = {
  modType: {
    type: 'string',
    default: 'reheat',
    options: ['simple', 'reheat', 'regen-ofwh', 'reheat-regen'],
  },
  plotMode: { type: 'string', default: 'ts', options: ['ts', 'sweep'] },
  pBoilerMpa: { type: 'number', default: 10.0, min: 2.0, max: 16.0, step: 0.5 },
  pCondKpa: { type: 'number', default: 10, min: 5, max: 60, step: 5 },
  pIntMpa: { type: 'number', default: 1.0, min: 0.2, max: 8.0, step: 0.2 },
  tMaxC: { type: 'number', default: 500, min: 360, max: 650, step: 20 },
  etaTurbine: { type: 'number', default: 1.0, min: 0.78, max: 1.0, step: 0.02 },
};

const PRESETS: ScenarioPreset<RankineModParams>[] = [
  {
    id: 'rankine-reheat-dry',
    label: 'Reheat Rankine (Cures Blade Moisture)',
    params: {
      modType: 'reheat',
      plotMode: 'ts',
      pBoilerMpa: 10.0,
      pCondKpa: 10,
      pIntMpa: 1.0,
      tMaxC: 500,
      etaTurbine: 1.0,
    },
  },
  {
    id: 'rankine-ofwh-regen',
    label: 'Regenerative OFWH (↑ η_th, ↓ w_net)',
    params: {
      modType: 'regen-ofwh',
      plotMode: 'ts',
      pBoilerMpa: 10.0,
      pCondKpa: 10,
      pIntMpa: 1.0,
      tMaxC: 500,
      etaTurbine: 1.0,
    },
  },
  {
    id: 'rankine-reheat-regen',
    label: 'Combined Reheat + OFWH (Power Plant Gold)',
    params: {
      modType: 'reheat-regen',
      plotMode: 'ts',
      pBoilerMpa: 12.0,
      pCondKpa: 10,
      pIntMpa: 1.2,
      tMaxC: 540,
      etaTurbine: 0.9,
    },
  },
  {
    id: 'rankine-pint-sweep',
    label: 'Intermediate Pressure P_int Optimization',
    params: {
      modType: 'reheat',
      plotMode: 'sweep',
      pBoilerMpa: 10.0,
      pCondKpa: 10,
      pIntMpa: 1.5,
      tMaxC: 500,
      etaTurbine: 1.0,
    },
  },
];

const RANKINE_LABELS: Record<RankineModType, string> = {
  simple: 'Simple Rankine',
  reheat: 'Reheat Rankine',
  'regen-ofwh': 'Regenerative (OFWH)',
  'reheat-regen': 'Reheat + OFWH',
};

export function RankineModificationsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const modType = params.modType as RankineModType;
  const hasRh = modType === 'reheat' || modType === 'reheat-regen';
  const hasRegen = modType === 'regen-ofwh' || modType === 'reheat-regen';

  const res = useMemo(
    () =>
      solveRankineModified(
        modType,
        params.pBoilerMpa,
        params.pCondKpa,
        params.pIntMpa,
        params.tMaxC,
        params.etaTurbine,
      ),
    [modType, params.pBoilerMpa, params.pCondKpa, params.pIntMpa, params.tMaxC, params.etaTurbine],
  );

  const compareRows = useMemo(() => {
    const modes: RankineModType[] = ['simple', 'reheat', 'regen-ofwh', 'reheat-regen'];
    return modes.map((m) => {
      const r = solveRankineModified(
        m,
        params.pBoilerMpa,
        params.pCondKpa,
        params.pIntMpa,
        params.tMaxC,
        params.etaTurbine,
      );
      return {
        mode: m,
        label: RANKINE_LABELS[m],
        etaPct: r.etaThermalPct,
        wNet: r.wNetKjKg,
        tMeanK: r.meanTempHeatAddK,
        xExit: r.xExit,
        bleedY: r.bleedFractionY,
      };
    });
  }, [params.pBoilerMpa, params.pCondKpa, params.pIntMpa, params.tMaxC, params.etaTurbine]);

  const domePoints = useMemo(
    () => res.satDome.map((p) => ({ x: p.sKjKgK, y: p.tC })),
    [res.satDome],
  );
  const tsActive = useMemo(() => res.tsLoop.map((p) => ({ x: p.sKjKgK, y: p.tC })), [res.tsLoop]);
  const tsSimple = useMemo(
    () => res.simpleTsLoop.map((p) => ({ x: p.sKjKgK, y: p.tC })),
    [res.simpleTsLoop],
  );

  const sweepEta = useMemo(
    () => res.pIntSweepCurve.map((p) => ({ x: p.pIntMpa, y: p.etaThermalPct })),
    [res.pIntSweepCurve],
  );

  const etaDelta = res.etaThermalPct - res.simpleBaselineEtaPct;
  const wDelta = res.wNetKjKg - res.simpleBaselineWNetKjKg;

  return (
    <ExplainerShell
      subjectId="thermodynamics"
      subjectTitle="Thermodynamics (ATD)"
      title="Rankine Steam Cycle Modifications: Reheat & Feedwater Regeneration"
      tagline="Eliminate LP turbine moisture erosion with intermediate reheat and raise mean heat-addition temperature via Open Feedwater Heater extraction."
      regime={{
        label: `${RANKINE_LABELS[modType]} • η = ${res.etaThermalPct.toFixed(1)}% • x_exit = ${Math.min(1, res.xExit).toFixed(3)}`,
        tone: res.xExit < 0.88 ? 'critical' : etaDelta >= 0 ? 'expansion' : 'signal',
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
            label="Rankine Modification"
            value={params.modType}
            options={[
              { value: 'simple', label: 'Simple' },
              { value: 'reheat', label: 'Reheat' },
              { value: 'regen-ofwh', label: 'OFWH Regen' },
              { value: 'reheat-regen', label: 'Reheat+OFWH' },
            ]}
            onChange={(v) => setParam('modType', v)}
          />
          <SegmentedControl
            label="Plot View"
            value={params.plotMode}
            options={[
              { value: 'ts', label: 'T–s Steam Dome' },
              { value: 'sweep', label: 'η vs. P_int' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Boiler Pressure"
            symbol="P_boiler"
            value={params.pBoilerMpa}
            min={2.0}
            max={16.0}
            step={0.5}
            unit="MPa"
            precision={1}
            onChange={(v) => setParam('pBoilerMpa', v)}
          />
          <ParameterSlider
            label="Max Steam Temp"
            symbol="T_max"
            value={params.tMaxC}
            min={360}
            max={650}
            step={20}
            unit="°C"
            precision={0}
            onChange={(v) => setParam('tMaxC', v)}
          />
          {modType !== 'simple' && (
            <ParameterSlider
              label={hasRh ? 'Reheat / Extract Pressure' : 'OFWH Extraction Pressure'}
              symbol="P_int"
              value={params.pIntMpa}
              min={0.2}
              max={8.0}
              step={0.2}
              unit="MPa"
              precision={1}
              description={
                hasRegen
                  ? `OFWH steam bleed fraction y = ${(res.bleedFractionY * 100).toFixed(1)}%`
                  : `Expands to ${res.pIntMpa.toFixed(1)} MPa then reheats to ${res.tMaxC.toFixed(0)} °C`
              }
              onChange={(v) => setParam('pIntMpa', v)}
            />
          )}
          <ParameterSlider
            label="Condenser Pressure"
            symbol="P_cond"
            value={params.pCondKpa}
            min={5}
            max={60}
            step={5}
            unit="kPa"
            precision={0}
            onChange={(v) => setParam('pCondKpa', v)}
          />
          <ParameterSlider
            label="Turbine Isentropic Eff."
            symbol="η_T"
            value={params.etaTurbine}
            min={0.78}
            max={1.0}
            step={0.02}
            precision={2}
            onChange={(v) => setParam('etaTurbine', v)}
          />
        </>
      }
      primaryViz={
        <div className="space-y-3">
          <SvgStage
            viewBox="0 0 600 246"
            ariaLabel="Rankine steam power plant schematic showing boiler, HP/LP turbines, reheater, condenser, and open feedwater heater"
          >
            {/* Boiler */}
            <rect
              x="44"
              y="52"
              width="78"
              height="112"
              rx="6"
              fill="var(--phys-shock)"
              fillOpacity="0.2"
              stroke="var(--phys-shock)"
              strokeWidth="2"
            />
            <text
              x="83"
              y="102"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Boiler
            </text>
            <text
              x="83"
              y="118"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="9"
              fontFamily="monospace"
            >
              {res.pBoilerMpa.toFixed(1)} MPa
            </text>
            <text
              x="83"
              y="132"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="9"
              fontFamily="monospace"
            >
              {res.tMaxC.toFixed(0)} °C
            </text>

            {/* HP Turbine */}
            <polygon
              points="162,48 214,38 214,88 162,78"
              fill="var(--phys-expansion)"
              fillOpacity="0.22"
              stroke="var(--phys-expansion)"
              strokeWidth="2"
            />
            <text
              x="188"
              y="66"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRh || hasRegen ? 'HP Turb' : 'Turbine'}
            </text>

            {/* Reheater */}
            <rect
              x="148"
              y="108"
              width="76"
              height="32"
              rx="4"
              fill={hasRh ? 'var(--phys-shock)' : 'var(--bg-elevated)'}
              fillOpacity={hasRh ? '0.2' : '0.4'}
              stroke={hasRh ? 'var(--phys-shock)' : 'var(--border-subtle)'}
              strokeDasharray={hasRh ? undefined : '4 3'}
              strokeWidth="1.8"
            />
            <text
              x="186"
              y="128"
              textAnchor="middle"
              fill={hasRh ? 'var(--phys-shock)' : 'var(--text-muted)'}
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRh ? `Reheat (${res.tMaxC.toFixed(0)}°C)` : 'No Reheat'}
            </text>

            {/* LP Turbine */}
            <polygon
              points="254,44 316,32 316,96 254,84"
              fill="var(--phys-expansion)"
              fillOpacity="0.22"
              stroke="var(--phys-expansion)"
              strokeWidth="2"
            />
            <text
              x="285"
              y="67"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRh || hasRegen ? 'LP Turb' : 'Stage 2'}
            </text>

            {/* Condenser */}
            <rect
              x="252"
              y="148"
              width="78"
              height="44"
              rx="6"
              fill="var(--phys-theory)"
              fillOpacity="0.18"
              stroke="var(--phys-theory)"
              strokeWidth="2"
            />
            <text
              x="291"
              y="168"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              Condenser
            </text>
            <text
              x="291"
              y="182"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="9"
              fontFamily="monospace"
            >
              {res.pCondKpa} kPa
            </text>

            {/* Open Feedwater Heater */}
            <rect
              x="146"
              y="156"
              width="80"
              height="36"
              rx="5"
              fill={hasRegen ? 'var(--phys-signal)' : 'var(--bg-elevated)'}
              fillOpacity={hasRegen ? '0.22' : '0.45'}
              stroke={hasRegen ? 'var(--phys-signal)' : 'var(--border-subtle)'}
              strokeDasharray={hasRegen ? undefined : '4 3'}
              strokeWidth="2"
            />
            <text
              x="186"
              y="172"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {hasRegen ? 'OFWH Mixer' : 'Pump Line'}
            </text>
            <text
              x="186"
              y="185"
              textAnchor="middle"
              fill={hasRegen ? 'var(--phys-signal)' : 'var(--text-muted)'}
              fontSize="8.8"
              fontFamily="monospace"
            >
              {hasRegen ? `Bleed y = ${(res.bleedFractionY * 100).toFixed(1)}%` : '0% bleed'}
            </text>

            {/* Steam piping */}
            <polyline
              points="122,63 162,63"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="214,63 254,63"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="285,90 285,148"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="252,174 226,174"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            <polyline
              points="146,174 83,174 83,164"
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
            />
            {hasRegen && (
              <line
                x1="234"
                y1="63"
                x2="234"
                y2="162"
                stroke="var(--phys-signal)"
                strokeDasharray="4 2"
                strokeWidth="2"
              />
            )}

            {/* Right Card: Comparison Metrics */}
            <rect
              x="358"
              y="18"
              width="228"
              height="210"
              rx="8"
              fill="var(--bg-elevated)"
              stroke="var(--border-subtle)"
              strokeWidth="1.5"
            />
            <text
              x="370"
              y="38"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              Impact vs. Simple Rankine
            </text>
            <text x="370" y="62" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Thermal Eff. η_th:
            </text>
            <text
              x="574"
              y="62"
              textAnchor="end"
              fill="var(--phys-expansion)"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.etaThermalPct.toFixed(2)}% ({etaDelta >= 0 ? '+' : ''}
              {etaDelta.toFixed(2)})
            </text>
            <text x="370" y="84" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Boiler Net Work w_net:
            </text>
            <text
              x="574"
              y="84"
              textAnchor="end"
              fill={wDelta >= 0 ? 'var(--phys-signal)' : 'var(--phys-shock)'}
              fontSize="10.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.wNetKjKg.toFixed(0)} kJ/kg ({wDelta >= 0 ? '+' : ''}
              {wDelta.toFixed(0)})
            </text>
            <text x="370" y="106" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Exhaust Dryness x_exit:
            </text>
            <text
              x="574"
              y="106"
              textAnchor="end"
              fill={res.xExit < 0.88 ? 'var(--phys-critical)' : 'var(--phys-expansion)'}
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              {res.xExit <= 1 ? res.xExit.toFixed(3) : 'Superheated'}
            </text>
            <text x="370" y="128" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
              Mean T_add:
            </text>
            <text
              x="574"
              y="128"
              textAnchor="end"
              fill="var(--text-primary)"
              fontSize="10.5"
              fontFamily="monospace"
            >
              {res.meanTempHeatAddK.toFixed(0)} K (vs {res.simpleBaselineMeanTempK.toFixed(0)} K)
            </text>
            <rect
              x="370"
              y="144"
              width="204"
              height="72"
              rx="6"
              fill="var(--bg-surface)"
              stroke="var(--border-subtle)"
            />
            <text
              x="378"
              y="160"
              fill="var(--phys-expansion)"
              fontSize="9.2"
              fontFamily="monospace"
              fontWeight="700"
            >
              Why It Works:
            </text>
            <text
              x="378"
              y="176"
              fill="var(--text-secondary)"
              fontSize="8.8"
              fontFamily="monospace"
            >
              {modType === 'reheat'
                ? 'Reheat lifts x_exit above ~0.88 & ↑w_net'
                : modType === 'regen-ofwh'
                  ? 'OFWH raises T_mean -> ↑η_th even as w_net ↓!'
                  : modType === 'reheat-regen'
                    ? 'Best plant balance: high η_th + dry exhaust'
                    : 'Base cycle suffers wet LP blade erosion'}
            </text>
            <text x="378" y="192" fill="var(--text-muted)" fontSize="8.6" fontFamily="monospace">
              Carnot Ceiling: {res.etaCarnotPct.toFixed(1)}%
            </text>
          </SvgStage>

          {/* 4-Configuration Comparison Table */}
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <h3
              className="mb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-primary)' }}
            >
              Rankine Modifications Matrix (P_boiler = {res.pBoilerMpa} MPa, T_max ={' '}
              {res.tMaxC.toFixed(0)} °C, P_int = {res.pIntMpa.toFixed(1)} MPa)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse font-mono text-xs">
                <thead>
                  <tr
                    className="border-b text-left text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <th className="py-1.5 pr-3">Cycle Modification</th>
                    <th className="py-1.5 pr-3">η_th (%)</th>
                    <th className="py-1.5 pr-3">w_net (kJ/kg boiler)</th>
                    <th className="py-1.5 pr-3">Mean T_add</th>
                    <th className="py-1.5 pr-3">Exit Dryness x</th>
                    <th className="py-1.5">Bleed y</th>
                  </tr>
                </thead>
                <tbody>
                  {compareRows.map((row) => {
                    const isActive = row.mode === modType;
                    return (
                      <tr
                        key={row.mode}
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
                          {row.tMeanK.toFixed(0)} K
                        </td>
                        <td
                          className="py-1.5 pr-3"
                          style={{
                            color:
                              row.xExit < 0.88 ? 'var(--phys-critical)' : 'var(--phys-expansion)',
                          }}
                        >
                          {row.xExit <= 1 ? row.xExit.toFixed(3) : 'Superheated'}
                        </td>
                        <td className="py-1.5" style={{ color: 'var(--text-secondary)' }}>
                          {row.bleedY > 0 ? `${(row.bleedY * 100).toFixed(1)}%` : '—'}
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
        params.plotMode === 'ts' ? (
          <Plot2D
            title="Modified Rankine Cycle vs. Simple Rankine on T–s Steam Dome"
            xLabel="Specific Entropy s [kJ/(kg·K)]"
            yLabel="Temperature T [°C]"
            series={[
              {
                id: 'dome',
                label: 'Saturation Dome',
                points: domePoints,
                color: 'var(--text-muted)',
                dashed: true,
              },
              {
                id: 'ts-mod',
                label: RANKINE_LABELS[modType],
                points: tsActive,
                color: 'var(--phys-signal)',
              },
              ...(modType !== 'simple'
                ? [
                    {
                      id: 'ts-simple',
                      label: 'Simple Rankine Ref',
                      points: tsSimple,
                      color: 'var(--phys-shock)',
                      dashed: true,
                    },
                  ]
                : []),
            ]}
          />
        ) : (
          <Plot2D
            title="Cycle Thermal Efficiency η_th vs. Intermediate Reheat / Extraction Pressure P_int"
            xLabel="Intermediate Pressure P_int [MPa]"
            yLabel="Thermal Efficiency η_th [%]"
            series={[
              {
                id: 'pint-eta',
                label: `${RANKINE_LABELS[modType]} η(P_int)`,
                points: sweepEta,
                color: 'var(--phys-expansion)',
              },
            ]}
            referenceLines={[
              {
                axis: 'y',
                value: res.simpleBaselineEtaPct,
                label: `Simple Baseline (${res.simpleBaselineEtaPct.toFixed(1)}%)`,
                color: 'var(--text-muted)',
              },
            ]}
            markers={[
              {
                x: res.pIntMpa,
                y: res.etaThermalPct,
                label: `Active (${res.pIntMpa.toFixed(1)} MPa, ${res.etaThermalPct.toFixed(1)}%)`,
                color: 'var(--phys-signal)',
              },
            ]}
          />
        )
      }
      telemetry={[
        {
          label: 'Thermal Eff.',
          symbol: 'η_th',
          value: res.etaThermalPct.toFixed(2),
          unit: '%',
          tone: 'expansion',
          sublabel: `Simple: ${res.simpleBaselineEtaPct.toFixed(2)}%`,
        },
        {
          label: 'Net Work / kg Boiler',
          symbol: 'w_net',
          value: res.wNetKjKg.toFixed(0),
          unit: 'kJ/kg',
          tone: 'signal',
          sublabel: `Simple: ${res.simpleBaselineWNetKjKg.toFixed(0)} kJ/kg`,
        },
        {
          label: 'LP Exhaust Dryness',
          symbol: 'x_exit',
          value: res.xExit <= 1 ? res.xExit.toFixed(3) : 'Sup.',
          tone: res.xExit < 0.88 ? 'critical' : 'expansion',
          sublabel: `Simple x: ${res.simpleBaselineXExit.toFixed(3)}`,
        },
        {
          label: 'Mean Heat-Add T',
          symbol: 'T_m',
          value: res.meanTempHeatAddK.toFixed(0),
          unit: 'K',
          tone: 'theory',
          sublabel: hasRegen
            ? `Bleed y = ${(res.bleedFractionY * 100).toFixed(1)}%`
            : `q_in = ${res.qInKjKg.toFixed(0)} kJ/kg`,
        },
      ]}
      intuition={
        <>
          <p>
            <strong>Reheating</strong> expands boiler steam partway to P_int, sends it back to the
            boiler to reach T_max, and finishes expanding in the LP turbine. That primary fix keeps
            exhaust dryness above ~0.88 (preventing droplet erosion on LP blades) and boosts
            w_net—while efficiency gains depend on choosing P_int high enough so reheat stays at
            high average temperature!
          </p>
          <p>
            <strong>Regeneration (Open Feedwater Heater)</strong> bleeds fraction y of partially
            expanded steam to preheat cold condenser water internally before the boiler. Even though
            bled steam misses the LP turbine (making w_net per kg boiler steam <em>drop</em>),
            eliminating low-temperature external heating cuts q_in faster—raising{' '}
            <strong>mean heat-addition temperature T_m and cycle efficiency η_th</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'Open Feedwater Heater Mass/Energy Balance & Mean Temperature Efficiency',
          symbolicLatex:
            'y = \\frac{h_{f,\\text{int}} - h_2}{h_{\\text{ext}} - h_2}, \\qquad \\eta_{\\text{Rankine}} \\approx 1 - \\frac{T_{\\text{cond}}}{T_m}',
          liveLatex: `y = ${(res.bleedFractionY * 100).toFixed(1)}\\%, \\quad T_m = ${res.meanTempHeatAddK.toFixed(0)}\\text{ K}, \\quad \\eta_{\\text{th}} = ${res.etaThermalPct.toFixed(2)}\\%`,
        },
      ]}
      derivations={[
        {
          title: 'Why OFWH Raises Efficiency Even Though Net Work per kg Boiler Steam Drops',
          explanation:
            'Only (1 − y) kg expands through the LP turbine, so w_net per kg of boiler mass decreases. However, feedwater enters the boiler hot at h_{f,int} rather than cold at h_cond, slashing boiler heat addition q_in proportionally more than w_net drops.',
          latex:
            '\\frac{\\Delta q_{\\text{in}}}{q_{\\text{in}}} > \\frac{\\Delta w_{\\text{net}}}{w_{\\text{net}}} \\implies \\eta_{\\text{OFWH}} > \\eta_{\\text{simple}}',
        },
      ]}
      assumptions={[
        {
          title: 'Ideal Open Feedwater Heater Mixing to Saturated Liquid',
          detail:
            'Assumes bled steam (y) and subcooled condensate (1 − y) mix at constant P_int and exit strictly as saturated liquid (h_f,int).',
        },
      ]}
      applications={[
        {
          title: 'Subcritical & Supercritical Thermal Power Plants',
          domain: 'Steam Generation (500+ MW)',
          description:
            'Modern steam stations pair single/double reheat with 5–8 feedwater heater extraction stages to achieve ~40–46% plant efficiency and dry LP exhaust.',
        },
      ]}
      questions={[
        {
          id: 'rkm-q1',
          prompt:
            'Adding an ideal Open Feedwater Heater (regeneration) to a Rankine cycle with fixed boiler/condenser conditions results in:',
          options: [
            'Both thermal efficiency and net work per kg boiler steam increasing',
            'Thermal efficiency increasing even though net work per kg of boiler steam decreases',
            'Thermal efficiency decreasing because bled steam skips the LP turbine',
            'Lower mean temperature of heat addition T_m',
          ],
          correctIndex: 1,
          explanation:
            'Because bleed fraction y leaves before the LP turbine, w_net per kg boiler steam decreases slightly; however, boiler preheating cuts external q_in more steeply (raising T_m), boosting η_th.',
          scenarioLabel: 'Compare OFWH vs Simple',
          scenarioParams: { modType: 'regen-ofwh', plotMode: 'ts', pBoilerMpa: 10, pIntMpa: 1.0 },
        },
        {
          id: 'rkm-q2',
          prompt:
            'What is the primary mechanical/metallurgical reason steam turbines employ intermediate reheating between HP and LP stages?',
          options: [
            'To reduce condenser pressure below triple-point vacuum',
            'To raise steam dryness fraction x at LP turbine exit above ~0.88 and prevent liquid droplet blade erosion',
            'To decrease pump back-work ratio below 50%',
            'To avoid using feedwater heaters',
          ],
          correctIndex: 1,
          explanation:
            'Expanding very high-pressure steam directly to condenser pressure produces excessive moisture (x < 0.85). Reheating shifts expansion right on the T–s chart, keeping exit steam much drier.',
          scenarioLabel: 'Load Reheat T–s Dome',
          scenarioParams: { modType: 'reheat', plotMode: 'ts', pBoilerMpa: 10, pIntMpa: 1.0 },
        },
        {
          id: 'rkm-nat-1',
          prompt:
            'In an ideal Open Feedwater Heater, extracted steam enters with h_ext = 2800 kJ/kg, subcooled condensate enters with h₂ = 200 kJ/kg, and saturated liquid exits at h_f = 720 kJ/kg. What bleed fraction y (in %) is extracted?',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 20.0,
            toleranceAbs: 0.5,
            unit: '%',
          },
          explanation:
            'y = (h_f − h₂) / (h_ext − h₂) = (720 − 200) / (2800 − 200) = 520 / 2600 = 0.20 = 20.0%.',
          scenarioLabel: 'Open OFWH Plant View',
          scenarioParams: { modType: 'regen-ofwh', plotMode: 'ts', pBoilerMpa: 10, pIntMpa: 1.0 },
        },
      ]}
      references={[
        {
          citation: 'Y. A. Çengel & M. A. Boles, Thermodynamics: An Engineering Approach',
          detail: 'Chapter 10: Reheat and Regenerative Rankine Vapor Cycles.',
        },
      ]}
      validationSummary="Verified Rankine reheat exhaust-dryness increase and OFWH T_mean / efficiency rise alongside net-work-per-kg reduction in Vitest."
    />
  );
}
