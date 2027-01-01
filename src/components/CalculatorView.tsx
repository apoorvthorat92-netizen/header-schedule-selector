import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileDown,
  FileSpreadsheet,
  Flame,
  HelpCircle,
  Layers,
  Pencil,
  Plus,
  Settings2,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { FieldTooltip } from './FieldTooltip';
import { WallSectionSvg } from './WallSectionSvg';
import {
  DEFAULT_OPENING_HEIGHT_IN,
  FLOOR_TRIB_OPTIONS,
  OPENING_HEIGHT_OPTIONS,
  ROOF_TRIB_OPTIONS,
  SPAN_OPTIONS,
  WALL_DEAD_PSF,
  WALL_HEIGHT_OPTIONS,
} from '../lib/constants';
import {
  computeTrimmerCutLengthIn,
  formatFeetInches,
  resolveHeader,
} from '../lib/engineered';
import { downloadFullReportPdf, downloadScheduleCsv, downloadSchedulePdf } from '../lib/export';
import { computeQaSummary } from '../lib/qaChecks';
import { sortItemsByLevel } from '../lib/storage';
import type { ProjectInfo, ProjectState, ScheduleItem, SnowType } from '../lib/types';

interface CalculatorViewProps {
  project: ProjectInfo;
  items: ScheduleItem[];
  spanFt: number;
  snowType: SnowType;
  suggestedMark: string;
  onChangeSpan: (span: number) => void;
  onChangeSnowType: (type: SnowType) => void;
  onEditSetup: () => void;
  onAddToReport: (entry: Omit<ScheduleItem, 'id'>) => void;
  onUpdateItem: (id: string, entry: Omit<ScheduleItem, 'id'>) => void;
  onDuplicateItem: (id: string) => void;
  onDuplicateToLevel: (id: string, targetLevel: string) => void;
  onRenameLevel: (fromLevel: string, toLevel: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

type ReportFilter = 'ALL' | 'OK' | 'ENGINEERED' | 'ACTION';

const OPENING_PRESETS = [
  { label: 'Std Door', hint: "3'×6'-8\"", spanFt: 3, openingHeightIn: 80 },
  { label: 'Slider', hint: "6'×8'-0\"", spanFt: 6, openingHeightIn: 96 },
  { label: 'Window', hint: "4'×5'-0\"", spanFt: 4, openingHeightIn: 60 },
  { label: 'Garage', hint: "16'×8'-0\"", spanFt: 16, openingHeightIn: 96 },
] as const;

export function CalculatorView({
  project,
  items,
  spanFt,
  snowType,
  suggestedMark,
  onChangeSpan,
  onChangeSnowType,
  onEditSetup,
  onAddToReport,
  onUpdateItem,
  onDuplicateItem,
  onDuplicateToLevel,
  onRenameLevel,
  onDeleteItem,
  onClearAll,
}: CalculatorViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [level, setLevel] = useState('');
  const [customMark, setCustomMark] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [roofTribFt, setRoofTribFt] = useState<number>(project.defaultRoofTrib);
  const [floorTribFt, setFloorTribFt] = useState<number>(project.defaultFloorTrib);
  const [wallHeightFt, setWallHeightFt] = useState<number>(project.defaultWallHeightFt);
  const [openingHeightIn, setOpeningHeightIn] = useState<number>(DEFAULT_OPENING_HEIGHT_IN);
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ReportFilter>('ALL');

  // Bulk level action UI states
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameFrom, setRenameFrom] = useState('');
  const [renameTo, setRenameTo] = useState('');
  const [copyTargetId, setCopyTargetId] = useState<string | null>(null);
  const [copyTargetLevel, setCopyTargetLevel] = useState('');

  const spanSelectRef = useRef<HTMLSelectElement>(null);

  const exposure = project.defaultExposure;
  const mark = customMark ?? suggestedMark;
  const activeSnow = snowType === 'heated' ? project.heatedSnow : project.unheatedSnow;
  const trimmerCutLengthIn = computeTrimmerCutLengthIn(openingHeightIn);

  const usedLevels = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const lv = (item.level ?? '').trim();
      if (lv) set.add(lv);
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [items]);

  const qa = useMemo(() => computeQaSummary({ project, items }), [project, items]);
  const duplicatePairSet = useMemo(() => {
    const set = new Set<string>();
    for (const d of qa.duplicateMarks) {
      set.add(`${d.level.toLowerCase()}||${d.mark.toLowerCase()}`);
    }
    return set;
  }, [qa.duplicateMarks]);

