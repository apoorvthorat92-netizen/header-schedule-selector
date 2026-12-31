import { useEffect, useRef, useState } from 'react';
import { Calculator, FileDown, FolderCog, FolderOpen, Save, ShieldCheck, Table2 } from 'lucide-react';
import { CalculatorView } from './components/CalculatorView';
import { ExportView } from './components/ExportView';
import { ProjectSetupView } from './components/ProjectSetupView';
import { TableBrowserView } from './components/TableBrowserView';
import { DEFAULT_INPUT, DESIGN_CRITERIA } from './lib/constants';
import { HEADER_DATASET } from './lib/lookup';
import { downloadProjectJson, parseProjectJson } from './lib/projectFiles';
import {
  createId,
  loadProjectState,
  nextSuggestedMark,
  saveProjectState,
} from './lib/storage';
import type { LookupInput, ProjectInfo, ProjectState, ScheduleItem, SnowType } from './lib/types';

type TabKey = 'setup' | 'sizing' | 'export' | 'browser';

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('setup');
  const [spanFt, setSpanFt] = useState<number>(DEFAULT_INPUT.span_ft);
  const [snowType, setSnowType] = useState<SnowType>('heated');
  const [projectState, setProjectState] = useState<ProjectState>(() => loadProjectState());
  const [fileFeedback, setFileFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveProjectState(projectState);
  }, [projectState]);

  useEffect(() => {
    if (!fileFeedback) return;
    const t = window.setTimeout(() => setFileFeedback(null), 3500);
    return () => window.clearTimeout(t);
  }, [fileFeedback]);

  const handleChangeProject = (project: ProjectInfo) => {
    setProjectState((prev) => ({ ...prev, project }));
  };

  const handleAddToReport = (entry: Omit<ScheduleItem, 'id'>) => {
    setProjectState((prev) => ({
      ...prev,
      items: [...prev.items, { ...entry, id: createId() }],
    }));
  };

  const handleBatchAdd = (entries: ScheduleItem[]) => {
    if (entries.length === 0) return;
    setProjectState((prev) => ({
      ...prev,
      items: [...prev.items, ...entries],
    }));
  };

  const handleDuplicateItem = (id: string) => {
    setProjectState((prev) => {
      const idx = prev.items.findIndex((i) => i.id === id);
      if (idx === -1) return prev;
      const source = prev.items[idx];
      const duplicate: ScheduleItem = {
        ...source,
        id: createId(),
        mark: nextSuggestedMark(prev.items),
      };
      const nextItems = [...prev.items];
      nextItems.splice(idx + 1, 0, duplicate);
      return { ...prev, items: nextItems };
    });
  };

  const handleDeleteItem = (id: string) => {
    setProjectState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const handleClearAll = () => {
    setProjectState((prev) => ({ ...prev, items: [] }));
  };

  const handleSaveJson = () => {
    downloadProjectJson(projectState);
    setFileFeedback({ kind: 'ok', text: 'Saved project .json file' });
  };

  const handleOpenJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = parseProjectJson(text);
      setProjectState(loaded);
      setFileFeedback({
        kind: 'ok',
        text: `Opened "${file.name}" (${loaded.items.length} header${loaded.items.length === 1 ? '' : 's'})`,
      });
      if (loaded.items.length > 0) setActiveTab('sizing');
    } catch (err) {
      setFileFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not open project file.',
      });
    }
  };

  const handleUseRow = (partial: Partial<LookupInput>) => {
    if (typeof partial.span_ft === 'number') setSpanFt(partial.span_ft);
    if (typeof partial.roof_snow === 'number') {
      if (partial.roof_snow === projectState.project.heatedSnow) {
        setSnowType('heated');
      } else if (partial.roof_snow === projectState.project.unheatedSnow) {
        setSnowType('unheated');
      }
    }
    setActiveTab('sizing');
  };

  const suggestedMark = nextSuggestedMark(projectState.items);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-row">
            <div className="brand-title-group">
              <h1 className="app-title">Header Schedule Selector</h1>
              <span className="app-subtitle">
                Desktop workflow · US single-family, timber framed (Colorado)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleOpenJsonFile}
              />
              <button
                type="button"
                id="btn-open-json"
                className="btn btn-secondary btn-sm"
                onClick={() => jsonInputRef.current?.click()}
                title="Reopen a saved .json project file"
              >
                <FolderOpen size={14} />
                Open .json
              </button>
              <button
                type="button"
                id="btn-save-json"
                className="btn btn-secondary btn-sm"
                onClick={handleSaveJson}
                title="Save project setup and all headers to a .json file"
              >
                <Save size={14} />
                Save .json
              </button>
              <span className="data-version-tag" title="Validated CSV dataset hash and row count">
                {HEADER_DATASET.meta.version} · {HEADER_DATASET.meta.rowCount.toLocaleString()} rows
              </span>
            </div>
          </div>

          {fileFeedback && (
            <div
              role="status"
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                padding: '6px 10px',
                borderRadius: 'var(--radius-sm)',
                background: fileFeedback.kind === 'ok' ? 'var(--ok-bg)' : 'var(--danger-bg)',
                color: fileFeedback.kind === 'ok' ? 'var(--ok)' : 'var(--danger)',
                border: `1px solid ${fileFeedback.kind === 'ok' ? 'var(--ok-border)' : 'var(--danger-border)'}`,
              }}
            >
              {fileFeedback.text}
            </div>
          )}

          <nav className="tab-nav" aria-label="Primary navigation">
            <button
              type="button"
              id="tab-setup"
              className={`tab-btn ${activeTab === 'setup' ? 'active' : ''}`}
              aria-current={activeTab === 'setup' ? 'page' : undefined}
              onClick={() => setActiveTab('setup')}
            >
              <FolderCog size={16} />
              1. Project Setup
            </button>
            <button
              type="button"
              id="tab-sizing"
              className={`tab-btn ${activeTab === 'sizing' ? 'active' : ''}`}
              aria-current={activeTab === 'sizing' ? 'page' : undefined}
              onClick={() => setActiveTab('sizing')}
            >
              <Calculator size={16} />
              2. Header Sizing &amp; Report
              {projectState.items.length > 0 && (
                <span className="tab-count">{projectState.items.length}</span>
              )}
            </button>
            <button
              type="button"
              id="tab-export"
              className={`tab-btn ${activeTab === 'export' ? 'active' : ''}`}
              aria-current={activeTab === 'export' ? 'page' : undefined}
              onClick={() => setActiveTab('export')}
            >
              <FileDown size={16} />
              Export Preview
            </button>
            <button
              type="button"
              id="tab-browser"
              className={`tab-btn ${activeTab === 'browser' ? 'active' : ''}`}
              aria-current={activeTab === 'browser' ? 'page' : undefined}
              onClick={() => setActiveTab('browser')}
            >
              <Table2 size={16} />
              Table Browser
            </button>
          </nav>
        </div>
      </header>

      <main className="app-main">
        <aside className="criteria-card" aria-label="Design criteria">
          <div className="criteria-header">
            <ShieldCheck size={14} />
            Design Criteria
          </div>
          <ul className="criteria-list">
            {DESIGN_CRITERIA.map((criterion) => (
              <li key={criterion}>
                <span className="criteria-dot" aria-hidden="true" />
                {criterion}
              </li>
            ))}
          </ul>
        </aside>

        {activeTab === 'setup' && (
          <ProjectSetupView
            project={projectState.project}
            reportCount={projectState.items.length}
            onChangeProject={handleChangeProject}
            onContinue={() => setActiveTab('sizing')}
          />
        )}

        {activeTab === 'sizing' && (
          <CalculatorView
            project={projectState.project}
            items={projectState.items}
            spanFt={spanFt}
            snowType={snowType}
            suggestedMark={suggestedMark}
            onChangeSpan={setSpanFt}
            onChangeSnowType={setSnowType}
            onEditSetup={() => setActiveTab('setup')}
            onAddToReport={handleAddToReport}
            onBatchAdd={handleBatchAdd}
            onDuplicateItem={handleDuplicateItem}
            onDeleteItem={handleDeleteItem}
            onClearAll={handleClearAll}
          />
        )}

        {activeTab === 'export' && <ExportView state={projectState} />}

        {activeTab === 'browser' && <TableBrowserView onUseRow={handleUseRow} />}
      </main>

      <footer className="app-footer">
        <span>
          Source: <code>{HEADER_DATASET.meta.sourceFile}</code> (
          {HEADER_DATASET.meta.okCount.toLocaleString()} OK,{' '}
          {HEADER_DATASET.meta.engineeringRequiredCount} Engineering Required). 80–150 psf via
          NDS-2018 ASD.
        </span>
        <span>Works offline · Save/reopen .json anytime</span>
      </footer>
    </div>
  );
}

export default App;
