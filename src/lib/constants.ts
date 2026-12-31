import type { LookupInput, WindExposure } from './types';

export const EXPOSURE_OPTIONS: readonly WindExposure[] = ['B', 'C', 'D'] as const;
export const SPAN_OPTIONS: readonly number[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20,
] as const;
export const ROOF_TRIB_OPTIONS: readonly number[] = [0, 5, 10, 15, 20, 25] as const;
export const FLOOR_TRIB_OPTIONS: readonly number[] = [0, 10, 15, 20, 25] as const;
export const WALL_HEIGHT_OPTIONS: readonly number[] = [0, 8, 9, 10, 11, 12, 14, 16, 18, 20] as const;
export const WALL_DEAD_PSF = 15; // Conservative 2x6 exterior stud wall dead load (ASCE 7 C3.1-1a typical: ~11-12 psf siding, higher with stucco)
export const ROOF_SNOW_OPTIONS: readonly number[] = [0, 10, 20, 30, 40, 50, 60, 70] as const;
export const EXTENDED_SNOW_OPTIONS: readonly number[] = [
  80, 90, 100, 110, 120, 130, 140, 150,
] as const;
export const ALL_SNOW_OPTIONS: readonly number[] = [
  ...ROOF_SNOW_OPTIONS,
  ...EXTENDED_SNOW_OPTIONS,
] as const;
export const MAX_PRESCRIPTIVE_SNOW = 70;

export const DEFAULT_INPUT: LookupInput = {
  exposure: 'C',
  span_ft: 18,
  roof_trib_ft: 10,
  floor_trib_ft: 20,
  roof_snow: 30,
};

export const DESIGN_CRITERIA: readonly string[] = [
  '2x6 walls only',
  'Live floor load 40 psf',
  'Dead load 15 psf, roof and floor',
  'King stud prescription per IRC 2018 Table R602.7.5',
  'Multi-member headers are composed of identical members (show member count from the data)',
] as const;

export const ENGINEERING_REQUIRED_MESSAGE =
  'Engineering required: no prescriptive header for this case';

export const NOT_FOUND_MESSAGE = 'Combination not in schedule';
