import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  FLOOR_TRIB_OPTIONS,
  ROOF_SNOW_OPTIONS,
  ROOF_TRIB_OPTIONS,
  SPAN_OPTIONS,
} from '../lib/constants';
import { HEADER_DATASET } from '../lib/lookup';
import type { HeaderRow, LookupInput } from '../lib/types';

interface TableBrowserViewProps {
  onUseRow: (input: Partial<LookupInput>) => void;
}

const PAGE_SIZE = 50;

export function TableBrowserView({ onUseRow }: TableBrowserViewProps) {
  const [spanFilter, setSpanFilter] = useState<string>('ALL');
  const [roofFilter, setRoofFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [snowFilter, setSnowFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OK' | 'ENGINEERING_REQUIRED'>('ALL');
  const [page, setPage] = useState(0);

  const filteredRows = useMemo(() => {
    return HEADER_DATASET.rows.filter((row: HeaderRow) => {
      if (spanFilter !== 'ALL' && row.span_ft !== Number(spanFilter)) return false;
      if (roofFilter !== 'ALL' && row.roof_trib_ft !== Number(roofFilter)) return false;
      if (floorFilter !== 'ALL' && row.floor_trib_ft !== Number(floorFilter)) return false;
      if (snowFilter !== 'ALL' && row.roof_snow !== Number(snowFilter)) return false;
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      return true;
    });
  }, [spanFilter, roofFilter, floorFilter, snowFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const startIdx = safePage * PAGE_SIZE;
  const pageRows = filteredRows.slice(startIdx, startIdx + PAGE_SIZE);

  const resetFilters = () => {
    setSpanFilter('ALL');
    setRoofFilter('ALL');
    setFloorFilter('ALL');
    setSnowFilter('ALL');
    setStatusFilter('ALL');
    setPage(0);
  };

  const hasFilters =
    spanFilter !== 'ALL' ||
    roofFilter !== 'ALL' ||
    floorFilter !== 'ALL' ||
    snowFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  return (
    <section className="panel" aria-labelledby="browser-heading">
      <div className="panel-header">
        <div>
          <h2 id="browser-heading" className="panel-title">
            Schedule Table Browser (Read-Only)
          </h2>
          <p className="field-hint">
            Showing {filteredRows.length.toLocaleString()} of{' '}
            {HEADER_DATASET.meta.rowCount.toLocaleString()} rows from{' '}
            <code>{HEADER_DATASET.meta.sourceFile}</code>
          </p>
        </div>
        {hasFilters && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
            <RotateCcw size={14} />
            Clear Filters
          </button>
        )}
      </div>

      <div className="panel-body" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="filter-grid">
          <div className="field-group">
            <label htmlFor="flt-span" className="field-label">
              Span (ft)
            </label>
            <select
              id="flt-span"
              className="select-input mono"
              value={spanFilter}
              onChange={(e) => {
                setSpanFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">All spans</option>
              {SPAN_OPTIONS.map((v) => (
                <option key={v} value={String(v)}>
                  {v} ft
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="flt-roof" className="field-label">
              Roof trib (ft)
            </label>
            <select
              id="flt-roof"
              className="select-input mono"
              value={roofFilter}
              onChange={(e) => {
                setRoofFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">All roof</option>
              {ROOF_TRIB_OPTIONS.map((v) => (
                <option key={v} value={String(v)}>
                  {v} ft
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="flt-floor" className="field-label">
              Floor trib (ft)
            </label>
            <select
              id="flt-floor"
              className="select-input mono"
              value={floorFilter}
              onChange={(e) => {
                setFloorFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">All floor</option>
              {FLOOR_TRIB_OPTIONS.map((v) => (
                <option key={v} value={String(v)}>
                  {v} ft
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="flt-snow" className="field-label">
              Roof snow
            </label>
            <select
              id="flt-snow"
              className="select-input mono"
              value={snowFilter}
              onChange={(e) => {
                setSnowFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">All snow</option>
              {ROOF_SNOW_OPTIONS.map((v) => (
                <option key={v} value={String(v)}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="flt-status" className="field-label">
              Status
            </label>
            <select
              id="flt-status"
              className="select-input"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'OK' | 'ENGINEERING_REQUIRED');
                setPage(0);
              }}
            >
              <option value="ALL">All statuses</option>
              <option value="OK">OK ({HEADER_DATASET.meta.okCount.toLocaleString()})</option>
              <option value="ENGINEERING_REQUIRED">
                Engineering required ({HEADER_DATASET.meta.engineeringRequiredCount})
              </option>
            </select>
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th className="num-cell">Row</th>
              <th className="num-cell">Span (ft)</th>
              <th className="num-cell">Roof (ft)</th>
              <th className="num-cell">Floor (ft)</th>
              <th className="num-cell">Snow</th>
              <th className="center-cell">Kings B</th>
              <th className="center-cell">Kings C</th>
              <th className="center-cell">Trimmers</th>
              <th className="center-cell">Members</th>
              <th>Header (description)</th>
              <th className="center-cell">Status</th>
              <th className="center-cell">Open</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={12} style={{ textAlign: 'center', padding: '32px', color: 'var(--ink-muted)' }}>
                  No rows match these filters.
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr
                  key={row.source_row}
                  className={row.status === 'ENGINEERING_REQUIRED' ? 'row-eng' : ''}
                >
                  <td className="num-cell">{row.source_row}</td>
                  <td className="num-cell">{row.span_ft}</td>
                  <td className="num-cell">{row.roof_trib_ft}</td>
                  <td className="num-cell">{row.floor_trib_ft}</td>
                  <td className="num-cell">{row.roof_snow}</td>
                  <td className="center-cell mono-cell">{row.king_studs_exp_b}</td>
                  <td className="center-cell mono-cell">{row.king_studs_exp_c}</td>
                  <td className="center-cell mono-cell">
                    {row.status === 'OK' ? row.trimmers : '—'}
                  </td>
                  <td className="center-cell mono-cell">
                    {row.status === 'OK' ? row.members : '—'}
                  </td>
                  <td className={row.status === 'OK' ? 'mono-cell' : ''}>
                    {row.status === 'OK' ? (
                      row.description
                    ) : (
                      <strong>Engineering required</strong>
                    )}
                  </td>
                  <td className="center-cell">
                    <span
                      className={`status-pill ${row.status === 'OK' ? 'ok' : 'eng'}`}
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      {row.status === 'OK' ? 'OK' : 'ENG REQ'}
                    </span>
                  </td>
                  <td className="center-cell">
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      title="Open in Calculator"
                      aria-label={`Open row ${row.source_row} in Calculator`}
                      onClick={() =>
                        onUseRow({
                          span_ft: row.span_ft,
                          roof_trib_ft: row.roof_trib_ft,
                          floor_trib_ft: row.floor_trib_ft,
                          roof_snow: row.roof_snow,
                        })
                      }
                    >
                      <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <span>
          {filteredRows.length === 0
            ? '0 rows'
            : `Rows ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, filteredRows.length)} of ${filteredRows.length.toLocaleString()}`}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            <ChevronLeft size={14} />
            Prev
          </button>
          <span className="mono-cell" style={{ fontSize: '0.82rem' }}>
            Page {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          >
            Next
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}
