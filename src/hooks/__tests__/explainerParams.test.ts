import { describe, expect, it } from 'vitest';
import {
  parseParamsFromSearch,
  serializeParamsToSearch,
  type ParamSchema,
} from '../explainerParams';

interface DemoParams extends Record<string, number | boolean | string> {
  mach: number;
  gamma: number;
  showIdeal: boolean;
  branch: 'weak' | 'strong';
}

const schema: ParamSchema<DemoParams> = {
  mach: { type: 'number', default: 2.0, min: 0.1, max: 10 },
  gamma: { type: 'number', default: 1.4, min: 1.1, max: 1.67 },
  showIdeal: { type: 'boolean', default: false },
  branch: { type: 'string', default: 'weak', options: ['weak', 'strong'] },
};

describe('explainerParams URL serialization', () => {
  it('omits default values and restores clamped custom values', () => {
    const serialized = serializeParamsToSearch(
      { mach: 3.5, gamma: 1.4, showIdeal: true, branch: 'strong' },
      schema,
    );
    expect(serialized.get('mach')).toBe('3.5');
    expect(serialized.get('gamma')).toBeNull();
    expect(serialized.get('showIdeal')).toBe('1');
    expect(serialized.get('branch')).toBe('strong');

    const restored = parseParamsFromSearch(
      new URLSearchParams('mach=999&showIdeal=1&branch=invalid'),
      schema,
    );
    expect(restored.mach).toBe(10); // clamped to max
    expect(restored.gamma).toBe(1.4); // default
    expect(restored.showIdeal).toBe(true);
    expect(restored.branch).toBe('weak'); // invalid option falls back to default
  });
});
