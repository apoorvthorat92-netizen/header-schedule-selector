import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { DESIGN_CRITERIA } from '../lib/constants';
import {
  downloadFullReportPdf,
  downloadScheduleCsv,
  downloadSchedulePdf,
  formatExportDate,
} from '../lib/export';
import { resolveHeader } from '../lib/engineered';
import { HEADER_DATASET } from '../lib/lookup';
import type { ProjectState } from '../lib/types';

interface ExportViewProps {
  state: ProjectState;
}

export function ExportView({ state }: ExportViewProps) {
  const exportDate = formatExportDate();
  const hasItems = state.items.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <section className="panel no-print" aria-labelledby="export-actions-heading">
        <div className="panel-header">
          <div>
            <h2 id="export-actions-heading" className="panel-title">
              Export Report &amp; Schedule
            </h2>
            <p className="field-hint">
              Full PDF Report generates <strong>1 calculation sheet page per header</strong> (
              {state.items.length} header{state.items.length === 1 ? '' : 's'} ={' '}
              {state.items.length} page{state.items.length === 1 ? '' : 's'}). Data version:{' '}
              <code>{HEADER_DATASET.meta.version}</code>.
            </p>
          </div>

          <div className="export-toolbar">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!hasItems}
              onClick={() => downloadFullReportPdf(state)}
            >
              <FileDown size={16} />
              Full PDF Report ({state.items.length} {state.items.length === 1 ? 'Page' : 'Pages'})
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => downloadSchedulePdf(state)}
            >
              Summary Table PDF
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => downloadScheduleCsv(state)}
            >
              <FileSpreadsheet size={16} />
              Download CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => window.print()}
            >
              <Printer size={16} />
              Print View
            </button>
          </div>
        </div>
      </section>

      <article className="print-sheet" aria-label="Printable header schedule preview">
        <header className="sheet-header">
          <div>
            <h2 className="sheet-title">HEADER SCHEDULE</h2>
            <p className="field-hint">
              US Single-Family, Timber Framed (Colorado) · Table Lookup Only (No Structural Formulas)
            </p>
          </div>
          <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
            <div>Date: {exportDate}</div>
            <div>Data Version: {HEADER_DATASET.meta.version}</div>
          </div>
        </header>

        <div className="sheet-meta-grid">
          <div className="sheet-block">
            <h4>Project Information</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <div>
                <strong>Project:</strong> {state.project.name || '—'}
              </div>
              <div>
                <strong>Address:</strong> {state.project.address || '—'}
              </div>
              <div>
                <strong>Designer:</strong> {state.project.designer || '—'}
              </div>
            </div>
          </div>

          <div className="sheet-block">
            <h4>Design Criteria</h4>
            <ul>
              {DESIGN_CRITERIA.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mark</th>
                <th className="center-cell">Qty</th>
                <th className="center-cell">Exp</th>
                <th className="num-cell">Span (ft)</th>
                <th className="num-cell">Roof (ft)</th>
                <th className="num-cell">Floor (ft)</th>
                <th className="num-cell">Snow</th>
                <th>Header (description)</th>
                <th className="center-cell">Members</th>
                <th className="center-cell">Trimmers</th>
                <th className="center-cell">King Studs</th>
                <th className="center-cell">Source Row</th>
              </tr>
            </thead>
            <tbody>
              {!hasItems ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '24px' }}>
                    No openings in schedule yet. Add openings from the Calculator or Schedule tab.
                  </td>
                </tr>
              ) : (
                state.items.map((item) => {
                  const res = resolveHeader({
                    exposure: item.exposure,
                    span_ft: item.span_ft,
                    roof_trib_ft: item.roof_trib_ft,
                    floor_trib_ft: item.floor_trib_ft,
                    roof_snow: item.roof_snow,
                  });

                  const rowClass =
                    res.kind === 'ENGINEERING_REQUIRED' || res.kind === 'ENGINEERED_EXCEEDED'
                      ? 'row-eng'
                      : res.kind === 'NOT_FOUND'
                        ? 'row-missing'
                        : '';

                  return (
                    <tr key={item.id} className={rowClass}>
                      <td className="mono-cell" style={{ fontWeight: 700 }}>
                        {item.mark}
                      </td>
                      <td className="center-cell mono-cell">{item.qty}</td>
                      <td className="center-cell mono-cell">{item.exposure}</td>
                      <td className="num-cell">{item.span_ft}</td>
                      <td className="num-cell">{item.roof_trib_ft}</td>
                      <td className="num-cell">{item.floor_trib_ft}</td>
                      <td className="num-cell">{item.roof_snow}</td>
                      <td className={res.kind === 'OK' || res.kind === 'ENGINEERED_OK' ? 'mono-cell' : ''}>
                        {(res.kind === 'OK' || res.kind === 'ENGINEERED_OK') && res.description}
                        {res.kind === 'ENGINEERING_REQUIRED' && (
                          <strong>ENGINEERING REQUIRED — no prescriptive header for this case</strong>
                        )}
                        {res.kind === 'ENGINEERED_EXCEEDED' && (
                          <strong>EXCEEDS PSL — custom PE design required</strong>
                        )}
                        {res.kind === 'NOT_FOUND' && <strong>Combination not in schedule</strong>}
                        {item.note ? (
                          <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>{item.note}</div>
                        ) : null}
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="signature-grid">
          <div className="sig-row">
            <span>Designed by:</span>
            <span className="sig-line" />
            <span>Date:</span>
            <span className="sig-date" />
          </div>
          <div className="sig-row">
            <span>Checked by:</span>
            <span className="sig-line" />
            <span>Date:</span>
            <span className="sig-date" />
          </div>
        </div>
      </article>
    </div>
  );
}
