import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Plot2D } from '@/components/viz/Plot2D';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solvePlanarKinematics, type ElbowBranch } from '@/physics/robotics/planarKinematics';

interface ArmParams extends Record<string, number | boolean | string> {
  l1M: number;
  l2M: number;
  targetX: number;
  targetY: number;
  elbowBranch: ElbowBranch;
}

const SCHEMA: ParamSchema<ArmParams> = {
  l1M: { type: 'number', default: 1.0, min: 0.5, max: 1.5, step: 0.1 },
  l2M: { type: 'number', default: 0.8, min: 0.4, max: 1.4, step: 0.1 },
  targetX: { type: 'number', default: 0.9, min: -2.5, max: 2.5, step: 0.1 },
  targetY: { type: 'number', default: 0.7, min: -1.8, max: 2.4, step: 0.1 },
  elbowBranch: { type: 'string', default: 'down', options: ['down', 'up'] },
};

const PRESETS: ScenarioPreset<ArmParams>[] = [
  {
    id: 'sweet-spot',
    label: 'Optimal Dexterity (θ₂ ≈ 90°)',
    params: { l1M: 1.0, l2M: 0.8, targetX: 0.9, targetY: 0.7, elbowBranch: 'down' },
  },
  {
    id: 'boundary-singularity',
    label: 'Outstretched Singularity (θ₂ ≈ 0°)',
    params: { l1M: 1.0, l2M: 0.8, targetX: 1.79, targetY: 0.05, elbowBranch: 'down' },
  },
  {
    id: 'elbow-up-flip',
    label: 'Elbow-Up Branch Solution',
    params: { l1M: 1.0, l2M: 0.8, targetX: 0.9, targetY: 0.7, elbowBranch: 'up' },
  },
];