  useEffect(() => {
    if (!addedToast) return;
    const t = window.setTimeout(() => setAddedToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [addedToast]);

  const result = resolveHeader({
    exposure,
    span_ft: spanFt,
    roof_trib_ft: roofTribFt,
    floor_trib_ft: floorTribFt,
    roof_snow: activeSnow,
    wall_height_ft: wallHeightFt,
    opening_height_in: openingHeightIn,
  });

  const handleStartEdit = (item: ScheduleItem) => {
    setEditingId(item.id);
    setLevel(item.level ?? '');
    setCustomMark(item.mark);
    setQty(item.qty);
    setNote(item.note ?? '');
    onChangeSpan(item.span_ft);
    if (item.snowType === 'heated' || item.snowType === 'unheated') {
      onChangeSnowType(item.snowType);
    }
    setRoofTribFt(item.roof_trib_ft);
    setFloorTribFt(item.floor_trib_ft);
    setWallHeightFt(item.wall_height_ft ?? 0);
    setOpeningHeightIn(item.opening_height_in ?? DEFAULT_OPENING_HEIGHT_IN);
    spanSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    spanSelectRef.current?.focus();
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setCustomMark(null);
    setNote('');
    setQty(1);
  };

  const handleAdd = () => {
    const cleanLevel = level.trim();
    const cleanMark = mark.trim() || suggestedMark;
    const cleanQty = Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1;
    const payload: Omit<ScheduleItem, 'id'> = {
      level: cleanLevel,
      mark: cleanMark,
      qty: cleanQty,
      exposure,
      span_ft: spanFt,
      roof_trib_ft: roofTribFt,
      floor_trib_ft: floorTribFt,
      roof_snow: activeSnow,
      wall_height_ft: wallHeightFt,
      opening_height_in: openingHeightIn,
      snowType,
      note: note.trim(),
    };

    if (editingId) {
      onUpdateItem(editingId, payload);
      setEditingId(null);
      setCustomMark(null);
      setNote('');
      setQty(1);
      setAddedToast(`Updated ${cleanLevel ? `${cleanLevel} / ` : ''}${cleanMark}`);
      return;
    }

    onAddToReport(payload);
    setCustomMark(null);
    setNote('');
    setQty(1);
    setAddedToast(
      `Added ${cleanLevel ? `${cleanLevel} / ` : ''}${cleanMark} to report (${items.length + 1} page${items.length + 1 === 1 ? '' : 's'} ready)`
    );
    spanSelectRef.current?.focus();
  };

  const handleRapidKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAdd();
    } else if (e.key === 'Escape' && editingId) {
      handleCancelEdit();
    }
  };

  const handleApplyRenameLevel = (e: React.FormEvent) => {
    e.preventDefault();
    const fromVal = renameFrom || usedLevels[0] || '';
    const toVal = renameTo.trim();
    if (!fromVal || !toVal) return;
    onRenameLevel(fromVal, toVal);
    if (level.trim().toLowerCase() === fromVal.trim().toLowerCase()) {
      setLevel(toVal);
    }
    setAddedToast(`Renamed "${fromVal}" → "${toVal}"`);
    setRenameOpen(false);
    setRenameTo('');
  };

