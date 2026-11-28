#!/usr/bin/env node
/**
 * Contributor CLI scaffolder for adding a new EngIntuition explainer + pure physics module + test.
 * Usage:
 *   npm run new:explainer -- --subject structural-mechanics --slug mohrs-circle --title "Mohr's Circle"
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const VALID_SUBJECTS = [
  'engineering-math',
  'structural-mechanics',
  'mechanical-vibrations',
  'fluid-mechanics',
  'aerodynamics',
  'compressible-flow',
  'control-systems',
  'flight-mechanics',
  'rocket-propulsion',
  'orbital-mechanics',
  'thermodynamics',
  'robotics-systems',
];

const SUBJECT_DIR = {
  'engineering-math': 'math',
  'structural-mechanics': 'structures',
  'mechanical-vibrations': 'vibrations',
  'fluid-mechanics': 'fluids',
  aerodynamics: 'aerodynamics',
  'compressible-flow': 'compressible',
  'control-systems': 'controls',
  'flight-mechanics': 'flight',
  'rocket-propulsion': 'propulsion',
  'orbital-mechanics': 'orbital',
  thermodynamics: 'thermodynamics',
  'robotics-systems': 'robotics',
};

function toPascalCase(slug) {
  return slug
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('');
}

function toCamelCase(slug) {
  const pascal = toPascalCase(slug);
  return pascal ? pascal[0].toLowerCase() + pascal.slice(1) : 'solver';
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--subject' && argv[i + 1]) out.subject = argv[++i];
    else if (arg === '--slug' && argv[i + 1]) out.slug = argv[++i];
    else if (arg === '--title' && argv[i + 1]) out.title = argv[++i];
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      'Usage: npm run new:explainer -- --subject <subject-id> --slug <kebab-slug> --title "<Title>"\n' +
        `Valid subjects: ${VALID_SUBJECTS.join(', ')}`,
    );
    return;
  }

  let { subject, slug, title } = args;
  if (!subject || !slug || !title) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!subject) {
        console.log(`Available subjects: ${VALID_SUBJECTS.join(', ')}`);
        subject = (await rl.question('Subject ID: ')).trim();
      }
      if (!slug) slug = (await rl.question('Explainer slug (kebab-case): ')).trim();
      if (!title) title = (await rl.question('Display title: ')).trim();
    } finally {
      rl.close();
    }
  }

  if (!VALID_SUBJECTS.includes(subject)) {
    console.error(`Invalid subject "${subject}". Expected one of: ${VALID_SUBJECTS.join(', ')}`);
    process.exit(1);
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    console.error(`Invalid slug "${slug}". Use lowercase kebab-case (a-z, 0-9, -).`);
    process.exit(1);
  }

  const root = process.cwd();
  const folder = SUBJECT_DIR[subject];
  const pascal = toPascalCase(slug);
  const camel = toCamelCase(slug);

  const physicsPath = path.join(root, 'src', 'physics', folder, `${camel}.ts`);
  const testPath = path.join(root, 'src', 'physics', '__tests__', `${camel}.test.ts`);
  const explainerPath = path.join(root, 'src', 'explainers', folder, `${pascal}Explainer.tsx`);

  for (const target of [physicsPath, testPath, explainerPath]) {
    if (fs.existsSync(target)) {
      console.error(`Refusing to overwrite existing file: ${target}`);
      process.exit(1);
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
  }

  fs.writeFileSync(
    physicsPath,
    `/**
 * Pure TypeScript physics kernel for ${title}.
 * Zero React or DOM dependencies.
 */

export interface ${pascal}Result {
  output: number;
}

export function solve${pascal}(input: number): ${pascal}Result {
  return { output: input };
}
`,
  );

  fs.writeFileSync(
    testPath,
    `import { describe, expect, it } from 'vitest';
import { solve${pascal} } from '../${folder}/${camel}';