export function PlanarKinematicsExplainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const arm = useMemo(
    () =>
      solvePlanarKinematics(
        params.l1M,
        params.l2M,
        params.targetX,
        params.targetY,
        params.elbowBranch,
      ),
    [params.elbowBranch, params.l1M, params.l2M, params.targetX, params.targetY],
  );

  // World origin centered at (300, 140), scale = 58 px/m
  const ox = 300;
  const oy = 140;
  const pxScale = 52;
  const toSvg = (x: number, y: number) => ({
    x: ox + x * pxScale,
    y: oy - y * pxScale,
  });

  const elbowPt = toSvg(arm.elbowX, arm.elbowY);
  const endPt = toSvg(arm.endX, arm.endY);
  const reqPt = toSvg(arm.requestedX, arm.requestedY);

  // Manipulability velocity ellipse scaled at end-effector
  const eScale = 24;
  const rx = Math.max(2, arm.sigmaMax * eScale);
  const ry = Math.max(1.5, arm.sigmaMin * eScale);

  const regime = !arm.inWorkspace
    ? {
        label: `Target Outside Workspace Annulus [${arm.rMinM.toFixed(1)}, ${arm.rMaxM.toFixed(1)}] m — Clamped`,
        tone: 'critical' as const,
      }
    : arm.isNearSingularity
      ? {
          label: `KINEMATIC SINGULARITY (θ₂ = ${arm.theta2Deg.toFixed(1)}°, κ = ${arm.conditionNumber.toFixed(1)})`,
          tone: 'shock' as const,
        }
      : {
          label: `Full Rank Dexterity (|det J| = ${arm.manipulabilityIndex.toFixed(2)}, κ = ${arm.conditionNumber.toFixed(2)})`,
          tone: 'expansion' as const,
        };

  return (
    <ExplainerShell
      subjectId="robotics-systems"
      subjectTitle="Robotics & Engineering Systems"
      title="2-Link Kinematics, Jacobian & Manipulability Ellipse"
      tagline="Solve dual-branch inverse kinematics and watch the end-effector's manipulability ellipse flatten into a line at kinematic singularities (θ₂ = 0° or 180°)."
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
            label="IK Branch"
            value={params.elbowBranch}
            options={[
              { value: 'down', label: 'Elbow Down (θ₂ ≥ 0)' },
              { value: 'up', label: 'Elbow Up (θ₂ ≤ 0)' },
            ]}
            onChange={(v) => setParam('elbowBranch', v)}
          />
          <ParameterSlider
            label="Target X"
            symbol="x_t"
            value={params.targetX}
            min={-2.5}
            max={2.5}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('targetX', v)}
          />
          <ParameterSlider
            label="Target Y"
            symbol="y_t"
            value={params.targetY}
            min={-1.8}
            max={2.4}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('targetY', v)}
          />
          <ParameterSlider
            label="Upper Arm Length"
            symbol="L₁"
            value={params.l1M}
            min={0.5}
            max={1.5}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l1M', v)}
          />
          <ParameterSlider
            label="Forearm Length"
            symbol="L₂"
            value={params.l2M}
            min={0.4}
            max={1.4}
            step={0.1}
            unit="m"
            precision={1}
            onChange={(v) => setParam('l2M', v)}
          />
        </>
      }
      primaryViz={
        <SvgStage
          viewBox="0 0 600 265"
          ariaLabel="2-link planar robot workspace and manipulability ellipse"
        >
          {/* Outer & inner reachable workspace rings */}
          <circle
            cx={ox}
            cy={oy}
            r={arm.rMaxM * pxScale}
            fill="var(--phys-signal)"
            fillOpacity="0.06"
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
          {arm.rMinM > 0.05 && (
            <circle
              cx={ox}
              cy={oy}
              r={arm.rMinM * pxScale}
              fill="var(--bg-surface)"
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          )}

          {/* Requested target if unreachable */}
          {!arm.inWorkspace && (
            <line
              x1={endPt.x}
              y1={endPt.y}
              x2={reqPt.x}
              y2={reqPt.y}
              stroke="var(--phys-critical)"
              strokeDasharray="4 3"
              strokeWidth="1.5"
            />
          )}

          {/* Manipulability velocity ellipse centered on end-effector */}
          <ellipse
            cx={endPt.x}
            cy={endPt.y}
            rx={rx}
            ry={ry}
            transform={`rotate(${-arm.ellipseAngleDeg} ${endPt.x} ${endPt.y})`}
            fill="var(--phys-theory)"
            fillOpacity="0.18"
            stroke="var(--phys-theory)"
            strokeWidth="1.6"
          />

          {/* Link 1 and Link 2 */}
          <line
            x1={ox}
            y1={oy}
            x2={elbowPt.x}
            y2={elbowPt.y}
            stroke="var(--phys-signal)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <line
            x1={elbowPt.x}
            y1={elbowPt.y}
            x2={endPt.x}
            y2={endPt.y}
            stroke="var(--phys-expansion)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />

          {/* Joints & Target */}
          <circle
            cx={ox}
            cy={oy}
            r="7"
            fill="var(--bg-surface)"
            stroke="var(--text-primary)"
            strokeWidth="2.4"
          />
          <circle
            cx={elbowPt.x}
            cy={elbowPt.y}
            r="6"
            fill="var(--bg-surface)"
            stroke="var(--phys-signal)"
            strokeWidth="2.4"
          />
          <circle cx={endPt.x} cy={endPt.y} r="5" fill="var(--phys-expansion)" />
          <circle
            cx={reqPt.x}
            cy={reqPt.y}
            r="4.5"
            fill="none"
            stroke="var(--phys-critical)"
            strokeWidth="1.8"
          />

          <text
            x="16"
            y="22"
            fill="var(--text-primary)"
            fontSize="11"
            fontFamily="monospace"
            fontWeight="600"
          >
            θ₁ = {arm.theta1Deg.toFixed(1)}° • θ₂ = {arm.theta2Deg.toFixed(1)}° • Purple Ellipse =
            End-Effector Velocity Capacity
          </text>
        </SvgStage>
      }
      secondaryViz={
        <Plot2D
          title="Jacobian Determinant det(J) = L₁L₂ sin(θ₂) — Singularity Zero Crossings"
          xLabel="Elbow Angle θ₂ [deg]"
          yLabel="det(J) [m²]"
          series={[
            {
              id: 'detj',
              label: 'det(J) = L₁L₂ sin(θ₂)',
              points: arm.sweep.map((p) => ({ x: p.theta2Deg, y: p.detJ })),
              color: 'var(--phys-theory)',
            },
          ]}
          markers={[
            {
              x: arm.theta2Deg,
              y: arm.detJ,
              label: `detJ=${arm.detJ.toFixed(2)}`,
              color: arm.isNearSingularity ? 'var(--phys-shock)' : 'var(--phys-expansion)',
            },
          ]}
          referenceLines={[
            { axis: 'y', value: 0, label: 'Singularity (det J = 0)', color: 'var(--phys-shock)' },
          ]}
          xDomain={[-180, 180]}
        />
      }
      telemetry={[
        {
          label: 'Shoulder θ₁',
          symbol: 'θ₁',
          value: arm.theta1Deg.toFixed(1),
          unit: 'deg',
          tone: 'signal',
        },
        {
          label: 'Elbow θ₂',
          symbol: 'θ₂',
          value: arm.theta2Deg.toFixed(1),
          unit: 'deg',
          tone: 'expansion',
        },
        {
          label: 'Manipulability',
          symbol: '|det J|',
          value: arm.manipulabilityIndex.toFixed(3),
          unit: 'm²',
          tone: 'theory',
        },
        {
          label: 'Cond. Number',
          symbol: 'κ(J)',
          value: arm.conditionNumber > 100 ? '> 100' : arm.conditionNumber.toFixed(2),
          tone: arm.isNearSingularity ? 'shock' : 'critical',
        },
      ]}
      intuition={
        <>
          <p>
            Every interior workspace point can be reached in two mirror configurations:{' '}
            <strong>Elbow-Down</strong> or <strong>Elbow-Up</strong>. Moving between joint space q̇
            and task-space velocity ẋ = J(θ) q̇ is governed by the <strong>Jacobian matrix J</strong>
            .
          </p>
          <p>
            The purple <strong>Yoshikawa manipulability ellipse</strong> shows how easily the hand
            can move in every direction for unit joint velocity ‖q̇‖ = 1. When the arm locks straight
            (θ₂ = 0°) or folds flat (θ₂ = ±180°), <strong>det(J) = L₁L₂ sin(θ₂) → 0</strong>: the
            ellipse crushes into a razor line, meaning radial motion would demand{' '}
            <strong>infinite joint velocity q̇ = J⁻¹ ẋ</strong>!
          </p>
        </>
      }
      equations={[
        {
          title: '2-Link Velocity Kinematics & Jacobian Singularity',
          symbolicLatex:
            '\\dot{\\mathbf{x}} = J(\\theta)\\dot{\\theta}, \\qquad \\det J(\\theta) = L_1 L_2 \\sin\\theta_2, \\qquad w = \\sqrt{\\det(JJ^T)} = \\sigma_1\\sigma_2',
          liveLatex: `\\det J = ${arm.l1M.toFixed(1)}\\cdot${arm.l2M.toFixed(1)}\\sin(${arm.theta2Deg.toFixed(1)}^\\circ) = ${arm.detJ.toFixed(3)}\\text{ m}^2`,
        },
      ]}
      derivations={[
        {
          title: 'Dual-Branch Law of Cosines IK',
          explanation:
            'Target radius r² = x² + y² pins cos(θ₂) uniquely, while choosing +arccos or −arccos selects Elbow-Down vs. Elbow-Up without altering hand coordinates.',
          latex: '\\cos\\theta_2 = \\frac{x^2 + y^2 - L_1^2 - L_2^2}{2 L_1 L_2}',
        },
      ]}
      assumptions={[
        {
          title: 'Rigid Planar Links & Ideal Revolute Joints',
          detail: 'Ignores physical joint travel stops, link collisions, and joint compliance.',
          breaksWhen:
            'Near singularities, practical robot controllers must add damped least squares (J^T (JJ^T + λ²I)⁻¹) to avoid motor saturation.',
        },
      ]}
      applications={[
        {
          title: 'Industrial Assembly & Surgical Arm Placement',
          domain: 'Robot Manipulation',
          description:
            'Workcell planners position assembly fixtures near θ₂ ≈ ±90° where condition number κ(J) is lowest and payload accuracy peaks.',
        },
      ]}
      questions={[
        {
          id: 'pk-q1',
          prompt:
            'At what elbow angle θ₂ does a 2-link planar manipulator lose the ability to move radially and demand infinite joint speed (‖q̇‖ → ∞)?',
          options: [
            'θ₂ = ±90°',
            'θ₂ = 0° or ±180° (where det J = L₁L₂ sin θ₂ = 0)',
            'θ₁ = 45°',
            'When L₁ = L₂ only',
          ],
          correctIndex: 1,
          explanation:
            'Because det(J) = L₁L₂ sin(θ₂), any configuration with sin(θ₂) = 0 collapses J to rank 1, locking radial velocity.',
          scenarioLabel: 'Inspect Outstretched Singularity',
          scenarioParams: { l1M: 1.0, l2M: 0.8, targetX: 1.79, targetY: 0.05, elbowBranch: 'down' },
        },
      ]}
      references={[
        {
          citation: 'Kevin M. Lynch & Frank C. Park, Modern Robotics',
          detail: 'Chapters 5–6: Velocity Kinematics, Jacobians, and Inverse Kinematics.',
        },
      ]}
      validationSummary="Verified closed-loop FK/IK closure, manipulability σ₁σ₂ = |det J|, and θ₂ = 0° boundary singularities in Vitest."
    />
  );
}
