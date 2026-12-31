import {
  ALL_SNOW_OPTIONS,
  EXPOSURE_OPTIONS,
  FLOOR_TRIB_OPTIONS,
  ROOF_TRIB_OPTIONS,
  SPAN_OPTIONS,
  WALL_HEIGHT_OPTIONS,
} from './constants';
import { createId, nextSuggestedMark } from './storage';
import type { ProjectInfo, ProjectState, ScheduleItem, SnowType, WindExposure } from './types';

function safeFileSlug(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'project';
}

export interface ProjectFilePayload {
  schemaVersion: 2;
  exportedAt: string;
  project: ProjectInfo;
  items: ScheduleItem[];
}

export function serializeProjectJson(state: ProjectState): string {
  const payload: ProjectFilePayload = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    project: state.project,
    items: state.items,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadProjectJson(state: ProjectState): void {
  const dateStr = new Date().toISOString().slice(0, 10);
  const slug = safeFileSlug(state.project.projectNumber || state.project.name);
  const blob = new Blob([serializeProjectJson(state)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `header-project-${slug}-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function isValidNumberIn(val: unknown, allowed: readonly number[]): val is number {
  return typeof val === 'number' && Number.isFinite(val) && allowed.includes(val);
}

function isValidExposure(val: unknown): val is WindExposure {
  return typeof val === 'string' && EXPOSURE_OPTIONS.includes(val as WindExposure);
}

export function parseProjectJson(rawText: string): ProjectState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Please select a project file exported by this app.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Project file format is invalid.');
  }

  const obj = parsed as Partial<ProjectFilePayload>;
  if (!obj.project || typeof obj.project !== 'object') {
    throw new Error('Project file is missing the "project" section.');
  }

  const p = obj.project;
  const project: ProjectInfo = {
    projectNumber: typeof p.projectNumber === 'string' ? p.projectNumber : '',
    name: typeof p.name === 'string' ? p.name : '',
    address: typeof p.address === 'string' ? p.address : '',
    designer: typeof p.designer === 'string' ? p.designer : '',
    heatedSnow: isValidNumberIn(p.heatedSnow, ALL_SNOW_OPTIONS) ? p.heatedSnow : 30,
    unheatedSnow: isValidNumberIn(p.unheatedSnow, ALL_SNOW_OPTIONS) ? p.unheatedSnow : 40,
    defaultExposure: isValidExposure(p.defaultExposure) ? p.defaultExposure : 'C',
    defaultRoofTrib: isValidNumberIn(p.defaultRoofTrib, ROOF_TRIB_OPTIONS) ? p.defaultRoofTrib : 10,
    defaultFloorTrib: isValidNumberIn(p.defaultFloorTrib, FLOOR_TRIB_OPTIONS)
      ? p.defaultFloorTrib
      : 20,
    defaultWallHeightFt: isValidNumberIn(p.defaultWallHeightFt, WALL_HEIGHT_OPTIONS)
      ? p.defaultWallHeightFt
      : 0,
  };

  if (!Array.isArray(obj.items)) {
    throw new Error('Project file is missing the "items" list.');
  }

  const items: ScheduleItem[] = obj.items.map((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Invalid header entry at index ${idx + 1}.`);
    }
    const r = raw as Partial<ScheduleItem>;
    const span_ft =
      typeof r.span_ft === 'number' && SPAN_OPTIONS.includes(r.span_ft) ? r.span_ft : 10;
    const exposure: WindExposure = isValidExposure(r.exposure)
      ? r.exposure
      : project.defaultExposure;
    const roof_trib_ft = isValidNumberIn(r.roof_trib_ft, ROOF_TRIB_OPTIONS)
      ? r.roof_trib_ft
      : project.defaultRoofTrib;
    const floor_trib_ft = isValidNumberIn(r.floor_trib_ft, FLOOR_TRIB_OPTIONS)
      ? r.floor_trib_ft
      : project.defaultFloorTrib;
    const wall_height_ft = isValidNumberIn(r.wall_height_ft, WALL_HEIGHT_OPTIONS)
      ? r.wall_height_ft
      : project.defaultWallHeightFt;
    const snowType: SnowType | undefined =
      r.snowType === 'heated' || r.snowType === 'unheated' ? r.snowType : undefined;
    const roof_snow = isValidNumberIn(r.roof_snow, ALL_SNOW_OPTIONS)
      ? r.roof_snow
      : snowType === 'unheated'
        ? project.unheatedSnow
        : project.heatedSnow;

    return {
      id: typeof r.id === 'string' && r.id.trim() ? r.id : createId(),
      level: typeof r.level === 'string' ? r.level.trim() : '',
      mark: typeof r.mark === 'string' && r.mark.trim() ? r.mark.trim() : `H${201 + idx}`,
      qty: typeof r.qty === 'number' && r.qty >= 1 ? Math.floor(r.qty) : 1,
      exposure,
      span_ft,
      roof_trib_ft,
      floor_trib_ft,
      roof_snow,
      wall_height_ft,
      snowType,
      note: typeof r.note === 'string' ? r.note : '',
    };
  });

  return { project, items };
}

/**
 * Simple RFC-4180 CSV line splitter supporting quoted fields.
 */
