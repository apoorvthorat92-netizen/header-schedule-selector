import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  FileDown,
  FolderCog,
  FolderOpen,
  LogOut,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { CalculatorView } from './components/CalculatorView';
import { ExportView } from './components/ExportView';
import { ProjectSetupView } from './components/ProjectSetupView';
import { DEFAULT_INPUT, DESIGN_CRITERIA } from './lib/constants';
import { downloadProjectJson, parseProjectJson } from './lib/projectFiles';
import {
  createId,
  loadProjectState,
  nextSuggestedMark,
  saveProjectState,
} from './lib/storage';
import type { ProjectInfo, ProjectState, ScheduleItem, SnowType } from './lib/types';

type TabKey = 'setup' | 'sizing' | 'export';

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

  const handleUpdateItem = (id: string, entry: Omit<ScheduleItem, 'id'>) => {
    setProjectState((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...entry, id } : item)),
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

  const handleDuplicateToLevel = (id: string, targetLevel: string) => {
    const cleanLevel = targetLevel.trim();
    setProjectState((prev) => {
      const source = prev.items.find((i) => i.id === id);
      if (!source) return prev;
      const duplicate: ScheduleItem = {
        ...source,
        id: createId(),
        level: cleanLevel,
        mark: nextSuggestedMark(prev.items),
      };
      return { ...prev, items: [...prev.items, duplicate] };
    });
  };

  const handleRenameLevel = (fromLevel: string, toLevel: string) => {
    const fromKey = fromLevel.trim().toLowerCase();
    const nextName = toLevel.trim();
    if (!fromKey || !nextName) return;
    setProjectState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        (item.level ?? '').trim().toLowerCase() === fromKey
          ? { ...item, level: nextName }
          : item
      ),
    }));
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

  const suggestedMark = nextSuggestedMark(projectState.items);

  return (
    <div className="app-shell">
      <aside className="app-sidebar no-print" aria-label="Workspace sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M3 10h18M5 10v10M19 10v10M9 10v10M15 10v10M9 14h6" />
            </svg>
          </div>
          <h1 className="sidebar-title">Header Schedule</h1>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <button
            type="button"
            id="tab-setup"
            className={`sidebar-btn ${activeTab === 'setup' ? 'active' : ''}`}
            aria-current={activeTab === 'setup' ? 'page' : undefined}
            onClick={() => setActiveTab('setup')}
          >
            <FolderCog size={17} />
            <span>1. Project Setup</span>
          </button>
          <button
            type="button"
            id="tab-sizing"
            className={`sidebar-btn ${activeTab === 'sizing' ? 'active' : ''}`}
            aria-current={activeTab === 'sizing' ? 'page' : undefined}
            onClick={() => setActiveTab('sizing')}
          >
            <Calculator size={17} />
            <span>2. Header Sizing &amp; Report</span>
            {projectState.items.length > 0 && (
              <span className="sidebar-count">{projectState.items.length}</span>
            )}
          </button>
          <button
            type="button"
            id="tab-export"
            className={`sidebar-btn ${activeTab === 'export' ? 'active' : ''}`}
            aria-current={activeTab === 'export' ? 'page' : undefined}
            onClick={() => setActiveTab('export')}
          >
            <FileDown size={17} />
            <span>Export Preview</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <a
            href="/how-to-use.pdf"
            target="_blank"
            rel="noreferrer"
            id="btn-help-guide"
            className="sidebar-action-btn"
            title="Open the How to Use PDF guide with live example"
          >
            <BookOpen size={16} />
            <span>Help Guide</span>
          </a>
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
            className="sidebar-action-btn"
            onClick={() => jsonInputRef.current?.click()}
            title="Reopen a saved project file"
          >
            <FolderOpen size={16} />
            <span>Open Project</span>
          </button>
          <button
            type="button"
            id="btn-save-json"
            className="sidebar-action-btn"
            onClick={handleSaveJson}
            title="Save project setup and all headers to a project file"
          >
            <Save size={16} />
            <span>Save Project</span>
          </button>
          <a
            href="/logout"
            id="btn-sign-out"
            className="sidebar-action-btn"
            title="Sign out of this workspace"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </a>
        </div>
      </aside>

      <div className="app-workspace">
        <main className="app-main">
          {fileFeedback && (
            <div
              role="status"
              className={`workspace-toast ${fileFeedback.kind === 'ok' ? 'ok' : 'err'}`}
            >
              {fileFeedback.text}
            </div>
          )}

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
              onUpdateItem={handleUpdateItem}
              onDuplicateItem={handleDuplicateItem}
              onDuplicateToLevel={handleDuplicateToLevel}
              onRenameLevel={handleRenameLevel}
              onDeleteItem={handleDeleteItem}
              onClearAll={handleClearAll}
            />
          )}

          {activeTab === 'export' && <ExportView state={projectState} />}
        </main>
      </div>
    </div>
  );
}

export default App;
