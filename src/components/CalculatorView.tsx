import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileDown,
  FileSpreadsheet,
  Flame,
  HelpCircle,
  Plus,
  Settings2,
  Snowflake,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EXPOSURE_OPTIONS,
  FLOOR_TRIB_OPTIONS,
  ROOF_TRIB_OPTIONS,
  SPAN_OPTIONS,
  WALL_DEAD_PSF,
  WALL_HEIGHT_OPTIONS,
} from '../lib/constants';
import { downloadFullReportPdf, downloadScheduleCsv, downloadSchedulePdf } from '../lib/export';
import { resolveHeader } from '../lib/engineered';
import { downloadSampleBatchCsv, parseBatchCsv } from '../lib/projectFiles';
import type { ProjectInfo, ProjectState, ScheduleItem, SnowType, WindExposure } from '../lib/types';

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
  onBatchAdd: (entries: ScheduleItem[]) => void;
  onDuplicateItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

type ReportFilter = 'ALL' | 'OK' | 'ENGINEERED' | 'ACTION';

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
  onBatchAdd,
  onDuplicateItem,
  onDeleteItem,
  onClearAll,
}: CalculatorViewProps) {
  const [customMark, setCustomMark] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [showOverrides, setShowOverrides] = useState(false);
  const [overrideExp, setOverrideExp] = useState<WindExposure | null>(null);
  const [overrideRoof, setOverrideRoof] = useState<number | null>(null);
  const [overrideFloor, setOverrideFloor] = useState<number | null>(null);
  const [overrideWallHeight, setOverrideWallHeight] = useState<number | null>(null);
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [statusFilter, setStatusFilter] = useState<ReportFilter>('ALL');

  const spanSelectRef = useRef<HTMLSelectElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const mark = customMark ?? suggestedMark;
  const activeExposure = overrideExp ?? project.defaultExposure;
  const activeRoofTrib = overrideRoof ?? project.defaultRoofTrib;
  const activeFloorTrib = overrideFloor ?? project.defaultFloorTrib;
  const activeWallHeight = overrideWallHeight ?? project.defaultWallHeightFt;
  const activeSnow = snowType === 'heated' ? project.heatedSnow : project.unheatedSnow;

  useEffect(() => {
    if (!addedToast) return;
    const t = window.setTimeout(() => setAddedToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [addedToast]);

  useEffect(() => {
    if (!batchFeedback) return;
    const t = window.setTimeout(() => setBatchFeedback(null), 5000);
    return () => window.clearTimeout(t);
  }, [batchFeedback]);

  // Synchronous lookup: <=70 psf, no wall above, Exp B/C -> exact CSV; otherwise NDS-2018 ASD.
  const result = resolveHeader({
    exposure: activeExposure,
    span_ft: spanFt,
    roof_trib_ft: activeRoofTrib,
    floor_trib_ft: activeFloorTrib,
    roof_snow: activeSnow,
    wall_height_ft: activeWallHeight,
  });

  const handleAdd = () => {
    const cleanMark = mark.trim() || suggestedMark;
    const cleanQty = Number.isFinite(qty) && qty >= 1 ? Math.floor(qty) : 1;
    onAddToReport({
      mark: cleanMark,
      qty: cleanQty,
      exposure: activeExposure,
      span_ft: spanFt,
      roof_trib_ft: activeRoofTrib,
      floor_trib_ft: activeFloorTrib,
      roof_snow: activeSnow,
      wall_height_ft: activeWallHeight,
      snowType,
      note: note.trim(),
    });
    setCustomMark(null);
    setNote('');
    setQty(1);
    setAddedToast(
      `Added ${cleanMark} to report (${items.length + 1} page${items.length + 1 === 1 ? '' : 's'} ready)`
    );
    // Keep focus on Span dropdown for keyboard rapid-entry across 50+ headers.
    spanSelectRef.current?.focus();
  };

  const handleRapidKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleBatchCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { items: imported, skipped } = parseBatchCsv(text, project, items);
      if (imported.length === 0) {
        setBatchFeedback({
          kind: 'err',
          text: `No headers imported. ${skipped[0] ?? 'Check CSV columns (Mark, Qty, Span, SnowType, Note).'}`,
        });
        return;
      }
      onBatchAdd(imported);
      const skipNote = skipped.length > 0 ? ` (${skipped.length} row${skipped.length === 1 ? '' : 's'} skipped)` : '';
      setBatchFeedback({
        kind: 'ok',
        text: `Imported ${imported.length} header${imported.length === 1 ? '' : 's'} from "${file.name}"${skipNote}`,
      });
    } catch (err) {
      setBatchFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to parse batch CSV.',
      });
    }
  };

  const evaluatedItems = useMemo(
    () =>
      items.map((item, idx) => ({
        item,
        pageNumber: idx + 1,
        res: resolveHeader({
          exposure: item.exposure,
          span_ft: item.span_ft,
          roof_trib_ft: item.roof_trib_ft,
          floor_trib_ft: item.floor_trib_ft,
          roof_snow: item.roof_snow,
          wall_height_ft: item.wall_height_ft ?? 0,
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
  const hasCustomOverride =
    overrideExp !== null ||
    overrideRoof !== null ||
    overrideFloor !== null ||
    overrideWallHeight !== null;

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
              <Flame size={13} /> Heated Snow: <strong>{project.heatedSnow}</strong>
            </span>
            <span>
              <Snowflake size={13} /> Unheated Snow: <strong>{project.unheatedSnow}</strong>
            </span>
            <span>
              Exp: <strong>{project.defaultExposure}</strong>
            </span>
            <span>
              Trib: <strong>R{project.defaultRoofTrib} / F{project.defaultFloorTrib} ft</strong>
            </span>
            <span>
              Wall Ht:{' '}
              <strong>
                {project.defaultWallHeightFt} ft
                {project.defaultWallHeightFt > 0
                  ? ` (+${project.defaultWallHeightFt * WALL_DEAD_PSF} plf)`
                  : ''}
              </strong>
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
              Step 2 — Size a Header
            </h2>
            <span className="field-hint">Only span &amp; snow type needed</span>
          </div>

          <div className="panel-body field-stack" onKeyDown={handleRapidKeyDown}>
            <div className="sizing-row-inline">
              <div className="field-group" style={{ flex: 1 }}>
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

              <div className="field-group" style={{ width: '96px' }}>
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

            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="calc-span" className="field-label">
                  Header Span (ft)
                </label>
                <span className="field-hint">Press Enter to add</span>
              </div>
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
                    <div className="snow-toggle-val">Snow = {project.heatedSnow}</div>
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
                    <div className="snow-toggle-val">Snow = {project.unheatedSnow}</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="calc-note" className="field-label">
                Note <span className="field-hint">(optional, printed on calc page)</span>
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

            <div className="override-block">
              <button
                type="button"
                className="override-toggle"
                onClick={() => setShowOverrides((s) => !s)}
                aria-expanded={showOverrides}
              >
                <span>
                  Override exposure / tributaries{hasCustomOverride ? ' (active)' : ''}
                </span>
                {showOverrides ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showOverrides && (
                <div className="override-grid">
                  <div className="field-group">
                    <label htmlFor="ov-exp" className="field-label">
                      Exposure
                    </label>
                    <select
                      id="ov-exp"
                      className="select-input mono"
                      value={activeExposure}
                      onChange={(e) => setOverrideExp(e.target.value as WindExposure)}
                    >
                      {EXPOSURE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          Exp {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="ov-roof" className="field-label">
                      Roof Trib
                    </label>
                    <select
                      id="ov-roof"
                      className="select-input mono"
                      value={activeRoofTrib}
                      onChange={(e) => setOverrideRoof(Number.parseInt(e.target.value, 10))}
                    >
                      {ROOF_TRIB_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v} ft
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="ov-floor" className="field-label">
                      Floor Trib
                    </label>
                    <select
                      id="ov-floor"
                      className="select-input mono"
                      value={activeFloorTrib}
                      onChange={(e) => setOverrideFloor(Number.parseInt(e.target.value, 10))}
                    >
                      {FLOOR_TRIB_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v} ft
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group" style={{ gridColumn: '1 / -1' }}>
                    <label htmlFor="ov-wall" className="field-label">
                      Ext. Wall Height on Header ({WALL_DEAD_PSF} psf dead load)
                    </label>
                    <select
                      id="ov-wall"
                      className="select-input mono"
                      value={activeWallHeight}
                      onChange={(e) => setOverrideWallHeight(Number.parseInt(e.target.value, 10))}
                    >
                      {WALL_HEIGHT_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v === 0
                            ? '0 ft (no wall above header)'
                            : `${v} ft (+${v * WALL_DEAD_PSF} plf dead load)`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {hasCustomOverride && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ gridColumn: '1 / -1' }}
                      onClick={() => {
                        setOverrideExp(null);
                        setOverrideRoof(null);
                        setOverrideFloor(null);
                        setOverrideWallHeight(null);
                      }}
                    >
                      Reset to Project Setup Defaults
                    </button>
                  )}
                </div>
              )}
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
              <span className="status-pill ok" style={{ background: '#e9f1f6', color: '#1e4d6b', borderColor: '#b7d5e8' }}>
                <CheckCircle2 size={14} />
                Engineered NDS ({result.material}) — PE Review
              </span>
            )}
            {(result.kind === 'ENGINEERING_REQUIRED' || result.kind === 'ENGINEERED_EXCEEDED') && (
              <span className="status-pill eng">
                <AlertTriangle size={14} />
                {result.kind === 'ENGINEERED_EXCEEDED' ? 'Exceeds Catalog — Custom PE' : 'Engineering Required'}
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
                  ? 'NDS-2018 ASD (HF #2 → LVL → PSL)'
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

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">Members</div>
                    <div className="metric-value" id="result-members">
                      {result.members}
                    </div>
                    <div className="metric-sub">
                      {result.members === 1
                        ? 'Single member'
                        : `${result.members} identical members`}
                    </div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">Trimmer Studs</div>
                    <div className="metric-value" id="result-trimmers">
                      {result.trimmers}
                    </div>
                    <div className="metric-sub">Each side (per schedule)</div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">King Studs (Exp {result.exposure})</div>
                    <div className="metric-value" id="result-kings">
                      {result.kingStuds}
                    </div>
                    <div className="metric-sub">Exterior, IRC R602.7.5</div>
                  </div>
                </div>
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
                    <div className="metric-label">Trimmer Studs</div>
                    <div className="metric-value" style={{ color: 'var(--danger)' }}>
                      —
                    </div>
                    <div className="metric-sub">Requires engineering</div>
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

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">Members</div>
                    <div className="metric-value" id="result-members">
                      {result.members}
                    </div>
                    <div className="metric-sub">{result.material}</div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">Min Trimmer Studs</div>
                    <div className="metric-value" id="result-trimmers">
                      {result.trimmers}
                    </div>
                    <div className="metric-sub">
                      HF #2 plate Fc⊥=405 psi ({result.loads.bearingLengthIn.toFixed(1)}&quot; brg)
                    </div>
                  </div>

                  <div className="metric-box">
                    <div className="metric-label">Min King Studs (Exp {result.exposure})</div>
                    <div className="metric-value" id="result-kings">
                      {result.kingStuds}
                    </div>
                    <div className="metric-sub">
                      {result.exposureDWarning
                        ? 'Ref (Exp C min) — PE req’d'
                        : 'IRC 2018 Table R602.7.5'}
                    </div>
                  </div>
                </div>

                <div className="input-summary-strip" style={{ gap: '6px 16px' }}>
                  <span>Combo: {result.loads.governingComboLabel} (CD={result.loads.governingCd})</span>
                  <span>w={Math.round(result.loads.wGovPlf)} plf</span>
                  {result.wallHeightFt > 0 && (
                    <span>
                      Wall Dead: +{Math.round(result.loads.wWallPlf)} plf ({result.wallHeightFt} ft × {WALL_DEAD_PSF} psf)
                    </span>
                  )}
                  <span>Bending: {(result.loads.bendingUtil * 100).toFixed(0)}%</span>
                  <span>Shear: {(result.loads.shearUtil * 100).toFixed(0)}%</span>
                  <span>Snow Defl: {(result.loads.snowDeflUtil * 100).toFixed(0)}%</span>
                  <span>Total Defl: {(result.loads.totalDeflUtil * 100).toFixed(0)}%</span>
                  <span>Bearing: {(result.loads.bearingUtil * 100).toFixed(0)}%</span>
                </div>
                {result.exposureDWarning && (
                  <p
                    className="field-hint"
                    style={{
                      marginTop: '-6px',
                      color: 'var(--danger)',
                      fontWeight: 600,
                    }}
                  >
                    Wind Exposure D is not in prescriptive IRC Table R602.7.5. King stud count shown
                    uses Exposure C as a minimum reference baseline only — PE wind verification is
                    required.
                  </p>
                )}
                <p className="field-hint" style={{ marginTop: '-10px' }}>
                  Roof live load <code>Lr = 20 psf</code> checked non-concurrent with snow{' '}
                  <code>S = {result.roofSnowPsf} psf</code> per ASCE 7 ASD 2.4.1.{' '}
                  {result.wallHeightFt > 0 && (
                    <>
                      2x6 wall dead load uses <code>15 psf</code> (conservative vs. ASCE 7
                      C3.1-1a typical ~11–12 psf siding).{' '}
                    </>
                  )}
                  {result.note}
                </p>
              </>
            )}

            {result.kind === 'ENGINEERED_EXCEEDED' && (
              <>
                <div>
                  <div className="result-primary-label">Engineered Status (80–150 psf)</div>
                  <div className="result-alert-title" id="result-eng-message">
                    {result.description}
                  </div>
                  <p className="result-alert-note">{result.note}</p>
                </div>

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">End Reaction</div>
                    <div className="metric-value" style={{ fontSize: '1.35rem', color: 'var(--danger)' }}>
                      {Math.round(result.loads.reactionLbs).toLocaleString()} lb
                    </div>
                    <div className="metric-sub">Governing: {result.loads.governingComboLabel}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Min Trimmers</div>
                    <div className="metric-value" style={{ color: 'var(--danger)' }}>—</div>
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

            <div className="input-summary-strip" aria-label="Applied lookup key">
              <span>Mark: {mark}</span>
              <span>Span: {spanFt} ft</span>
              <span>
                {snowType === 'heated' ? 'Heated' : 'Unheated'} Snow: {activeSnow}
              </span>
              <span>Exp: {activeExposure}</span>
              <span>Roof Trib: {activeRoofTrib} ft</span>
              <span>Floor Trib: {activeFloorTrib} ft</span>
            </div>

            <div className="result-actions">
              <button
                type="button"
                id="btn-add-to-report"
                className="btn btn-primary btn-lg"
                onClick={handleAdd}
              >
                <Plus size={18} />
                Add Calc to Report ({mark})
              </button>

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
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={handleBatchCsvUpload}
            />
            <button
              type="button"
              id="btn-import-batch-csv"
              className="btn btn-secondary"
              onClick={() => csvInputRef.current?.click()}
              title="Import multiple openings from a CSV (Mark, Qty, Span, SnowType, Note)"
            >
              <Upload size={15} />
              Import Batch CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={downloadSampleBatchCsv}
              title="Download a sample CSV template"
            >
              Template
            </button>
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
            {items.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => {
                  if (window.confirm('Clear all headers from the report queue?')) {
                    onClearAll();
                  }
                }}
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {batchFeedback && (
          <div
            role="status"
            style={{
              padding: '9px 18px',
              fontSize: '0.84rem',
              fontWeight: 600,
              borderBottom: '1px solid var(--border)',
              background: batchFeedback.kind === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
              color: batchFeedback.kind === 'ok' ? 'var(--ok)' : 'var(--danger)',
            }}
          >
            {batchFeedback.text}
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
              Select a span and roof snow type above, press <strong>Enter</strong> (or click{' '}
              <strong>Add Calc to Report</strong>), or <strong>Import Batch CSV</strong> to build
              your multi-page PDF report.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="center-cell">Page</th>
                  <th>Mark</th>
                  <th className="center-cell">Qty</th>
                  <th className="num-cell">Span (ft)</th>
                  <th className="center-cell">Snow Type</th>
                  <th className="num-cell">Snow</th>
                  <th className="center-cell">Exp</th>
                  <th>Header (description)</th>
                  <th className="center-cell">Members</th>
                  <th className="center-cell">Trimmers</th>
                  <th className="center-cell">Kings</th>
                  <th className="center-cell">Row</th>
                  <th className="center-cell">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(({ item, pageNumber, res }) => {
                  const rowClass =
                    res.kind === 'ENGINEERING_REQUIRED' || res.kind === 'ENGINEERED_EXCEEDED'
                      ? 'row-eng'
                      : res.kind === 'NOT_FOUND'
                        ? 'row-missing'
                        : '';
                  return (
                    <tr key={item.id} className={rowClass}>
                      <td className="center-cell mono-cell" style={{ color: 'var(--ink-muted)' }}>
                        p.{pageNumber}
                      </td>
                      <td className="mono-cell" style={{ fontWeight: 700 }}>
                        {item.mark}
                      </td>
                      <td className="center-cell mono-cell">{item.qty}</td>
                      <td className="num-cell">{item.span_ft}</td>
                      <td className="center-cell">
                        {item.snowType === 'heated'
                          ? 'Heated'
                          : item.snowType === 'unheated'
                            ? 'Unheated'
                            : 'Custom'}
                      </td>
                      <td className="num-cell">{item.roof_snow}</td>
                      <td className="center-cell mono-cell">{item.exposure}</td>
                      <td className={res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? 'mono-cell' : ''}>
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
                        {res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? res.members : '—'}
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
                          ? res.sourceRow
                          : res.kind === 'ENGINEERED_OK' || res.kind === 'ENGINEERED_EXCEEDED'
                            ? 'NDS'
                            : '—'}
                      </td>
                      <td className="center-cell">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-icon"
                            onClick={() => onDuplicateItem(item.id)}
                            title={`Duplicate ${item.mark}`}
                            aria-label={`Duplicate ${item.mark}`}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            onClick={() => onDeleteItem(item.id)}
                            title={`Delete ${item.mark}`}
                            aria-label={`Delete ${item.mark}`}
                          >
                            <Trash2 size={14} />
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