describe('${camel} physics kernel', () => {
  it('evaluates canonical benchmark case', () => {
    const res = solve${pascal}(1);
    expect(res.output).toBe(1);
  });
});
`,
  );

  fs.writeFileSync(
    explainerPath,
    `import { useMemo } from 'react';
import { ExplainerShell } from '@/components/explainer/ExplainerShell';
import type { ScenarioPreset } from '@/components/explainer/types';
import { ParameterSlider } from '@/components/ui/ParameterSlider';
import { SvgStage } from '@/components/viz/SvgStage';
import type { ParamSchema } from '@/hooks/explainerParams';
import { useExplainerState } from '@/hooks/useExplainerState';
import { solve${pascal} } from '@/physics/${folder}/${camel}';

interface ${pascal}Params extends Record<string, number | boolean | string> {
  x: number;
}

const SCHEMA: ParamSchema<${pascal}Params> = {
  x: { type: 'number', default: 1.0, min: 0, max: 10, step: 0.1 },
};

const PRESETS: ScenarioPreset<${pascal}Params>[] = [
  { id: 'default', label: 'Baseline', params: { x: 1.0 } },
];

export function ${pascal}Explainer() {
  const { params, setParam, setParams, applyPreset, reset, activePresetId, isDefault } =
    useExplainerState({ schema: SCHEMA, presets: PRESETS });

  const result = useMemo(() => solve${pascal}(params.x), [params.x]);

  return (
    <ExplainerShell
      subjectId="${subject}"
      subjectTitle="${subject}"
      title="${title}"
      tagline="TODO: Describe the physical intuition built by this visualizer."
      regime={{ label: 'Active', tone: 'signal' }}
      presets={PRESETS}
      activePresetId={activePresetId}
      isDefault={isDefault}
      onSelectPreset={applyPreset}
      onReset={reset}
      onLoadScenario={setParams}
      controls={
        <ParameterSlider
          label="Primary Parameter"
          symbol="x"
          value={params.x}
          min={0}
          max={10}
          step={0.1}
          onChange={(v) => setParam('x', v)}
        />
      }
      primaryViz={
        <SvgStage viewBox="0 0 600 220" ariaLabel="${title} schematic">
          <text x="24" y="40" fill="var(--text-primary)" fontSize="14" fontFamily="monospace">
            ${title} • output = {result.output.toFixed(2)}
          </text>
        </SvgStage>
      }
      telemetry={[{ label: 'Output', symbol: 'y', value: result.output.toFixed(3), tone: 'signal' }]}
      intuition={<p>TODO: Explain physical intuition clearly.</p>}
      equations={[{ title: 'Governing Equation', symbolicLatex: 'y = x' }]}
      derivations={[{ title: 'Derivation Step 1', explanation: 'TODO: Derive equation.' }]}
      assumptions={[{ title: 'Idealization', detail: 'TODO: State modeling assumptions.' }]}
      applications={[{ title: 'Engineering Application', domain: 'General', description: 'TODO' }]}
      questions={[
        {
          id: '${slug}-q1',
          prompt: 'TODO: Add conceptual question',
          options: ['Option A', 'Option B'],
          correctIndex: 0,
          explanation: 'TODO: Explain answer.',
        },
      ]}
      references={[{ citation: 'Author, Textbook Title', detail: 'Chapter reference.' }]}
    />
  );
}
`,
  );

  console.log('\nScaffolded files:');
  console.log(`- ${path.relative(root, physicsPath)}`);
  console.log(`- ${path.relative(root, testPath)}`);
  console.log(`- ${path.relative(root, explainerPath)}`);
  console.log(
    '\nNext: Register this lazy import and metadata entry in src/explainers/registry.ts:\n',
  );
  console.log(`const ${pascal}Explainer = lazy(() =>
  import('./${folder}/${pascal}Explainer').then((m) => ({ default: m.${pascal}Explainer })),
);`);
}

main();