function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(field.trim());
      field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

export interface BatchImportResult {
  items: ScheduleItem[];
  skipped: string[];
}

function normalizeHeader(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseSnowTypeCell(raw: string): SnowType | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'heated' || s === 'h' || s === 'heat') return 'heated';
  if (s === 'unheated' || s === 'u' || s === 'unheat' || s === 'cold') return 'unheated';
  return null;
}

/**
 * Parses a batch CSV into ScheduleItem entries using current project defaults.
 * Required column: Span. Optional columns: Mark, Qty, SnowType (Heated/Unheated), Exposure, RoofTrib, FloorTrib, Note.
 */
export function parseBatchCsv(
  rawText: string,
  project: ProjectInfo,
  existingItems: readonly ScheduleItem[] = []
): BatchImportResult {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one opening row.');
  }

  const headerMap = new Map<string, number>();
  rows[0].forEach((h, idx) => headerMap.set(normalizeHeader(h), idx));

  const findCol = (...candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headerMap.get(normalizeHeader(c));
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const spanCol = findCol('span', 'spanft', 'headerspan');
  if (spanCol === -1) {
    throw new Error('CSV is missing a required "Span" column (e.g., Mark, Qty, Span, SnowType, Note).');
  }

  const markCol = findCol('mark', 'headermark', 'id', 'label');
  const qtyCol = findCol('qty', 'quantity', 'count');
  const snowTypeCol = findCol('snowtype', 'rooftype', 'heatedunheated', 'type', 'condition', 'snow');
  const expCol = findCol('exposure', 'exp', 'windexposure');
  const roofCol = findCol('rooftrib', 'rooftribft', 'roof');
  const floorCol = findCol('floortrib', 'floortribft', 'floor');
  const wallCol = findCol('wallheight', 'wallheightft', 'extwallheight', 'wall');
  const noteCol = findCol('note', 'notes', 'comment', 'location');

  const added: ScheduleItem[] = [];
  const skipped: string[] = [];
  const runningItems: ScheduleItem[] = [...existingItems];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const rawSpan = r[spanCol] ?? '';
    const spanNum = Number.parseInt(rawSpan.replace(/[^\d-]/g, ''), 10);

    if (!Number.isFinite(spanNum) || !SPAN_OPTIONS.includes(spanNum)) {
      skipped.push(`Row ${i + 1}: invalid span "${rawSpan}" (must be one of ${SPAN_OPTIONS.join(', ')})`);
      continue;
    }

    const rawSnowType = snowTypeCol >= 0 ? (r[snowTypeCol] ?? '') : 'heated';
    const snowType = parseSnowTypeCell(rawSnowType);
    if (!snowType) {
      skipped.push(`Row ${i + 1}: invalid SnowType "${rawSnowType}" (use Heated or Unheated)`);
      continue;
    }

    const rawMark = markCol >= 0 ? (r[markCol] ?? '').trim() : '';
    const mark = rawMark || nextSuggestedMark(runningItems);

    const rawQty = qtyCol >= 0 ? Number.parseInt(r[qtyCol] ?? '', 10) : 1;
    const qty = Number.isFinite(rawQty) && rawQty >= 1 ? rawQty : 1;

    const rawExp = expCol >= 0 ? (r[expCol] ?? '').trim().toUpperCase() : '';
    const exposure: WindExposure = isValidExposure(rawExp) ? rawExp : project.defaultExposure;

    const rawRoof = roofCol >= 0 ? Number.parseInt(r[roofCol] ?? '', 10) : NaN;
    const roof_trib_ft = isValidNumberIn(rawRoof, ROOF_TRIB_OPTIONS)
      ? rawRoof
      : project.defaultRoofTrib;

    const rawFloor = floorCol >= 0 ? Number.parseInt(r[floorCol] ?? '', 10) : NaN;
    const floor_trib_ft = isValidNumberIn(rawFloor, FLOOR_TRIB_OPTIONS)
      ? rawFloor
      : project.defaultFloorTrib;

    const rawWall = wallCol >= 0 ? Number.parseInt(r[wallCol] ?? '', 10) : NaN;
    const wall_height_ft = isValidNumberIn(rawWall, WALL_HEIGHT_OPTIONS)
      ? rawWall
      : project.defaultWallHeightFt;

    const note = noteCol >= 0 ? (r[noteCol] ?? '').trim() : '';
    const roof_snow = snowType === 'heated' ? project.heatedSnow : project.unheatedSnow;

    const item: ScheduleItem = {
      id: createId(),
      mark,
      qty,
      exposure,
      span_ft: spanNum,
      roof_trib_ft,
      floor_trib_ft,
      roof_snow,
      wall_height_ft,
      snowType,
      note,
    };

    added.push(item);
    runningItems.push(item);
  }

  return { items: added, skipped };
}

export function downloadSampleBatchCsv(): void {
  const sample = [
    'Mark,Qty,Span,SnowType,Note',
    'H1,1,18,Heated,Great room slider',
    'H2,2,8,Unheated,Garage window',
    'H3,1,12,Unheated,Entry porch',
    'H4,1,20,Unheated,Large garage door',
  ].join('\r\n');

  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'header-batch-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
