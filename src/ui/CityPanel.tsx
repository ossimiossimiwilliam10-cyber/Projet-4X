import type {
  City,
  CityFocus,
  CityReport,
  Command,
  ProductionItem,
  ProductionOption,
} from '../engine/contract';
import { getPlayerColors } from '../render/palette';
import {
  BUILDING_LABELS,
  CITY_BLOCKED_POPULATION_LABEL,
  CITY_FOCUS_LABELS,
  formatCityGrowthStatus,
  formatProductionItemLabel,
  YIELD_LABELS,
} from './labels';

export interface CityPanelProps {
  city: City;
  report: CityReport;
  productionOptions: readonly ProductionOption[];
  onCommand(command: Command): void;
  onClose(): void;
}

const FOCUS_ORDER: readonly CityFocus[] = ['balanced', 'food', 'production'];

function isSameProductionItem(a: ProductionItem | null, b: ProductionItem): boolean {
  if (a === null) return false;
  if (a.kind === 'unit' && b.kind === 'unit') return a.unitType === b.unitType;
  if (a.kind === 'building' && b.kind === 'building') return a.building === b.building;
  return false;
}

function clampPercent(value: number, total: number | null): number {
  if (total === null || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

export default function CityPanel({
  city,
  report,
  productionOptions,
  onCommand,
  onClose,
}: CityPanelProps) {
  const playerColor = getPlayerColors(city.owner).css;
  const growthText = formatCityGrowthStatus(report);
  const foodPct = clampPercent(city.foodStored, report.foodToGrow);
  const prodPct = clampPercent(city.productionStored, report.productionCost);
  const foodSurplusLabel =
    report.foodSurplus > 0 ? `+${report.foodSurplus}` : String(report.foodSurplus);
  const popNoun = city.population > 1 ? 'habitants' : 'habitant';

  const growthToneClass =
    report.turnsToStarve !== null
      ? 'is-starving'
      : report.turnsToGrow !== null
        ? 'is-growing'
        : 'is-stagnant';

  return (
    <aside className="city-panel" aria-label={`Ville : ${city.name}`}>
      <header className="city-panel-header">
        <div className="city-title-group">
          <span
            className="city-swatch"
            style={{ backgroundColor: playerColor }}
            aria-hidden="true"
          />
          <div>
            <h2 className="city-name">{city.name}</h2>
            <span className="city-population">
              {city.population} {popNoun}
            </span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost city-close-btn"
          onClick={onClose}
          aria-label="Fermer le panneau de ville"
        >
          Fermer
        </button>
      </header>

      <section className="city-section" aria-label={YIELD_LABELS.food}>
        <div className="city-stat-header">
          <span className="city-stat-title">
            <span className="yield-dot yield-dot-food" aria-hidden="true" />
            {YIELD_LABELS.food}
          </span>
          <strong className="city-stat-rate">{foodSurplusLabel} / tour</strong>
        </div>
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill progress-fill-food" style={{ width: `${foodPct}%` }} />
        </div>
        <div className="city-stat-sub">
          <span>
            Stock : {city.foodStored} / {report.foodToGrow}
          </span>
          <span className={`city-growth-note ${growthToneClass}`}>{growthText}</span>
        </div>
      </section>

      <section className="city-section" aria-label={YIELD_LABELS.production}>
        <div className="city-stat-header">
          <span className="city-stat-title">
            <span className="yield-dot yield-dot-prod" aria-hidden="true" />
            {YIELD_LABELS.production}
          </span>
          <strong className="city-stat-rate">+{report.yield.production} / tour</strong>
        </div>

        {city.producing !== null ? (
          <>
            <div className="city-producing-row">
              <strong className="city-producing-name">
                {formatProductionItemLabel(city.producing)}
              </strong>
              <span className="city-producing-turns">
                {report.blocked === 'NeedsPopulation'
                  ? CITY_BLOCKED_POPULATION_LABEL
                  : report.turnsToComplete !== null
                    ? `${report.turnsToComplete} ${report.turnsToComplete > 1 ? 'tours' : 'tour'}`
                    : '—'}
              </span>
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className="progress-fill progress-fill-prod"
                style={{ width: `${prodPct}%` }}
              />
            </div>
            <div className="city-stat-sub">
              <span>
                Avancement : {city.productionStored} / {report.productionCost ?? 0}
              </span>
            </div>
          </>
        ) : (
          <div className="city-idle-note">
            Choisissez une fabrication ci-dessous
            {city.productionStored > 0 ? ` (réserve : ${city.productionStored})` : ''}.
          </div>
        )}
      </section>

      <section className="city-section" aria-label="Orientation">
        <span className="city-sub-heading">Orientation</span>
        <div className="city-focus-row" role="group" aria-label="Orientation de la ville">
          {FOCUS_ORDER.map((focus) => {
            const active = city.focus === focus;
            return (
              <button
                key={focus}
                type="button"
                aria-pressed={active}
                className={`segment-btn ${active ? 'is-active' : ''}`}
                onClick={() => onCommand({ type: 'SetCityFocus', cityId: city.id, focus })}
              >
                {CITY_FOCUS_LABELS[focus]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="city-section" aria-label="Liste de production">
        <span className="city-sub-heading">Fabrication</span>
        <div className="city-prod-list">
          {productionOptions.map((opt) => {
            const key =
              opt.item.kind === 'unit'
                ? `unit:${opt.item.unitType}`
                : `building:${opt.item.building}`;
            const active = isSameProductionItem(city.producing, opt.item);
            const turnsLabel =
              opt.turns !== null
                ? `${opt.turns} ${opt.turns > 1 ? 'tours' : 'tour'}`
                : '—';
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                className={`city-prod-item ${active ? 'is-active' : ''}`}
                onClick={() =>
                  onCommand({ type: 'SetProduction', cityId: city.id, item: opt.item })
                }
              >
                <span className="city-prod-name">{formatProductionItemLabel(opt.item)}</span>
                <span className="city-prod-meta">
                  {opt.cost} · {turnsLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="city-section" aria-label="Bâtiments">
        <span className="city-sub-heading">Bâtiments</span>
        {city.buildings.length > 0 ? (
          <div className="city-buildings-list">
            {city.buildings.map((b) => (
              <span key={b} className="building-chip">
                {BUILDING_LABELS[b]}
              </span>
            ))}
          </div>
        ) : (
          <span className="city-empty-buildings">Aucun bâtiment</span>
        )}
      </section>
    </aside>
  );
}
