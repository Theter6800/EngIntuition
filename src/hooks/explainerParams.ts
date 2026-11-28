export type ParamValue = number | boolean | string;

export interface NumberParamSpec {
  type: 'number';
  default: number;
  min: number;
  max: number;
  step?: number;
}

export interface BooleanParamSpec {
  type: 'boolean';
  default: boolean;
}

export interface StringParamSpec<O extends string = string> {
  type: 'string';
  default: O;
  options?: readonly O[];
}

export type ParamSpec = NumberParamSpec | BooleanParamSpec | StringParamSpec;

export type ParamSchema<T extends Record<string, ParamValue>> = {
  [K in keyof T]: ParamSpec;
};

export function getDefaultParams<T extends Record<string, ParamValue>>(schema: ParamSchema<T>): T {
  const result = {} as T;
  for (const key of Object.keys(schema) as Array<keyof T>) {
    result[key] = schema[key].default as T[keyof T];
  }
  return result;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function parseParamsFromSearch<T extends Record<string, ParamValue>>(
  search: URLSearchParams,
  schema: ParamSchema<T>,
): T {
  const result = getDefaultParams(schema);

  for (const key of Object.keys(schema) as Array<keyof T>) {
    const raw = search.get(String(key));
    if (raw === null) continue;

    const spec = schema[key];
    if (spec.type === 'number') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        result[key] = clampNumber(parsed, spec.min, spec.max) as T[keyof T];
      }
    } else if (spec.type === 'boolean') {
      if (raw === '1' || raw === 'true') {
        result[key] = true as T[keyof T];
      } else if (raw === '0' || raw === 'false') {
        result[key] = false as T[keyof T];
      }
    } else if (spec.type === 'string') {
      if (!spec.options || spec.options.includes(raw)) {
        result[key] = raw as T[keyof T];
      }
    }
  }

  return result;
}

export function serializeParamsToSearch<T extends Record<string, ParamValue>>(
  params: T,
  schema: ParamSchema<T>,
): URLSearchParams {
  const search = new URLSearchParams();
  for (const key of Object.keys(schema) as Array<keyof T>) {
    const spec = schema[key];
    const value = params[key];
    if (value === spec.default) continue;

    if (spec.type === 'boolean') {
      search.set(String(key), value ? '1' : '0');
    } else {
      search.set(String(key), String(value));
    }
  }
  return search;
}

export function paramsEqual<T extends Record<string, ParamValue>>(a: T, b: T): boolean {
  const keys = Object.keys(a) as Array<keyof T>;
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => {
    const va = a[k];
    const vb = b[k];
    if (typeof va === 'number' && typeof vb === 'number') {
      return Math.abs(va - vb) <= 1e-9;
    }
    return va === vb;
  });
}
