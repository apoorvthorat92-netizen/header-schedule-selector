import { ArrowRight, Flame, Snowflake } from 'lucide-react';
import {
  EXPOSURE_OPTIONS,
  EXTENDED_SNOW_OPTIONS,
  FLOOR_TRIB_OPTIONS,
  ROOF_SNOW_OPTIONS,
  ROOF_TRIB_OPTIONS,
  WALL_DEAD_PSF,
  WALL_HEIGHT_OPTIONS,
} from '../lib/constants';
import type { ProjectInfo, WindExposure } from '../lib/types';

interface ProjectSetupViewProps {
  project: ProjectInfo;
  reportCount: number;
  onChangeProject: (next: ProjectInfo) => void;
  onContinue: () => void;
}

export function ProjectSetupView({
  project,
  reportCount,
  onChangeProject,
  onContinue,
}: ProjectSetupViewProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue();
  };

  return (
    <form onSubmit={handleSubmit} className="setup-container">
      <section className="panel" aria-labelledby="setup-heading">
        <div className="panel-header">
          <div>
            <h2 id="setup-heading" className="panel-title">
              Step 1 — One-Time Project Setup
            </h2>
            <p className="field-hint">
              Enter these project values once. On the next screen you only enter each header span
              and choose Heated or Unheated roof snow.
            </p>
          </div>
          {reportCount > 0 && (
            <span className="data-version-tag">
              {reportCount} header{reportCount === 1 ? '' : 's'} currently in report
            </span>
          )}
        </div>

        <div className="panel-body setup-body">
          <div className="setup-section">
            <h3 className="setup-section-title">1. Project Number &amp; Name</h3>
            <div className="setup-grid-2">
              <div className="field-group">
                <label htmlFor="setup-proj-num" className="field-label">
                  Project Number
                </label>
                <input
                  id="setup-proj-num"
                  type="text"
                  className="text-input mono"
                  value={project.projectNumber}
                  onChange={(e) =>
                    onChangeProject({ ...project, projectNumber: e.target.value })
                  }
                  placeholder="e.g., 2026-104"
                  autoFocus
                />
              </div>

              <div className="field-group">
                <label htmlFor="setup-proj-name" className="field-label">
                  Project Name
                </label>
                <input
                  id="setup-proj-name"
                  type="text"
                  className="text-input"
                  value={project.name}
                  onChange={(e) => onChangeProject({ ...project, name: e.target.value })}
                  placeholder="e.g., Aspen Ridge Residence"
                />
              </div>

              <div className="field-group">
                <label htmlFor="setup-address" className="field-label">
                  Address <span className="field-hint">(optional)</span>
                </label>
                <input
                  id="setup-address"
                  type="text"
                  className="text-input"
                  value={project.address}
                  onChange={(e) => onChangeProject({ ...project, address: e.target.value })}
                  placeholder="Street, City, CO"
                />
              </div>

              <div className="field-group">
                <label htmlFor="setup-designer" className="field-label">
                  Designer <span className="field-hint">(optional)</span>
                </label>
                <input
                  id="setup-designer"
                  type="text"
                  className="text-input"
                  value={project.designer}
                  onChange={(e) => onChangeProject({ ...project, designer: e.target.value })}
                  placeholder="Name or initials"
                />
              </div>
            </div>
          </div>

          <div className="setup-divider" />

          <div className="setup-section">
            <h3 className="setup-section-title">2. Project Roof Snow Loads</h3>
            <p className="field-hint" style={{ marginBottom: '12px' }}>
              <code>0–70 psf</code> uses exact <code>header_table.csv</code> lookup.{' '}
              <code>80–150 psf</code> uses preliminary <strong>ANSI/AWC NDS-2018 ASD</strong>{' '}
              sizing (<code>HF #2 → 2.0E LVL → 2.0E PSL</code>).
            </p>
            <div className="setup-grid-2">
              <div className="snow-setup-card heated">
                <div className="snow-setup-label">
                  <Flame size={17} />
                  <span>Heated Roof Snow Load (psf)</span>
                </div>
                <select
                  id="setup-heated-snow"
                  className="select-input mono"
                  value={project.heatedSnow}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      heatedSnow: Number.parseInt(e.target.value, 10),
                    })
                  }
                >
                  <optgroup label="0–70 psf (Exact Excel Lookup)">
                    {ROOF_SNOW_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v} psf
                        {v === 10 ? ' (in data; omitted from Excel dropdown)' : ''}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="80–150 psf (Engineered NDS: HF #2 → LVL → PSL)">
                    {EXTENDED_SNOW_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v} psf — Engineered NDS
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="snow-setup-card unheated">
                <div className="snow-setup-label">
                  <Snowflake size={17} />
                  <span>Unheated Roof Snow Load (psf)</span>
                </div>
                <select
                  id="setup-unheated-snow"
                  className="select-input mono"
                  value={project.unheatedSnow}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      unheatedSnow: Number.parseInt(e.target.value, 10),
                    })
                  }
                >
                  <optgroup label="0–70 psf (Exact Excel Lookup)">
                    {ROOF_SNOW_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v} psf
                        {v === 10 ? ' (in data; omitted from Excel dropdown)' : ''}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="80–150 psf (Engineered NDS: HF #2 → LVL → PSL)">
                    {EXTENDED_SNOW_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v} psf — Engineered NDS
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>
          </div>

          <div className="setup-divider" />

          <div className="setup-section">
            <h3 className="setup-section-title">
              3. Table Lookup Defaults <span className="field-hint">(can be overridden per header)</span>
            </h3>
            <div className="setup-grid-2">
              <div className="field-group">
                <label htmlFor="setup-exposure" className="field-label">
                  Wind Exposure
                </label>
                <select
                  id="setup-exposure"
                  className="select-input mono"
                  value={project.defaultExposure}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      defaultExposure: e.target.value as WindExposure,
                    })
                  }
                >
                  {EXPOSURE_OPTIONS.map((exp) => (
                    <option key={exp} value={exp}>
                      Exposure {exp}
                      {exp === 'D' ? ' (PE req’d for king studs)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="setup-wall-height" className="field-label">
                    Ext. Wall Height on Header
                  </label>
                  <span className="field-hint">{WALL_DEAD_PSF} psf dead load</span>
                </div>
                <select
                  id="setup-wall-height"
                  className="select-input mono"
                  value={project.defaultWallHeightFt}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      defaultWallHeightFt: Number.parseInt(e.target.value, 10),
                    })
                  }
                >
                  {WALL_HEIGHT_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v === 0 ? '0 ft (no wall above header)' : `${v} ft (+${v * WALL_DEAD_PSF} plf dead)`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="setup-roof-trib" className="field-label">
                  Roof Tributary (ft)
                </label>
                <select
                  id="setup-roof-trib"
                  className="select-input mono"
                  value={project.defaultRoofTrib}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      defaultRoofTrib: Number.parseInt(e.target.value, 10),
                    })
                  }
                >
                  {ROOF_TRIB_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v} ft
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="setup-floor-trib" className="field-label">
                  Floor Tributary (ft)
                </label>
                <select
                  id="setup-floor-trib"
                  className="select-input mono"
                  value={project.defaultFloorTrib}
                  onChange={(e) =>
                    onChangeProject({
                      ...project,
                      defaultFloorTrib: Number.parseInt(e.target.value, 10),
                    })
                  }
                >
                  {FLOOR_TRIB_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v} ft
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="setup-footer">
            <span className="field-hint">
              Saved automatically in your browser.
            </span>
            <button type="submit" id="btn-continue-sizing" className="btn btn-primary btn-lg">
              Continue to Header Sizing
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </form>
  );
}
