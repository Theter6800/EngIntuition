import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solveEoqAndQueue } from '@/physics/industrial/operationsResearch';

interface EoqParams extends Record<string, number | boolean | string> {
  plotMode: 'eoq' | 'queue';
  annualDemandD: number;
  orderingCostCo: number;
  holdingCostCh: number;
  arrivalLambda: number;
  serviceMu: number;
}

const SCHEMA: ParamSchema<EoqParams> = {
  plotMode: { type: 'string', default: 'eoq', options: ['eoq', 'queue'] },
  annualDemandD: { type: 'number', default: 2000, min: 400, max: 6000, step: 200 },
  orderingCostCo: { type: 'number', default: 50, min: 10, max: 200, step: 10 },
  holdingCostCh: { type: 'number', default: 2.0, min: 0.5, max: 10.0, step: 0.5 },
  arrivalLambda: { type: 'number', default: 4.0, min: 0.5, max: 9.5, step: 0.5 },
  serviceMu: { type: 'number', default: 5.0, min: 2.0, max: 10.0, step: 0.5 },
};

const PRESETS: ScenarioPreset<EoqParams>[] = [
  {
    id: 'eoq-benchmark',
    label: 'Classic EOQ Cost Crossover (D=2000)',
    params: { plotMode: 'eoq', annualDemandD: 2000, orderingCostCo: 50, holdingCostCh: 2.0 },
  },
  {
    id: 'saturated-queue',
    label: 'High-Utilization M/M/1 Queue (ρ = 90% → L_q Blowup!)',
    params: { plotMode: 'queue', arrivalLambda: 4.5, serviceMu: 5.0 },
  },
];

