import type { ComponentType, LazyExoticComponent } from 'react';

export type SubjectId =
  | 'engineering-math'
  | 'engineering-mechanics'
  | 'structural-mechanics'
  | 'theory-of-machines'
  | 'machine-design'
  | 'mechanical-vibrations'
  | 'fluid-mechanics'
  | 'aerodynamics'
  | 'compressible-flow'
  | 'control-systems'
  | 'flight-mechanics'
  | 'rocket-propulsion'
  | 'orbital-mechanics'
  | 'thermodynamics'
  | 'heat-transfer'
  | 'robotics-systems'
  | 'manufacturing-materials'
  | 'industrial-engineering';

export type ExplainerStatus = 'live' | 'planned';

export type DifficultyLevel = 'foundational' | 'intermediate' | 'advanced';

export interface SubjectMeta {
  id: SubjectId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  accentColorVar: string;
  hasMvpExplainers: boolean;
}

export interface ExplainerMeta {
  slug: string;
  mvpNumber?: number;
  subjectId: SubjectId;
  title: string;
  tagline: string;
  status: ExplainerStatus;
  plannedPhase: number;
  difficulty: DifficultyLevel;
  gateMe?: boolean;
  keyEquations: string[];
  tags: string[];
  component?: LazyExoticComponent<ComponentType>;
}
