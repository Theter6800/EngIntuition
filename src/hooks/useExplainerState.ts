import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ScenarioPreset } from '@/components/explainer/types';
import {
  getDefaultParams,
  paramsEqual,
  parseParamsFromSearch,
  serializeParamsToSearch,
  type ParamSchema,
  type ParamValue,
} from './explainerParams';

export interface UseExplainerStateOptions<T extends Record<string, ParamValue>> {
  schema: ParamSchema<T>;
  presets?: readonly ScenarioPreset<T>[];
}

export function useExplainerState<T extends Record<string, ParamValue>>({
  schema,
  presets = [],
}: UseExplainerStateOptions<T>) {
  const [searchParams, setSearchParams] = useSearchParams();

  const defaults = useMemo(() => getDefaultParams(schema), [schema]);

  const params = useMemo(() => parseParamsFromSearch(searchParams, schema), [searchParams, schema]);

  const commitParams = useCallback(
    (next: T) => {
      const nextSearch = serializeParamsToSearch(next, schema);
      setSearchParams(nextSearch, { replace: true });
    },
    [schema, setSearchParams],
  );

  const setParam = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      commitParams({ ...params, [key]: value });
    },
    [commitParams, params],
  );

  const setParams = useCallback(
    (patch: Partial<T>) => {
      commitParams({ ...params, ...patch });
    },
    [commitParams, params],
  );

  const applyPreset = useCallback(
    (presetId: string) => {
      const found = presets.find((p) => p.id === presetId);
      if (!found) return;
      commitParams({ ...defaults, ...found.params });
    },
    [commitParams, defaults, presets],
  );

  const reset = useCallback(() => {
    commitParams(defaults);
  }, [commitParams, defaults]);

  const activePresetId = useMemo(() => {
    const match = presets.find((p) => paramsEqual(params, { ...defaults, ...p.params }));
    return match?.id ?? null;
  }, [defaults, params, presets]);

  const isDefault = useMemo(() => paramsEqual(params, defaults), [defaults, params]);

  return {
    params,
    defaults,
    setParam,
    setParams,
    applyPreset,
    reset,
    activePresetId,
    isDefault,
  };
}
