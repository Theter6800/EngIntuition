import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solvePumpCavitation } from '@/physics/fluids/pumpCavitation';

interface CavitationParams extends Record<string, number | boolean | string> {
  plotMode: string;
  suctionTankPressureKpa: number;
  suctionLiftZM: number;
  liquidTempC: number;
  suctionPipeLossHfM: number;
  flowRateLs: number;
  pumpTotalHeadM: number;
}

const SCHEMA: ParamSchema<CavitationParams> = {
  plotMode: { type: 'string', default: 'streamline', options: ['streamline', 'npsh-curve'] },
  suctionTankPressureKpa: { type: 'number', default: 101.3, min: 35, max: 180, step: 1 },
  suctionLiftZM: { type: 'number', default: 3.0, min: -3.5, max: 8.5, step: 0.5 },
  liquidTempC: { type: 'number', default: 25, min: 10, max: 95, step: 5 },
  suctionPipeLossHfM: { type: 'number', default: 1.2, min: 0.2, max: 4.5, step: 0.2 },
  flowRateLs: { type: 'number', default: 50, min: 10, max: 120, step: 5 },
  pumpTotalHeadM: { type: 'number', default: 35, min: 10, max: 70, step: 5 },
};

const PRESETS: ScenarioPreset<CavitationParams>[] = [
  {
    id: 'safe-cold',
    label: 'Safe Cold Water Suction (25 °C, z_s = 3 m)',
    params: {
      plotMode: 'streamline',
      suctionTankPressureKpa: 101.3,
      suctionLiftZM: 3.0,
      liquidTempC: 25,
      suctionPipeLossHfM: 1.2,
      flowRateLs: 50,
      pumpTotalHeadM: 35,
    },
  },
  {
    id: 'low-suction-cav',
    label: 'Low Suction Pressure Onset (T = 25 °C, P_tank = 52 kPa)',
    params: {
      plotMode: 'streamline',
      suctionTankPressureKpa: 52,
      suctionLiftZM: 3.0,
      liquidTempC: 25,
      suctionPipeLossHfM: 1.2,
      flowRateLs: 50,
      pumpTotalHeadM: 35,
    },
  },
  {
    id: 'hot-water-flash',
    label: 'Hot Water Flash Cavitation (85 °C Boiler Feed)',
    params: {
      plotMode: 'streamline',
      suctionTankPressureKpa: 101.3,
      suctionLiftZM: 3.0,
      liquidTempC: 85,
      suctionPipeLossHfM: 1.2,
      flowRateLs: 50,
      pumpTotalHeadM: 35,
    },
  },
  {
    id: 'excess-flow-npsh',
    label: 'High Flow Runout (Q = 95 L/s, NPSH_A < NPSH_R)',
    params: {
      plotMode: 'npsh-curve',
      suctionTankPressureKpa: 101.3,
      suctionLiftZM: 3.0,
      liquidTempC: 25,
      suctionPipeLossHfM: 1.2,
      flowRateLs: 95,
      pumpTotalHeadM: 35,
    },
  },
];