export function EoqQueueingExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const or = useMemo(
    () =>
      solveEoqAndQueue(
        params.annualDemandD,
        params.orderingCostCo,
        params.holdingCostCh,
        params.arrivalLambda,
        params.serviceMu,
      ),
    [
      params.annualDemandD,
      params.arrivalLambda,
      params.holdingCostCh,
      params.orderingCostCo,
      params.serviceMu,
    ],
  );

  const regime =
    params.plotMode === 'eoq'
      ? {
          label: `EOQ Q* = ${or.eoqUnits.toFixed(0)} units (Min Inventory Cost = ${or.minTotalInvCost.toFixed(0)}/yr)`,
          tone: 'expansion' as const,
        }
      : !or.isStableQueue
        ? {
            label: `UNSTABLE QUEUE (ρ = ${or.utilizationRho.toFixed(2)} ≥ 1): Line Grows Infinitely!`,
            tone: 'shock' as const,
          }
        : {
            label: `Steady M/M/1 Queue (ρ = ${(or.utilizationRho * 100).toFixed(0)}%, Avg Queue L_q = ${or.lqEntities.toFixed(2)})`,
            tone: or.utilizationRho > 0.8 ? ('critical' as const) : ('signal' as const),
          };

  return (
    <ExplainerShell
      subjectId="industrial-engineering"
      subjectTitle="Industrial Engineering & OR"
      title="EOQ Inventory Control & M/M/1 Queueing Theory"
      tagline="See why Ordering Cost equals Holding Cost at the Harris EOQ minimum Q* = √(2DC₀/C_h)—and why M/M/1 wait times explode hyperbolically as arrival rate λ approaches service rate μ."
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
            label="OR Focus"
            value={params.plotMode}
            options={[
              { value: 'eoq', label: 'EOQ Inventory Cost' },
              { value: 'queue', label: 'M/M/1 Queueing' },
            ]}
            onChange={(v) => setParam('plotMode', v)}
          />
          {params.plotMode === 'eoq' ? (
            <>
              <ParameterSlider
                label="Annual Demand"
                symbol="D"
                value={params.annualDemandD}
                min={400}
                max={6000}
                step={200}
                unit="u/yr"
                onChange={(v) => setParam('annualDemandD', v)}
              />
              <ParameterSlider
                label="Ordering Cost"
                symbol="C_o"
                value={params.orderingCostCo}
                min={10}
                max={200}
                step={10}
                onChange={(v) => setParam('orderingCostCo', v)}
              />
              <ParameterSlider
                label="Holding Cost"
                symbol="C_h"
                value={params.holdingCostCh}
                min={0.5}
                max={10.0}
                step={0.5}
                precision={1}
                onChange={(v) => setParam('holdingCostCh', v)}
              />
            </>
          ) : (
            <>
              <ParameterSlider
                label="Poisson Arrival Rate"
                symbol="λ"
                value={params.arrivalLambda}
                min={0.5}
                max={9.5}
                step={0.5}
                unit="/hr"
                precision={1}
                onChange={(v) => setParam('arrivalLambda', v)}
              />
              <ParameterSlider
                label="Exponential Service Rate"
                symbol="μ"
                value={params.serviceMu}
                min={2.0}
                max={10.0}
                step={0.5}
                unit="/hr"
                precision={1}
                onChange={(v) => setParam('serviceMu', v)}
              />
            </>
          )}
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 225"
          ariaLabel="Sawtooth inventory cycle vs single-server Poisson queue schematic"
        >
          {params.plotMode === 'eoq' ? (
            <>
              {/* Sawtooth EOQ inventory level triangles */}
              {[0, 1, 2].map((cycle) => {
                const bx = 65 + cycle * 155;
                return (
                  <polyline
                    key={cycle}
                    points={`${bx},175 ${bx},52 ${bx + 155},175`}
                    fill="var(--phys-expansion)"
                    fillOpacity="0.16"
                    stroke="var(--phys-expansion)"
                    strokeWidth="2.4"
                  />
                );
              })}
              <line
                x1="65"
                y1="113"
                x2="530"
                y2="113"
                stroke="var(--phys-signal)"
                strokeDasharray="5 4"
                strokeWidth="1.6"
              />
              <text
                x="300"
                y="103"
                textAnchor="middle"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                Average Inventory = Q*/2 = {(or.eoqUnits / 2).toFixed(0)} units (
                {or.ordersPerYear.toFixed(1)} orders/yr)
              </text>
              <text
                x="300"
                y="205"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                EOQ Q* = √(2DC₀/C_h) = {or.eoqUnits.toFixed(1)} • Ordering = Holding ={' '}
                {(or.minTotalInvCost / 2).toFixed(0)}/yr
              </text>
            </>
          ) : (
            <>
              {/* M/M/1 Queue visualization */}
              {Array.from({ length: Math.min(8, Math.round(or.lqEntities)) }).map((_, i) => (
                <circle
                  key={i}
                  cx={115 + i * 32}
                  cy="112"
                  r="11"
                  fill="var(--phys-critical)"
                  fillOpacity="0.82"
                />
              ))}
              <rect
                x="415"
                y="78"
                width="95"
                height="68"
                rx="10"
                fill="var(--bg-surface)"
                stroke="var(--phys-signal)"
                strokeWidth="2.4"
              />
              <text
                x="462"
                y="108"
                textAnchor="middle"
                fill="var(--phys-signal)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                Server (μ={params.serviceMu})
              </text>
              <text
                x="462"
                y="128"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="10"
                fontFamily="monospace"
              >
                ρ = {(or.utilizationRho * 100).toFixed(0)}%
              </text>
              <text
                x="300"
                y="200"
                textAnchor="middle"
                fill="var(--phys-shock)"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="700"
              >
                Avg Queue L_q = {or.lqEntities.toFixed(2)} • Wait W_q ={' '}
                {(or.wqHours * 60).toFixed(1)} min
              </text>
            </>
          )}
        </SvgStage>
      }
      secondaryViz={
        params.plotMode === 'eoq' ? (
          <Plot2D
            title="EOQ Total Inventory Cost U-Curve (Exact Minimum Where Ordering = Holding)"
            xLabel="Order Quantity Q [units]"
            yLabel="Annual Cost"
            series={[
              {
                id: 'tot',
                label: 'Total Inventory Cost',
                points: or.eoqCurve.map((p) => ({ x: p.q, y: p.totCost })),
                color: 'var(--phys-shock)',
              },
              {
                id: 'ord',
                label: 'Ordering Cost (D/Q)C₀',
                points: or.eoqCurve.map((p) => ({ x: p.q, y: p.ordCost })),
                color: 'var(--phys-signal)',
                dashed: true,
              },
              {
                id: 'hold',
                label: 'Holding Cost (Q/2)C_h',
                points: or.eoqCurve.map((p) => ({ x: p.q, y: p.holdCost })),
                color: 'var(--phys-expansion)',
                dashed: true,
              },
            ]}
            markers={[
              {
                x: or.eoqUnits,
                y: or.minTotalInvCost,
                label: `Q*=${or.eoqUnits.toFixed(0)}`,
                color: 'var(--phys-theory)',
              },
            ]}
          />
        ) : (
          <Plot2D
            title="M/M/1 Queue Length L_q = ρ² / (1 − ρ) — Why Utilization Near 100% Jams Lines"
            xLabel="Server Utilization ρ = λ / μ [-]"
            yLabel="Average Waiting Queue L_q [entities]"
            series={[
              {
                id: 'lq',
                label: 'M/M/1 Queue L_q(ρ)',
                points: or.queueCurve.map((p) => ({ x: p.rho, y: p.lq })),
                color: 'var(--phys-shock)',
              },
            ]}
            markers={[
              {
                x: Math.min(0.94, or.utilizationRho),
                y: Math.min(20, or.lqEntities),
                label: `L_q=${or.lqEntities.toFixed(2)}`,
                color: 'var(--phys-signal)',
              },
            ]}
            xDomain={[0, 1]}
          />
        )
      }
      telemetry={[
        {
          label: 'EOQ Batch Q*',
          symbol: 'Q*',
          value: or.eoqUnits.toFixed(1),
          unit: 'u',
          tone: 'expansion',
        },
        {
          label: 'Min Cost',
          symbol: 'TC*',
          value: or.minTotalInvCost.toFixed(0),
          unit: '/yr',
          tone: 'theory',
        },
        {
          label: 'Utilization ρ',
          symbol: 'ρ',
          value: `${(or.utilizationRho * 100).toFixed(0)}%`,
          tone: or.isStableQueue ? 'signal' : 'shock',
        },
        {
          label: 'Avg Queue L_q',
          symbol: 'L_q',
          value: or.lqEntities.toFixed(2),
          tone: 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Ordering huge batches slashes annual setup fees yet inflates warehouse holding costs;
            balancing (D/Q)C₀ = (Q/2)C_h yields <strong>Harris EOQ Q* = √(2DC₀/C_h)</strong>—with a
            remarkably flat cost bucket around Q*!
          </p>
          <p>
            In <strong>M/M/1 queues</strong>, random arrivals cause idle gaps even below 100% load.
            Because L_q = ρ²/(1 − ρ), pushing server utilization from 80% (L_q = 3.2) to 95% (L_q =
            18.1) multiplies waiting lines nearly <strong>6×</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: 'EOQ Formula, Little’s Law & M/M/1 Queue Length',
          symbolicLatex:
            'Q^* = \\sqrt{\\frac{2 D C_o}{C_h}}, \\qquad L_q = \\frac{\\rho^2}{1 - \\rho}, \\qquad W_q = \\frac{L_q}{\\lambda}',
          liveLatex: `Q^* = ${or.eoqUnits.toFixed(1)}, \\quad L_q = ${or.lqEntities.toFixed(2)}`,
        },
      ]}
      derivations={[
        {
          title: 'Little’s Law Universal Identity L = λ W',
          explanation:
            'Independent of arrival/service distribution, average entities waiting L_q always equals effective arrival rate λ times average wait W_q.',
          latex: 'L_s = \\lambda W_s, \\qquad L_q = \\lambda W_q',
        },
      ]}
      assumptions={[
        {
          title: 'Deterministic Constant Demand (EOQ) & Markovian M/M/1 Memoryless Arrivals',
          detail: 'Uses zero stockouts and single-server infinite queue capacity.',
          breaksWhen: 'Finite production rate p > D replaces C_h with C_h(1 − D/p) (EPQ model).',
        },
      ]}
      applications={[
        {
          title: 'JIT Warehouse Lot Sizing & Call-Center / Tool-Crib Staffing',
          domain: 'Operations Management',
          description:
            'Adding a modest 15% capacity headroom keeps ρ ≤ 0.85 and prevents exponential queue bottlenecks.',
        },
      ]}
      questions={[
        {
          id: 'eq-q1',
          prompt:
            'GATE NAT: Jobs arrive at a single tool crib at Poisson rate λ = 4/hr and are served at exponential rate μ = 5/hr. Compute average number of jobs waiting in queue L_q.',
          options: [],
          correctIndex: -1,
          natAnswer: { target: 3.2, toleranceAbs: 0.05 },
          explanation: 'Utilization ρ = 4/5 = 0.80, so L_q = ρ²/(1 − ρ) = 0.64 / 0.20 = 3.20 jobs.',
          scenarioLabel: 'Load Saturated M/M/1 Queue',
          scenarioParams: { plotMode: 'queue', arrivalLambda: 4.5, serviceMu: 5.0 },
        },
      ]}
      references={[
        {
          citation: 'Hamdy A. Taha, Operations Research (GATE Standard)',
          detail: 'Chapters 11 & 16: Deterministic Inventory EOQ & M/M/1 Queueing.',
        },
      ]}
      validationSummary="Verified EOQ minimum cost identity TC* = √(2DC₀C_h) and exact M/M/1 L_q formula in Vitest."
    />
  );
}