  const handleApplyCopyToLevel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copyTargetId || !copyTargetLevel.trim()) return;
    onDuplicateToLevel(copyTargetId, copyTargetLevel.trim());
    setAddedToast(`Copied header to "${copyTargetLevel.trim()}"`);
    setCopyTargetId(null);
    setCopyTargetLevel('');
  };

  const evaluatedItems = useMemo(
    () =>
      sortItemsByLevel(items).map((item, idx) => ({
        item,
        pageNumber: idx + 1,
        res: resolveHeader({
          exposure: item.exposure,
          span_ft: item.span_ft,
          roof_trib_ft: item.roof_trib_ft,
          floor_trib_ft: item.floor_trib_ft,
          roof_snow: item.roof_snow,
          wall_height_ft: item.wall_height_ft ?? 0,
          opening_height_in: item.opening_height_in ?? DEFAULT_OPENING_HEIGHT_IN,
        }),
      })),
    [items]
  );

  const statusCounts = useMemo(() => {
    let ok = 0;
    let eng = 0;
    let action = 0;
    for (const entry of evaluatedItems) {
      if (entry.res.kind === 'OK') ok += 1;
      else if (entry.res.kind === 'ENGINEERED_OK') eng += 1;
      else action += 1;
    }
    return { total: evaluatedItems.length, ok, eng, action };
  }, [evaluatedItems]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'ALL') return evaluatedItems;
    if (statusFilter === 'OK') return evaluatedItems.filter((e) => e.res.kind === 'OK');
    if (statusFilter === 'ENGINEERED')
      return evaluatedItems.filter((e) => e.res.kind === 'ENGINEERED_OK');
    return evaluatedItems.filter(
      (e) =>
        e.res.kind === 'ENGINEERING_REQUIRED' ||
        e.res.kind === 'ENGINEERED_EXCEEDED' ||
        e.res.kind === 'NOT_FOUND'
    );
  }, [evaluatedItems, statusFilter]);

  const projectState: ProjectState = { project, items };
  const hasProjectLabel = project.projectNumber.trim() || project.name.trim();

  const cardStatusClass =
    result.kind === 'ENGINEERING_REQUIRED' || result.kind === 'ENGINEERED_EXCEEDED'
      ? 'status-eng'
      : result.kind === 'NOT_FOUND'
        ? 'status-missing'
        : 'status-ok';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* One-time project summary strip */}
      <div className="project-strip">
        <div className="project-strip-info">
          <div className="project-strip-title">
            {hasProjectLabel
              ? `${project.projectNumber ? `${project.projectNumber} — ` : ''}${project.name || 'Untitled Project'}`
              : 'No Project Number / Name set yet'}
          </div>
          <div className="project-strip-meta">
            <span>
              <Flame size={13} /> Heated Snow: <strong>{project.heatedSnow} psf</strong>
            </span>
            <span>
              <Snowflake size={13} /> Unheated Snow: <strong>{project.unheatedSnow} psf</strong>
            </span>
            <span>
              Project Exposure: <strong>{project.defaultExposure}</strong>
            </span>
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onEditSetup}>
          <Settings2 size={14} />
          Edit Project Setup
        </button>
      </div>

      {/* Main desktop 2-column sizing workspace */}
      <div className="calculator-grid">
        <section className="panel" aria-labelledby="sizing-inputs-heading">
          <div className="panel-header">
            <h2 id="sizing-inputs-heading" className="panel-title">
              {editingId ? `Editing Header (${mark})` : 'Step 2 — Size a Header'}
            </h2>
            <span className="field-hint">
              {editingId ? 'Press Enter to save · Esc to cancel' : 'Press Enter to add'}
            </span>
          </div>

          <div className="panel-body field-stack" onKeyDown={handleRapidKeyDown}>
            <div className="preset-row" role="group" aria-label="Quick opening presets">
              <span className="preset-label">Presets:</span>
              {OPENING_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="preset-chip"
                  onClick={() => {
                    onChangeSpan(preset.spanFt);
                    setOpeningHeightIn(preset.openingHeightIn);
                  }}
                >
                  {preset.label} <span className="mono">{preset.hint}</span>
                </button>
              ))}
            </div>
            <div className="sizing-row-inline sizing-row-level">
              <div className="field-group" style={{ flex: 1.15 }}>
                <label htmlFor="calc-level" className="field-label">
                  Level
                </label>
                <input
                  id="calc-level"
                  type="text"
                  list="level-suggestions"
                  className="text-input"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  placeholder="e.g., Level 1"
                />
                <datalist id="level-suggestions">
                  {usedLevels.map((lv) => (
                    <option key={lv} value={lv} />
                  ))}
                </datalist>
              </div>

              <div className="field-group" style={{ flex: 0.9 }}>
                <label htmlFor="calc-mark" className="field-label">
                  Header Mark
                </label>
                <input
                  id="calc-mark"
                  type="text"
                  className="text-input mono"
                  value={mark}
                  onChange={(e) => setCustomMark(e.target.value)}
                  placeholder={suggestedMark}
                />
              </div>

              <div className="field-group" style={{ width: '74px' }}>
                <label htmlFor="calc-qty" className="field-label">
                  Qty
                </label>
                <input
                  id="calc-qty"
                  type="number"
                  min={1}
                  step={1}
                  className="number-input mono"
                  value={qty}
                  onChange={(e) => setQty(Number.parseInt(e.target.value, 10) || 1)}
                />
              </div>
            </div>

            <div className="modal-grid">
              <div className="field-group">
                <label htmlFor="calc-span" className="field-label">
                  Header Span (ft)
                </label>
                <select
                  ref={spanSelectRef}
                  id="calc-span"
                  className="select-input mono select-lg"
                  value={spanFt}
                  onChange={(e) => onChangeSpan(Number.parseInt(e.target.value, 10))}
                >
                  {SPAN_OPTIONS.map((val) => (
                    <option key={val} value={val}>
                      {val} ft
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="calc-opening-height" className="field-label">
                  Opening Height (RO)
                </label>
                <select
                  id="calc-opening-height"
                  className="select-input mono select-lg"
                  value={openingHeightIn}
                  onChange={(e) => setOpeningHeightIn(Number.parseInt(e.target.value, 10))}
                >
                  {OPENING_HEIGHT_OPTIONS.map((opt) => (
                    <option key={opt.valueIn} value={opt.valueIn}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Roof Snow Load Type</span>
              <div className="snow-toggle-grid" role="radiogroup" aria-label="Roof snow load type">
                <button
                  type="button"
                  id="btn-snow-heated"
                  role="radio"
                  aria-checked={snowType === 'heated'}
                  className={`snow-toggle-btn heated ${snowType === 'heated' ? 'active' : ''}`}
                  onClick={() => onChangeSnowType('heated')}
                >
                  <Flame size={18} />
                  <div>
                    <div className="snow-toggle-title">Heated Roof</div>
                    <div className="snow-toggle-val">{project.heatedSnow} psf</div>
                  </div>
                </button>

                <button
                  type="button"
                  id="btn-snow-unheated"
                  role="radio"
                  aria-checked={snowType === 'unheated'}
                  className={`snow-toggle-btn unheated ${snowType === 'unheated' ? 'active' : ''}`}
                  onClick={() => onChangeSnowType('unheated')}
                >
                  <Snowflake size={18} />
                  <div>
                    <div className="snow-toggle-title">Unheated Roof</div>
                    <div className="snow-toggle-val">{project.unheatedSnow} psf</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Per-header tributaries directly visible on Step 2 */}
            <div className="setup-grid-3">
              <div className="field-group">
                <label htmlFor="calc-roof-trib" className="field-label field-label-with-tip">
                  <span>Roof Trib (ft)</span>
                  <FieldTooltip
                    label="Roof Trib"
                    text="Half of the roof span carried by this header (not full rafter length). Example: a 20 ft roof truss bearing equally on two walls gives 10 ft trib."
                  />
                </label>
                <select
                  id="calc-roof-trib"
                  className="select-input mono"
                  value={roofTribFt}
                  onChange={(e) => setRoofTribFt(Number.parseInt(e.target.value, 10))}
                >
                  {ROOF_TRIB_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v} ft
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="calc-floor-trib" className="field-label field-label-with-tip">
                  <span>Floor Trib (ft)</span>
                  <FieldTooltip
                    label="Floor Trib"
                    text="Half of the floor joist span supported above this header. Enter 0 ft if the opening supports roof load only."
                  />
                </label>
                <select
                  id="calc-floor-trib"
                  className="select-input mono"
                  value={floorTribFt}
                  onChange={(e) => setFloorTribFt(Number.parseInt(e.target.value, 10))}
                >
                  {FLOOR_TRIB_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v} ft
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="calc-wall-height" className="field-label field-label-with-tip">
                  <span>Wall Ht ({WALL_DEAD_PSF} psf)</span>
                  <FieldTooltip
                    label="Wall Height"
                    text="Height of exterior 2x6 stud wall supported directly above the header (15 psf dead load). Enter 0 ft when supporting only the top plate."
                  />
                </label>
                <select
                  id="calc-wall-height"
                  className="select-input mono"
                  value={wallHeightFt}
                  onChange={(e) => setWallHeightFt(Number.parseInt(e.target.value, 10))}
                >
                  {WALL_HEIGHT_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v === 0 ? '0 ft' : `${v} ft`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="calc-note" className="field-label">
                Note <span className="field-hint">(optional)</span>
              </label>
              <input
                id="calc-note"
                type="text"
                className="text-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Great room slider"
              />
            </div>
          </div>
        </section>

        <section
          className={`result-card ${cardStatusClass}`}
          aria-live="polite"
          aria-label="Header design result"
        >
          <div className="result-top">
            {result.kind === 'OK' && (
              <span className="status-pill ok">
                <CheckCircle2 size={14} />
                Schedule Match
              </span>
            )}
            {result.kind === 'ENGINEERED_OK' && (
              <span
                className="status-pill ok"
                style={{ background: '#e9f1f6', color: '#1e4d6b', borderColor: '#b7d5e8' }}
              >
                <CheckCircle2 size={14} />
                Engineered NDS ({result.material}) — PE Review
              </span>
            )}
            {(result.kind === 'ENGINEERING_REQUIRED' || result.kind === 'ENGINEERED_EXCEEDED') && (
              <span className="status-pill eng">
                <AlertTriangle size={14} />
                {result.kind === 'ENGINEERED_EXCEEDED'
                  ? 'Exceeds Catalog — Custom PE'
                  : 'Engineering Required'}
              </span>
            )}
            {result.kind === 'NOT_FOUND' && (
              <span className="status-pill missing">
                <HelpCircle size={14} />
                Not in Schedule
              </span>
            )}

            <span className="source-row-tag">
              {result.kind === 'OK' || result.kind === 'ENGINEERING_REQUIRED'
                ? `Excel source_row: ${result.sourceRow}`
                : result.kind === 'ENGINEERED_OK' || result.kind === 'ENGINEERED_EXCEEDED'
                  ? 'NDS-2018 ASD (2-ply first)'
                  : 'Excel source_row: —'}
            </span>
          </div>

          <div className="result-body">
            {result.kind === 'OK' && (
              <>
                <div>
                  <div className="result-primary-label">Header (as written in Excel schedule)</div>
                  <div className="result-header-value" id="result-header-description">
                    {result.description}
                  </div>
                </div>

                <div className="metrics-grid metrics-grid-2">
                  <div className="metric-box">
                    <div className="metric-label">Trimmers (ea side)</div>
                    <div className="metric-value" id="result-trimmers">
                      {result.trimmers}
                    </div>
                    <div className="metric-sub" id="result-trimmer-length">
                      Cut: {formatFeetInches(trimmerCutLengthIn)}
                    </div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">King Studs (ea side)</div>
                    <div className="metric-value" id="result-kings">
                      {result.kingStuds}
                    </div>
                  </div>
                </div>

                <WallSectionSvg description={result.description} members={result.members} />
              </>
            )}

            {result.kind === 'ENGINEERING_REQUIRED' && (
              <>
                <div>
                  <div className="result-primary-label">Prescriptive Status</div>
                  <div className="result-alert-title" id="result-eng-message">
                    {result.message}
                  </div>
                  <p className="result-alert-note">
                    No header size, member count, or trimmer count is prescribed for this load case.
                    Submit this opening to a licensed structural engineer.
                  </p>
                </div>

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">Header / Members</div>
                    <div className="metric-value" style={{ color: 'var(--danger)' }}>
                      —
                    </div>
                    <div className="metric-sub">Requires engineering</div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">Trimmer Cut Length</div>
                    <div className="metric-value" style={{ fontSize: '1.3rem' }}>
                      {formatFeetInches(trimmerCutLengthIn)}
                    </div>
                    <div className="metric-sub">{trimmerCutLengthIn}&quot; (RO − 1.5&quot; plate)</div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">King Studs (Exp {result.exposure})</div>
                    <div className="metric-value" id="result-kings">
                      {result.kingStuds}
                    </div>
                    <div className="metric-sub">Reference only</div>
                  </div>
                </div>
              </>
            )}

            {result.kind === 'ENGINEERED_OK' && (
              <>
                <div>
                  <div className="result-primary-label">
                    Preliminary Engineered Header ({result.fallbackCheckOrder})
                  </div>
                  <div className="result-header-value" id="result-header-description">
                    {result.description}
                  </div>
                </div>

                <div className="metrics-grid metrics-grid-2">
                  <div className="metric-box">
                    <div className="metric-label">Trimmers (ea side)</div>
                    <div className="metric-value" id="result-trimmers">
                      {result.trimmers}
                    </div>
                    <div className="metric-sub" id="result-trimmer-length">
                      Cut: {formatFeetInches(result.loads.trimmerCutLengthIn)}
                    </div>
                    <div className="metric-sub">
                      Gov: {result.loads.trimmerGoverningMode === 'buckling'
                        ? `NDS buckling (Cp=${result.loads.trimmerCp.toFixed(2)})`
                        : `bearing 405 psi (${result.loads.bearingLengthIn.toFixed(1)}" brg)`}
                    </div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">King Studs (ea side)</div>
                    <div className="metric-value" id="result-kings">
                      {result.kingStuds}
                    </div>
                    {result.exposureDWarning && (
                      <div className="metric-sub">Ref (Exp C min) — PE req’d</div>
                    )}
                  </div>
                </div>

                <WallSectionSvg
                  description={result.description}
                  members={result.members ?? 1}
                  plyWidthIn={result.selectedMember?.widthIn}
                />

                <div className="input-summary-strip" style={{ gap: '6px 14px' }}>
                  <span>
                    B/V Combo: {result.loads.governingComboLabel} (CD={result.loads.governingCd})
                  </span>
                  <span>
                    R={Math.round(result.loads.reactionLbs).toLocaleString()} lb (
                    {result.loads.reactionComboLabel})
                  </span>
                  {result.wallHeightFt > 0 && (
                    <span>
                      Wall Dead: +{Math.round(result.loads.wWallPlf)} plf ({result.wallHeightFt} ft ×{' '}
                      {WALL_DEAD_PSF} psf)
                    </span>
                  )}
                  <span>Bending: {(result.loads.bendingUtil * 100).toFixed(0)}%</span>
                  <span>Shear: {(result.loads.shearUtil * 100).toFixed(0)}%</span>
                  <span>Roof/Snow Defl: {(result.loads.snowDeflUtil * 100).toFixed(0)}%</span>
                  <span>Total Defl: {(result.loads.totalDeflUtil * 100).toFixed(0)}%</span>
                  <span>Bearing: {(result.loads.bearingUtil * 100).toFixed(0)}%</span>
                  <span>Buckling: {(result.loads.trimmerBucklingUtil * 100).toFixed(0)}%</span>
                </div>

                {result.exposureDWarning && (
                  <p className="field-hint" style={{ marginTop: '-6px', color: 'var(--danger)', fontWeight: 600 }}>
                    Wind Exposure D is not in prescriptive IRC Table R602.7.5. King stud count shown
                    uses Exposure C as a minimum reference baseline only — PE wind verification is
                    required.
                  </p>
                )}

                {result.loads.beamStabilityWarning && (
                  <p className="field-hint" style={{ marginTop: '-8px', color: 'var(--warn)', fontWeight: 600 }}>
                    Lateral Support Note (NDS 3.3.3): d/b ratio ={' '}
                    {result.loads.depthToWidthRatio.toFixed(2)} (&gt; 4.0). Provide continuous
                    lateral bracing along the compression edge.
                  </p>
                )}

                <p className="field-hint" style={{ marginTop: '-10px' }}>
                  Roof live <code>Lr = 20 psf</code> checked non-concurrent with snow{' '}
                  <code>S = {result.roofSnowPsf} psf</code> (ASCE 7 ASD 2.4.1). Shear checked
                  conservatively at support (<code>V = R</code>). Trimmer cut length = RO −{' '}
                  <code>1.5&quot;</code> single bottom plate.{' '}
                  {result.wallHeightFt > 0 && (
                    <>
                      2x6 wall dead = <code>15 psf</code> (conservative vs. ASCE 7 C3.1-1a
                      ~11–12 psf).{' '}
                    </>
                  )}
                  {result.note}
                </p>
              </>
            )}

            {result.kind === 'ENGINEERED_EXCEEDED' && (
              <>
                <div>
                  <div className="result-primary-label">Engineered Status</div>
                  <div className="result-alert-title" id="result-eng-message">
                    {result.description}
                  </div>
                  <p className="result-alert-note">{result.note}</p>
                </div>

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">End Reaction</div>
                    <div
                      className="metric-value"
                      style={{ fontSize: '1.35rem', color: 'var(--danger)' }}
                    >
                      {Math.round(result.loads.reactionLbs).toLocaleString()} lb
                    </div>
                    <div className="metric-sub">Governing: {result.loads.reactionComboLabel}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Trimmer Cut Length</div>
                    <div className="metric-value" style={{ fontSize: '1.3rem' }}>
                      {formatFeetInches(result.loads.trimmerCutLengthIn)}
                    </div>
                    <div className="metric-sub">Custom PE design</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">King Studs (Exp {result.exposure})</div>
                    <div className="metric-value">{result.kingStuds}</div>
                    <div className="metric-sub">Reference only (R602.7.5)</div>
                  </div>
                </div>
              </>
            )}

            {result.kind === 'NOT_FOUND' && (
              <div>
                <div className="result-primary-label">Lookup Status</div>
                <div className="result-missing-title" id="result-not-found-message">
                  {result.message}
                </div>
                <p className="result-alert-note">
                  This exact combination does not exist in <code>header_table.csv</code>. No
                  nearest row is substituted.
                </p>
              </div>
            )}

            <div className="result-actions">
              <button
                type="button"
                id="btn-add-to-report"
                className="btn btn-primary btn-lg"
                onClick={handleAdd}
              >
                {editingId ? <Pencil size={17} /> : <Plus size={18} />}
                {editingId ? `Update Header (${mark})` : `Add Calc to Report (${mark})`}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={handleCancelEdit}
                >
                  <X size={16} />
                  Cancel Edit
                </button>
              )}

              {addedToast && (
                <span className="feedback-toast" role="status">
                  {addedToast}
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Live Report Queue & One-Click Full Multi-Page PDF */}
      <section className="panel" aria-labelledby="report-queue-heading">
        <div className="panel-header">
          <div>
            <h2 id="report-queue-heading" className="panel-title">
              Report Builder — {items.length} Page{items.length === 1 ? '' : 's'} Ready
            </h2>
            <p className="field-hint">
              Each header added creates 1 full calculation sheet page in the PDF report
              {items.length > 0 ? ` (${items.length} headers = ${items.length}-page PDF).` : '.'}
            </p>
          </div>

          <div className="export-toolbar">
            <button
              type="button"
              id="btn-download-full-pdf"
              className="btn btn-primary"
              disabled={items.length === 0}
              onClick={() => downloadFullReportPdf(projectState)}
            >
              <FileDown size={16} />
              Download Full PDF ({items.length} {items.length === 1 ? 'Page' : 'Pages'})
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={items.length === 0}
              onClick={() => downloadSchedulePdf(projectState)}
            >
              Summary PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={items.length === 0}
              onClick={() => downloadScheduleCsv(projectState)}
            >
              <FileSpreadsheet size={15} />
              CSV
            </button>
            {usedLevels.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setRenameFrom(usedLevels[0]);
                  setRenameOpen((prev) => !prev);
                }}
              >
                <Layers size={14} />
                Rename Level
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => {
                  if (window.confirm('Clear all headers from the report queue?')) {
                    onClearAll();
                    setEditingId(null);
                  }
                }}
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {renameOpen && usedLevels.length > 0 && (
          <form onSubmit={handleApplyRenameLevel} className="inline-level-bar">
            <span className="inline-level-title">Rename Level:</span>
            <select
              className="select-input"
              value={renameFrom || usedLevels[0]}
              onChange={(e) => setRenameFrom(e.target.value)}
            >
              {usedLevels.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
            <span aria-hidden="true">→</span>
            <input
              type="text"
              className="text-input"
              value={renameTo}
              onChange={(e) => setRenameTo(e.target.value)}
              placeholder="New level name"
              required
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Apply
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setRenameOpen(false)}
            >
              Cancel
            </button>
          </form>
        )}

        {copyTargetId && (
          <form onSubmit={handleApplyCopyToLevel} className="inline-level-bar">
            <span className="inline-level-title">Copy header to Level:</span>
            <input
              type="text"
              list="level-suggestions"
              className="text-input"
              value={copyTargetLevel}
              onChange={(e) => setCopyTargetLevel(e.target.value)}
              placeholder="e.g., Level 2"
              required
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Copy
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setCopyTargetId(null);
                setCopyTargetLevel('');
              }}
            >
              Cancel
            </button>
          </form>
        )}

        {items.length > 0 && (qa.duplicateMarks.length > 0 || qa.missingLevelCount > 0) && (
          <div className="qa-inline-warn" role="status">
            <AlertTriangle size={14} />
            <span>
              {qa.duplicateMarks.length > 0 && (
                <>
                  Duplicate mark
                  {qa.duplicateMarks.length === 1 ? '' : 's'}:{' '}
                  <strong>
                    {qa.duplicateMarks
                      .map((d) => `${d.level || 'No Level'} / ${d.mark} (×${d.count})`)
                      .join(', ')}
                  </strong>
                  .{' '}
                </>
              )}
              {qa.missingLevelCount > 0 && (
                <>
                  {qa.missingLevelCount} header{qa.missingLevelCount === 1 ? '' : 's'} missing a{' '}
                  <strong>Level</strong>.
                </>
              )}
            </span>
          </div>
        )}

        {items.length > 0 && (
          <div className="status-filter-bar" role="group" aria-label="Filter report by status">
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ALL')}
            >
              All ({statusCounts.total})
            </button>
            <button
              type="button"
              className={`filter-pill ok ${statusFilter === 'OK' ? 'active' : ''}`}
              onClick={() => setStatusFilter('OK')}
            >
              Table OK ({statusCounts.ok})
            </button>
            <button
              type="button"
              className={`filter-pill eng-ok ${statusFilter === 'ENGINEERED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ENGINEERED')}
            >
              Engineered NDS ({statusCounts.eng})
            </button>
            <button
              type="button"
              className={`filter-pill action ${statusFilter === 'ACTION' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ACTION')}
            >
              Action Required ({statusCounts.action})
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div className="empty-state">
            <p>
              Enter header span, opening height, and tributaries above, then press{' '}
              <strong>Enter</strong> (or click <strong>Add Calc to Report</strong>) to build your
              multi-page PDF report.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="center-cell">Page</th>
                  <th>Level</th>
                  <th>Mark</th>
                  <th className="center-cell">Qty</th>
                  <th className="num-cell">Span</th>
                  <th className="center-cell">RO Ht</th>
                  <th className="center-cell">Trimmer Cut</th>
                  <th className="center-cell">Trib (R/F/W)</th>
                  <th className="num-cell">Snow</th>
                  <th className="center-cell">Exp</th>
                  <th>Header (description)</th>
                  <th className="center-cell">Trim</th>
                  <th className="center-cell">Kings</th>
                  <th className="center-cell">Basis</th>
                  <th className="center-cell">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(({ item, pageNumber, res }) => {
                  const roIn = item.opening_height_in ?? DEFAULT_OPENING_HEIGHT_IN;
                  const cutIn = computeTrimmerCutLengthIn(roIn);
                  const pairKey = `${(item.level ?? '').trim().toLowerCase()}||${item.mark.trim().toLowerCase()}`;
                  const isDupMark = duplicatePairSet.has(pairKey);
                  const isEditing = editingId === item.id;
                  const rowClass = isEditing
                    ? 'row-editing'
                    : res.kind === 'ENGINEERING_REQUIRED' || res.kind === 'ENGINEERED_EXCEEDED'
                      ? 'row-eng'
                      : res.kind === 'NOT_FOUND'
                        ? 'row-missing'
                        : '';
                  return (
                    <tr key={item.id} className={rowClass}>
                      <td className="center-cell mono-cell" style={{ color: 'var(--ink-muted)' }}>
                        p.{pageNumber}
                      </td>
                      <td style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
                        {item.level?.trim() || (
                          <span style={{ color: 'var(--warn)', fontWeight: 600 }}>—</span>
                        )}
                      </td>
                      <td className="mono-cell" style={{ fontWeight: 700 }}>
                        {item.mark}
                        {isDupMark && (
                          <span
                            className="dup-badge"
                            title="Duplicate Level + Mark in report"
                          >
                            DUP
                          </span>
                        )}
                      </td>
                      <td className="center-cell mono-cell">{item.qty}</td>
                      <td className="num-cell">{item.span_ft}′</td>
                      <td className="center-cell mono-cell">{formatFeetInches(roIn)}</td>
                      <td className="center-cell mono-cell">{formatFeetInches(cutIn)}</td>
                      <td className="center-cell mono-cell">
                        {item.roof_trib_ft}/{item.floor_trib_ft}/{item.wall_height_ft ?? 0}
                      </td>
                      <td className="num-cell">{item.roof_snow}</td>
                      <td className="center-cell mono-cell">{item.exposure}</td>
                      <td
                        className={
                          res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? 'mono-cell' : ''
                        }
                      >
                        {res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? (
                          res.description
                        ) : (
                          <strong>
                            {res.kind === 'ENGINEERING_REQUIRED'
                              ? 'Engineering required'
                              : res.kind === 'ENGINEERED_EXCEEDED'
                                ? 'Exceeds PSL — Custom PE'
                                : 'Not in schedule'}
                          </strong>
                        )}
                      </td>
                      <td className="center-cell mono-cell">
                        {res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? res.trimmers : '—'}
                      </td>
                      <td className="center-cell mono-cell">
                        {res.kind === 'OK' || res.kind === 'ENGINEERED_OK'
                          ? res.kingStuds
                          : res.kind === 'ENGINEERING_REQUIRED' ||
                              res.kind === 'ENGINEERED_EXCEEDED'
                            ? `${res.kingStuds} (ref)`
                            : '—'}
                      </td>
                      <td className="center-cell mono-cell">
                        {res.kind === 'OK' || res.kind === 'ENGINEERING_REQUIRED'
                          ? `R${res.sourceRow}`
                          : res.kind === 'ENGINEERED_OK' || res.kind === 'ENGINEERED_EXCEEDED'
                            ? 'NDS'
                            : '—'}
                      </td>
                      <td className="center-cell">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-icon"
                            onClick={() => handleStartEdit(item)}
                            title={`Edit ${item.mark}`}
                            aria-label={`Edit ${item.mark}`}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-icon"
                            onClick={() => onDuplicateItem(item.id)}
                            title={`Duplicate ${item.mark}`}
                            aria-label={`Duplicate ${item.mark}`}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-icon"
                            onClick={() => {
                              setCopyTargetId(item.id);
                              setCopyTargetLevel('');
                            }}
                            title={`Copy ${item.mark} to another level`}
                            aria-label={`Copy ${item.mark} to another level`}
                          >
                            <Layers size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            onClick={() => {
                              if (editingId === item.id) handleCancelEdit();
                              onDeleteItem(item.id);
                            }}
                            title={`Delete ${item.mark}`}
                            aria-label={`Delete ${item.mark}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
