import { DEFAULT_OPENING_HEIGHT_IN } from './constants';
import { resolveHeader } from './engineered';
import type { ProjectState } from './types';

export interface DuplicateMarkEntry {
  level: string;
  mark: string;
  count: number;
}

export interface QaSummary {
  totalHeaders: number;
  totalOpenings: number;
  okCount: number;
  engOkCount: number;
  engRequiredCount: number;
  exceededCount: number;
  notFoundCount: number;
  missingLevelCount: number;
  exposureDCount: number;
  duplicateMarks: DuplicateMarkEntry[];
  missingProjectFields: string[];
  hasWarnings: boolean;
}

export function computeQaSummary(state: ProjectState): QaSummary {
  let totalOpenings = 0;
  let okCount = 0;
  let engOkCount = 0;
  let engRequiredCount = 0;
  let exceededCount = 0;
  let notFoundCount = 0;
  let missingLevelCount = 0;
  let exposureDCount = 0;

  const pairCounts = new Map<string, DuplicateMarkEntry>();

  for (const item of state.items) {
    totalOpenings += item.qty;
    const lv = (item.level ?? '').trim();
    const mk = item.mark.trim();
    if (!lv) missingLevelCount += 1;
    if (item.exposure === 'D') exposureDCount += 1;

    const key = `${lv.toLowerCase()}||${mk.toLowerCase()}`;
    const existing = pairCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      pairCounts.set(key, { level: lv, mark: mk, count: 1 });
    }

    const res = resolveHeader({
      exposure: item.exposure,
      span_ft: item.span_ft,
      roof_trib_ft: item.roof_trib_ft,
      floor_trib_ft: item.floor_trib_ft,
      roof_snow: item.roof_snow,
      wall_height_ft: item.wall_height_ft ?? 0,
      opening_height_in: item.opening_height_in ?? DEFAULT_OPENING_HEIGHT_IN,
    });

    if (res.kind === 'OK') okCount += 1;
    else if (res.kind === 'ENGINEERED_OK') engOkCount += 1;
    else if (res.kind === 'ENGINEERING_REQUIRED') engRequiredCount += 1;
    else if (res.kind === 'ENGINEERED_EXCEEDED') exceededCount += 1;
    else notFoundCount += 1;
  }

  const duplicateMarks = Array.from(pairCounts.values()).filter((e) => e.count > 1);

  const missingProjectFields: string[] = [];
  if (!state.project.projectNumber.trim()) missingProjectFields.push('Project #');
  if (!state.project.name.trim()) missingProjectFields.push('Project Name');
  if (!state.project.designer.trim()) missingProjectFields.push('Designer');

  const hasWarnings =
    engRequiredCount > 0 ||
    exceededCount > 0 ||
    notFoundCount > 0 ||
    missingLevelCount > 0 ||
    exposureDCount > 0 ||
    duplicateMarks.length > 0 ||
    missingProjectFields.length > 0;

  return {
    totalHeaders: state.items.length,
    totalOpenings,
    okCount,
    engOkCount,
    engRequiredCount,
    exceededCount,
    notFoundCount,
    missingLevelCount,
    exposureDCount,
    duplicateMarks,
    missingProjectFields,
    hasWarnings,
  };
}
