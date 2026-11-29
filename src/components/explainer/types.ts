import type { PhysicsTone } from '@/components/ui/RegimeBadge';
import type { ParamValue } from '@/hooks/explainerParams';

export interface ScenarioPreset<T extends Record<string, ParamValue>> {
  id: string;
  label: string;
  description?: string;
  params: Partial<T>;
}

export interface TelemetryItem {
  label: string;
  symbol?: string;
  value: string;
  unit?: string;
  tone?: PhysicsTone;
  sublabel?: string;
}

export interface EquationEntry {
  title: string;
  symbolicLatex: string;
  liveLatex?: string;
  note?: string;
}

export interface DerivationStep {
  title: string;
  explanation: string;
  latex?: string;
}

export interface AssumptionItem {
  title: string;
  detail: string;
  breaksWhen?: string;
}

export interface ApplicationItem {
  title: string;
  domain: string;
  description: string;
}

export interface PracticeQuestion<
  T extends Record<string, ParamValue> = Record<string, ParamValue>,
> {
  id: string;
  prompt: string;
  options: readonly string[];
  correctIndex: number;
  natAnswer?: {
    target: number;
    tolerancePct?: number;
    toleranceAbs?: number;
    unit?: string;
  };
  explanation: string;
  scenarioLabel?: string;
  scenarioParams?: Partial<T>;
}

export interface ReferenceItem {
  citation: string;
  detail: string;
}
