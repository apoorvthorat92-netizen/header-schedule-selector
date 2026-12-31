import { describe, expect, it } from 'vitest';
import { parseBatchCsv, parseProjectJson, serializeProjectJson } from './projectFiles';
import { nextSuggestedMark, sortItemsByLevel } from './storage';
import type { ProjectInfo, ProjectState } from './types';

const SAMPLE_PROJECT: ProjectInfo = {
  projectNumber: '2026-104',
  name: 'Aspen Ridge Residence',
  address: '123 Alpine Way, CO',
  designer: 'AT',
  heatedSnow: 30,
  unheatedSnow: 100,
  defaultExposure: 'C',
  defaultRoofTrib: 10,
  defaultFloorTrib: 20,
  defaultWallHeightFt: 0,
};

describe('Project JSON save & reopen', () => {
  it('round-trips a full project state cleanly', () => {
    const original: ProjectState = {
      project: SAMPLE_PROJECT,
      items: [
        {
          id: 'item-1',
          level: 'Level 1',
          mark: 'H201',
          qty: 2,
          exposure: 'C',
          span_ft: 18,
          roof_trib_ft: 10,
          floor_trib_ft: 20,
          roof_snow: 30,
          wall_height_ft: 0,
          snowType: 'heated',
          note: 'Great room slider',
        },
        {
          id: 'item-2',
          level: 'Level 2',
          mark: 'H202',
          qty: 1,
          exposure: 'B',
          span_ft: 12,
          roof_trib_ft: 15,
          floor_trib_ft: 0,
          roof_snow: 100,
          wall_height_ft: 0,
          snowType: 'unheated',
          note: 'Cold garage',
        },
      ],
    };

    const json = serializeProjectJson(original);
    const restored = parseProjectJson(json);

    expect(restored.project).toEqual(SAMPLE_PROJECT);
    expect(restored.items).toHaveLength(2);
    expect(restored.items[0]).toEqual(original.items[0]);
    expect(restored.items[1]).toEqual(original.items[1]);
  });

  it('rejects malformed or missing JSON sections', () => {
    expect(() => parseProjectJson('{not-json')).toThrow(/Invalid JSON/i);
    expect(() => parseProjectJson('{}')).toThrow(/missing the "project"/i);
    expect(() => parseProjectJson('{"project":{}}')).toThrow(/missing the "items"/i);
  });
});

describe('Header mark defaults & level-wise sorting', () => {
  it('defaults Header Mark to H201 and increments naturally', () => {
    expect(nextSuggestedMark([])).toBe('H201');
    const sample = {
      id: '1',
      qty: 1,
      exposure: 'C' as const,
      span_ft: 8,
      roof_trib_ft: 10,
      floor_trib_ft: 0,
      roof_snow: 30,
    };
    expect(nextSuggestedMark([{ ...sample, mark: 'H201' }])).toBe('H202');
    expect(nextSuggestedMark([{ ...sample, mark: 'H305' }])).toBe('H306');
  });

  it('sorts headers naturally by level then mark', () => {
    const base = {
      qty: 1,
      exposure: 'C' as const,
      span_ft: 8,
      roof_trib_ft: 10,
      floor_trib_ft: 0,
      roof_snow: 30,
    };
    const sorted = sortItemsByLevel([
      { ...base, id: 'a', level: 'Level 10', mark: 'H201' },
      { ...base, id: 'b', level: '', mark: 'H203' },
      { ...base, id: 'c', level: 'Level 2', mark: 'H205' },
      { ...base, id: 'd', level: 'Level 1', mark: 'H202' },
      { ...base, id: 'e', level: 'Level 1', mark: 'H201' },
    ]);
    expect(sorted.map((i) => `${i.level || '(none)'}:${i.mark}`)).toEqual([
      'Level 1:H201',
      'Level 1:H202',
      'Level 2:H205',
      'Level 10:H201',
      '(none):H203',
    ]);
  });
});

describe('Batch CSV import', () => {
  it('parses headers with Heated/Unheated or H/U shorthand and auto-numbers missing marks', () => {
    const csv = [
      'Mark,Qty,Span,SnowType,Note',
      'H1,1,18,Heated,Great room',
      ',2,10,U,Garage side window',
      'H5,1,12 ft,heated,"Patio, south"',
    ].join('\n');

    const { items, skipped } = parseBatchCsv(csv, SAMPLE_PROJECT);
    expect(skipped).toHaveLength(0);
    expect(items).toHaveLength(3);

    expect(items[0].mark).toBe('H1');
    expect(items[0].roof_snow).toBe(30);
    expect(items[0].snowType).toBe('heated');

    expect(items[1].mark).toBe('H201');
    expect(items[1].qty).toBe(2);
    expect(items[1].roof_snow).toBe(100);
    expect(items[1].snowType).toBe('unheated');

    expect(items[2].mark).toBe('H5');
    expect(items[2].span_ft).toBe(12);
    expect(items[2].note).toBe('Patio, south');
  });

  it('skips rows with invalid span or snow type and reports clear reasons', () => {
    const csv = [
      'Mark,Span,SnowType',
      'H1,13,Heated',
      'H2,8,Maybe',
      'H3,8,Unheated',
    ].join('\n');

    const { items, skipped } = parseBatchCsv(csv, SAMPLE_PROJECT);
    expect(items).toHaveLength(1);
    expect(items[0].mark).toBe('H3');
    expect(skipped).toHaveLength(2);
    expect(skipped[0]).toMatch(/invalid span/i);
    expect(skipped[1]).toMatch(/invalid SnowType/i);
  });

  it('throws if the CSV lacks a Span column', () => {
    expect(() => parseBatchCsv('Mark,Qty\nH1,1', SAMPLE_PROJECT)).toThrow(/missing a required "Span"/i);
  });
});