export function PumpCavitationExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const res = useMemo(
    () =>
      solvePumpCavitation(
        params.suctionTankPressureKpa,
        params.suctionLiftZM,
        params.liquidTempC,
        params.suctionPipeLossHfM,
        params.flowRateLs,
        params.pumpTotalHeadM,
      ),
    [
      params.suctionTankPressureKpa,
      params.suctionLiftZM,
      params.liquidTempC,
      params.suctionPipeLossHfM,
      params.flowRateLs,
      params.pumpTotalHeadM,
    ],
  );

  const streamlinePts = useMemo(
    () =>
      res.streamlineProfile.slice(0, 5).map((p) => ({
        x: p.stationIdx,
        y: Math.min(180, p.absPressureKpa),
      })),
    [res.streamlineProfile],
  );

  const npshAvailPts = useMemo(
    () => res.npshVsFlowCurve.map((p) => ({ x: p.flowRateLs, y: p.npshAvailableM })),
    [res.npshVsFlowCurve],
  );
  const npshReqPts = useMemo(
    () => res.npshVsFlowCurve.map((p) => ({ x: p.flowRateLs, y: p.npshRequiredM })),
    [res.npshVsFlowCurve],
  );

  const isCavitating = res.cavitationRegime === 'cavitating';
  const isIncipient = res.cavitationRegime === 'incipient';
  const statusColor = isCavitating
    ? 'var(--phys-critical)'
    : isIncipient
      ? 'var(--phys-shock)'
      : 'var(--phys-expansion)';

  const regimeText = isCavitating
    ? `CAVITATING (P_eye = ${res.impellerEyeMinAbsKpa.toFixed(1)} ≤ P_v = ${res.vaporPressureKpa.toFixed(1)} kPa)`
    : isIncipient
      ? `Incipient Cavitation Margin (ΔNPSH = ${res.npshMarginM.toFixed(2)} m)`
      : `Safe Operation (NPSH_A = ${res.npshAvailableM.toFixed(2)} m > NPSH_R = ${res.npshRequiredM.toFixed(2)} m)`;

  // Pump elevation in SVG shifts subtly with z_s (-3.5..8.5 m)
  const tankWaterY = 186 - ((4 - params.suctionLiftZM) / 12) * 34;

  return (
    <ExplainerShell
      subjectId="fluid-mechanics"
      subjectTitle="Fluid Mechanics & Machinery"
      title="Centrifugal Pump Cavitation, NPSH & Suction Pressure"
      tagline="Drop suction pressure, raise liquid temperature, or increase lift z_s to watch local impeller-eye absolute pressure fall to vapour pressure P_v(T)."
      regime={{
        label: regimeText,
        tone: isCavitating ? 'critical' : isIncipient ? 'shock' : 'expansion',
        pulse: isCavitating,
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
            label="Diagnostic Plot"
            value={params.plotMode}
            options={[
              { value: 'streamline', label: 'Local Pressure P(s) vs P_v' },
              { value: 'npsh-curve', label: 'NPSH_A vs. NPSH_R (Q)' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          <ParameterSlider
            label="Suction Tank / Sump Pressure"
            symbol="P_tank"
            value={params.suctionTankPressureKpa}
            min={35}
            max={180}
            step={1}
            unit="kPa"
            precision={1}
            description={`101.3 kPa = sea-level open sump | Max allowable lift z_max = ${res.maxAllowableSuctionLiftM.toFixed(2)} m`}
            onChange={(v) => setParam('suctionTankPressureKpa', v)}
          />
          <ParameterSlider
            label="Suction Lift"
            symbol="z_s"
            value={params.suctionLiftZM}
            min={-3.5}
            max={8.5}
            step={0.5}
            unit="m"
            precision={1}
            description={
              params.suctionLiftZM < 0
                ? 'Negative z_s = flooded suction (tank above pump eye)'
                : 'Positive z_s = pump sits above sump liquid surface'
            }
            onChange={(v) => setParam('suctionLiftZM', v)}
          />
          <ParameterSlider
            label="Liquid Temperature"
            symbol="T"
            value={params.liquidTempC}
            min={10}
            max={95}
            step={5}
            unit="°C"
            precision={0}
            description={`Saturation vapour pressure P_v(T) = ${res.vaporPressureKpa.toFixed(2)} kPa (${res.vaporHeadM.toFixed(2)} m head)`}
            onChange={(v) => setParam('liquidTempC', v)}
          />
          <ParameterSlider
            label="Flow Rate"
            symbol="Q"
            value={params.flowRateLs}
            min={10}
            max={120}
            step={5}
            unit="L/s"
            precision={0}
            description={`NPSH_R increases quadratically with Q (${res.npshRequiredM.toFixed(2)} m here)`}
            onChange={(v) => setParam('flowRateLs', v)}
          />
          <ParameterSlider
            label="Nominal Suction Pipe Loss"
            symbol="h_f,s"
            value={params.suctionPipeLossHfM}
            min={0.2}
            max={4.5}
            step={0.2}
            unit="m"
            precision={1}
            onChange={(v) => setParam('suctionPipeLossHfM', v)}
          />
          <ParameterSlider
            label="Pump Total Head"
            symbol="H"
            value={params.pumpTotalHeadM}
            min={10}
            max={70}
            step={5}
            unit="m"
            precision={0}
            description={`Thoma σ = ${res.thomaSigma.toFixed(3)} vs σ_c = ${res.thomaCriticalSigma.toFixed(3)}`}
            onChange={(v) => setParam('pumpTotalHeadM', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 246"
          ariaLabel="Centrifugal pump suction system, impeller eye vapour bubble check, and NPSH margin"
        >
          {/* Sump Tank */}
          <rect
            x="40"
            y="148"
            width="116"
            height="82"
            rx="4"
            fill="var(--bg-elevated)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <rect
            x="42"
            y={Math.max(154, tankWaterY)}
            width="112"
            height={228 - Math.max(154, tankWaterY)}
            fill="var(--phys-theory)"
            fillOpacity="0.24"
          />
          <line
            x1="42"
            y1={Math.max(154, tankWaterY)}
            x2="154"
            y2={Math.max(154, tankWaterY)}
            stroke="var(--phys-theory)"
            strokeWidth="2"
          />
          <text
            x="98"
            y="138"
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
          >
            Sump: {res.suctionTankPressureKpa.toFixed(1)} kPa
          </text>
          <text
            x="98"
            y="216"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="9.5"
            fontFamily="monospace"
          >
            T = {res.liquidTempC} °C (P_v={res.vaporPressureKpa.toFixed(1)})
          </text>

          {/* Suction Pipe rising z_s to Impeller Eye */}
          <polyline
            points={`112,${Math.min(220, tankWaterY + 12)} 112,86 218,86`}
            fill="none"
            stroke="var(--phys-theory)"
            strokeWidth="12"
            strokeOpacity="0.3"
          />
          <polyline
            points={`112,${Math.min(220, tankWaterY + 12)} 112,86 218,86`}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />

          {/* Lift dimension indicator */}
          <line
            x1="168"
            y1="86"
            x2="168"
            y2={Math.max(154, tankWaterY)}
            stroke="var(--text-muted)"
            strokeDasharray="3 3"
            strokeWidth="1.5"
          />
          <text
            x="174"
            y="132"
            fill="var(--text-secondary)"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="600"
          >
            z_s = {res.suctionLiftZM.toFixed(1)} m
          </text>

          {/* Centrifugal Pump Volute & Impeller */}
          <circle
            cx="264"
            cy="86"
            r="48"
            fill="var(--bg-elevated)"
            stroke={statusColor}
            strokeWidth="3"
          />
          {/* Discharge Pipe up */}
          <rect
            x="294"
            y="18"
            width="18"
            height="42"
            fill="var(--phys-expansion)"
            fillOpacity="0.22"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <text
            x="320"
            y="34"
            fill="var(--phys-expansion)"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            Discharge (+{res.pumpTotalHeadM} m)
          </text>

          {/* Impeller Eye */}
          <circle
            cx="264"
            cy="86"
            r="22"
            fill={statusColor}
            fillOpacity="0.18"
            stroke={statusColor}
            strokeWidth="2"
          />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={264 + Math.cos(rad) * 18}
                y1={86 + Math.sin(rad) * 18}
                x2={264 + Math.cos(rad + 0.45) * 43}
                y2={86 + Math.sin(rad + 0.45) * 43}
                stroke="var(--text-secondary)"
                strokeWidth="2"
              />
            );
          })}

          {/* Vapour Bubbles at Impeller Eye if Incipient / Cavitating */}
          {(isCavitating || isIncipient) &&
            [
              [-8, -6, 3.8],
              [6, -9, 3.2],
              [10, 4, 4.2],
              [-5, 9, 3.5],
              [0, 1, 4.8],
              ...(isCavitating
                ? [
                    [-16, 2, 3.0],
                    [16, -3, 3.4],
                    [2, -16, 2.8],
                  ]
                : []),
            ].map(([dx, dy, r], idx) => (
              <circle
                key={`bub-${idx}`}
                cx={264 + dx}
                cy={86 + dy}
                r={r}
                fill="var(--bg-surface)"
                stroke={statusColor}
                strokeWidth="1.8"
              />
            ))}

          <text
            x="264"
            y="152"
            textAnchor="middle"
            fill={statusColor}
            fontSize="10.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            {isCavitating
              ? 'VAPOUR BUBBLES FORMING!'
              : isIncipient
                ? 'LOW SUCTION MARGIN'
                : 'ALL LIQUID (NO BUBBLES)'}
          </text>
          <text
            x="264"
            y="168"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="9.5"
            fontFamily="monospace"
          >
            P_eye,min = {res.impellerEyeMinAbsKpa.toFixed(1)} kPa vs P_v ={' '}
            {res.vaporPressureKpa.toFixed(1)} kPa
          </text>

          {/* Right Panel: Cavitation Criterion & NPSH Margin */}
          <rect
            x="366"
            y="18"
            width="220"
            height="212"
            rx="8"
            fill="var(--bg-elevated)"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <text
            x="378"
            y="38"
            fill="var(--text-primary)"
            fontSize="10.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            Cavitation Criterion Check
          </text>

          <text x="378" y="62" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
            Available NPSH_A:
          </text>
          <text
            x="574"
            y="62"
            textAnchor="end"
            fill={statusColor}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            {res.npshAvailableM.toFixed(2)} m
          </text>

          <text x="378" y="84" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
            Required NPSH_R:
          </text>
          <text
            x="574"
            y="84"
            textAnchor="end"
            fill="var(--text-primary)"
            fontSize="10.5"
            fontFamily="monospace"
          >
            {res.npshRequiredM.toFixed(2)} m
          </text>

          <text x="378" y="106" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
            Margin (NPSH_A − NPSH_R):
          </text>
          <text
            x="574"
            y="106"
            textAnchor="end"
            fill={statusColor}
            fontSize="11"
            fontFamily="monospace"
            fontWeight="700"
          >
            {res.npshMarginM >= 0 ? '+' : ''}
            {res.npshMarginM.toFixed(2)} m
          </text>

          <text x="378" y="128" fill="var(--text-secondary)" fontSize="10" fontFamily="monospace">
            Max Suction Lift z_max:
          </text>
          <text
            x="574"
            y="128"
            textAnchor="end"
            fill="var(--phys-theory)"
            fontSize="10.5"
            fontFamily="monospace"
            fontWeight="600"
          >
            {res.maxAllowableSuctionLiftM.toFixed(2)} m
          </text>

          <rect
            x="378"
            y="144"
            width="196"
            height="72"
            rx="6"
            fill="var(--bg-surface)"
            stroke={statusColor}
            strokeWidth="1.2"
          />
          <text
            x="386"
            y="160"
            fill={statusColor}
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            Onset Condition (at const. T):
          </text>
          <text x="386" y="176" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
            Local P_abs drops to P_v(T).
          </text>
          <text x="386" y="191" fill="var(--text-secondary)" fontSize="9" fontFamily="monospace">
            Bubbles form at eye &amp; implode
          </text>
          <text
            x="386"
            y="205"
            fill="var(--text-primary)"
            fontSize="9"
            fontFamily="monospace"
            fontWeight="600"
          >
            on high-pressure impeller blades!
          </text>
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'streamline' ? (
          <Plot2D
            title="Absolute Static Pressure Along Suction Path vs. Liquid Vapour Pressure P_v(T)"
            xLabel="Station (0=Sump, 2=Flange, 3=Impeller Eye Minimum, 4=Vanes)"
            yLabel="Absolute Pressure P_abs [kPa]"
            series={[
              {
                id: 'p-streamline',
                label: 'Local Liquid P_abs(s)',
                points: streamlinePts,
                color: statusColor,
              },
            ]}
            referenceLines={[
              {
                axis: 'y',
                value: res.vaporPressureKpa,
                label: `Vapour Pressure P_v(${res.liquidTempC}°C) = ${res.vaporPressureKpa.toFixed(1)} kPa`,
                color: 'var(--phys-critical)',
              },
              {
                axis: 'y',
                value: 101.325,
                label: 'Atmospheric (101.3 kPa)',
                color: 'var(--text-muted)',
              },
            ]}
            markers={[
              {
                x: 3,
                y: Math.min(180, res.impellerEyeMinAbsKpa),
                label: `Impeller Eye (${res.impellerEyeMinAbsKpa.toFixed(1)} kPa)`,
                color: statusColor,
              },
            ]}
            xDomain={[0, 4]}
            yDomain={[0, Math.max(125, Math.ceil(res.suctionTankPressureKpa * 1.15))]}
          />
        ) : (
          <Plot2D
            title="Available NPSH_A vs. Required NPSH_R Across Flow Rate Q"
            xLabel="Pump Discharge Q [L/s]"
            yLabel="Net Positive Suction Head [m]"
            series={[
              {
                id: 'npsh-a',
                label: 'NPSH Available (System)',
                points: npshAvailPts,
                color: 'var(--phys-expansion)',
              },
              {
                id: 'npsh-r',
                label: 'NPSH Required (Pump)',
                points: npshReqPts,
                color: 'var(--phys-critical)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: res.flowRateLs,
                y: res.npshAvailableM,
                label: `Q=${res.flowRateLs} L/s (Margin ${res.npshMarginM.toFixed(1)} m)`,
                color: statusColor,
              },
            ]}
            xDomain={[10, 120]}
          />
        )
      }
      telemetry={[
        {
          label: 'Impeller Eye Min P',
          symbol: 'P_eye,abs',
          value: res.impellerEyeMinAbsKpa.toFixed(1),
          unit: 'kPa',
          tone: isCavitating ? 'critical' : 'signal',
          sublabel: `P_v(${res.liquidTempC}°C) = ${res.vaporPressureKpa.toFixed(2)} kPa`,
        },
        {
          label: 'Available NPSH',
          symbol: 'NPSH_A',
          value: res.npshAvailableM.toFixed(2),
          unit: 'm',
          tone: statusColor === 'var(--phys-expansion)' ? 'expansion' : 'critical',
          sublabel: `Required NPSH_R = ${res.npshRequiredM.toFixed(2)} m`,
        },
        {
          label: 'Thoma Factor',
          symbol: 'σ = NPSH_A / H',
          value: res.thomaSigma.toFixed(3),
          tone: res.thomaSigma > res.thomaCriticalSigma ? 'expansion' : 'critical',
          sublabel: `Critical σ_c = ${res.thomaCriticalSigma.toFixed(3)}`,
        },
        {
          label: 'Max Suction Lift',
          symbol: 'z_max',
          value: res.maxAllowableSuctionLiftM.toFixed(2),
          unit: 'm',
          tone: 'theory',
          sublabel: `Current z_s = ${res.suctionLiftZM.toFixed(1)} m`,
        },
      ]}
      intuition={
        <>
          <p>
            A centrifugal pump cannot pull water up with &quot;suction force&quot;—ambient tank
            pressure P_tank pushes the liquid up into the low-pressure impeller eye. Along the way,
            elevation lift z_s, pipe friction h_f,s, and local acceleration into the eye drop the
            liquid&apos;s static pressure sharply.
          </p>
          <p>
            <strong>
              Cavitation begins the moment local absolute liquid pressure falls to the liquid&apos;s
              saturation vapour pressure P_v(T)!
            </strong>{' '}
            Even at constant temperature (so P_v is unchanged), dropping suction pressure, raising
            lift z_s, or overspeeding flow Q pushes the eye trough down to P_v, flashing cold liquid
            into destructive imploding vapour bubbles.
          </p>
        </>
      }
      equations={[
        {
          title: 'Available NPSH & Cavitation Incipience Criterion',
          symbolicLatex:
            '\\text{NPSH}_A = \\frac{P_{\\text{tank}} - P_v(T)}{\\rho g} - z_s - h_{f,s} \\ge \\text{NPSH}_R \\iff P_{\\text{eye,abs}} \\ge P_v(T)',
          liveLatex: `\\text{NPSH}_A = ${res.npshAvailableM.toFixed(2)}\\text{ m}, \\quad \\text{NPSH}_R = ${res.npshRequiredM.toFixed(2)}\\text{ m}, \\quad P_{\\text{eye}} = ${res.impellerEyeMinAbsKpa.toFixed(1)}\\text{ kPa}`,
        },
      ]}
      derivations={[
        {
          title: 'Why Both Suction Pressure Drop and Liquid Heating Trigger Cavitation',
          explanation:
            'From Bernoulli between the sump free surface and the impeller eye minimum pressure point, NPSH_A measures how many meters above vapour head the eye stays. Either lowering P_tank (numerator drops) or heating liquid (P_v rises exponentially) shrinks NPSH_A until NPSH_A = NPSH_R (P_eye,abs ≈ P_v).',
          latex:
            'z_{\\max} = \\frac{P_{\\text{tank}} - P_v(T)}{\\rho g} - h_{f,s} - \\text{NPSH}_R',
        },
      ]}
      assumptions={[
        {
          title: 'Degassed Pure Water Saturation Curve (Magnus–Tetens)',
          detail:
            'Uses degassed pure-water Pv(T). Dissolved air or volatile hydrocarbons release gases earlier and require higher NPSH margins.',
        },
      ]}
      applications={[
        {
          title: 'Boiler Feed Pumps & Condenser Hotwell Placement',
          domain: 'Thermal Power Plants',
          description:
            'Because saturation condensate is already at P_v, boiler feed pumps use deep negative z_s (flooded vertical barrel or booster pumps) to provide positive NPSH_A.',
        },
      ]}
      questions={[
        {
          id: 'cav-q1',
          prompt:
            'A centrifugal pump operates at constant rotational speed. If the suction pressure decreases sufficiently while the liquid temperature remains unchanged, which condition indicates the onset of cavitation?',
          options: [
            'The local absolute liquid pressure exceeds atmospheric pressure.',
            'The delivery pressure becomes equal to the suction pressure.',
            'The local absolute liquid pressure falls to approximately the vapour pressure of the liquid.',
            'The velocity of liquid at the impeller inlet becomes zero.',
          ],
          correctIndex: 2,
          explanation:
            'Cavitation starts when local absolute pressure at the impeller eye (suction zone) drops to the liquid saturation vapour pressure Pv(T) at that temperature, forming vapour bubbles that later implode violently.',
          scenarioLabel: 'Trigger Low Suction Cavitation',
          scenarioParams: {
            plotMode: 'streamline',
            suctionTankPressureKpa: 52,
            suctionLiftZM: 3.0,
            liquidTempC: 25,
          },
        },
        {
          id: 'cav-q2',
          prompt:
            'Why must boiler feedwater pumps handling hot water at 85 °C operate with flooded suction (negative z_s), whereas cold water at 25 °C easily tolerates 4 m of suction lift?',
          options: [
            'Hot water viscosity becomes infinite near 85 °C',
            'Saturation vapour pressure Pv rises sharply with temperature (~57.8 kPa at 85 °C vs 3.17 kPa at 25 °C), erasing NPSH_A',
            'Impeller rotational speed drops automatically with hot water',
            'Atmospheric pressure doubles above hot tanks',
          ],
          correctIndex: 1,
          explanation:
            'At 85 °C, Pv ≈ 57.8 kPa consumes nearly 6 meters of atmospheric head, leaving insufficient margin for lift z_s and pipe losses.',
          scenarioLabel: 'Load 85 °C Hot Water Flash',
          scenarioParams: {
            plotMode: 'streamline',
            suctionTankPressureKpa: 101.3,
            suctionLiftZM: 3.0,
            liquidTempC: 85,
          },
        },
        {
          id: 'cav-nat-1',
          prompt:
            'Water at 25 °C (ρ ≈ 998 kg/m³, Pv = 3.17 kPa) is pumped from an open atmospheric tank (P_tank = 101.3 kPa) with suction lift z_s = 3.0 m and suction pipe friction loss h_f,s = 1.2 m (g = 9.80665 m/s²). Calculate Available NPSH_A (in meters).',
          options: [],
          correctIndex: 0,
          natAnswer: {
            target: 5.83,
            toleranceAbs: 0.15,
            unit: 'm',
          },
          explanation:
            'NPSH_A = (101.3 − 3.17) / (0.998 × 9.80665) − 3.0 − 1.2 = 10.027 − 4.2 = 5.83 m.',
          scenarioLabel: 'Load Safe Cold Preset',
          scenarioParams: {
            plotMode: 'streamline',
            suctionTankPressureKpa: 101.3,
            suctionLiftZM: 3.0,
            liquidTempC: 25,
            suctionPipeLossHfM: 1.2,
            flowRateLs: 50,
          },
        },
      ]}
      references={[
        {
          citation: 'R. K. Bansal / S. K. Som, Fluid Mechanics & Hydraulic Machines',
          detail:
            'Centrifugal pump cavitation, NPSH_A, Thoma’s cavitation factor σ, and max suction lift.',
        },
      ]}
      validationSummary="Verified impeller-eye Pv(T) cavitation threshold, temperature & lift monotonicity of NPSH_A, and z_max in Vitest."
    />
  );
}
