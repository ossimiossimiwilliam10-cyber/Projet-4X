import { getPlayerColors } from '../render/palette';
import { formatAwaitingSummary, UI_LABELS } from './labels';

export interface TopBarProps {
  turn: number;
  peopleName: string;
  awaitingUnitsCount: number;
  awaitingCitiesCount: number;
  onSelectNextAwaiting(): void;
  onEndTurn(): void;
  onToggleMenu(): void;
}

export default function TopBar({
  turn,
  peopleName,
  awaitingUnitsCount,
  awaitingCitiesCount,
  onSelectNextAwaiting,
  onEndTurn,
  onToggleMenu,
}: TopBarProps) {
  const playerColor = getPlayerColors(0).css;
  const totalAwaiting = awaitingUnitsCount + awaitingCitiesCount;
  const awaitingText = formatAwaitingSummary(awaitingUnitsCount, awaitingCitiesCount);

  return (
    <header className="top-bar" aria-label="État de la partie">
      <div className="top-bar-left">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onToggleMenu}
          aria-label={UI_LABELS.menuButton}
        >
          {UI_LABELS.menuButton}
        </button>

        <div className="people-badge">
          <span
            className="people-swatch"
            style={{ backgroundColor: playerColor }}
            aria-hidden="true"
          />
          <span className="people-name">{peopleName}</span>
        </div>

        <div className="turn-indicator">
          <span className="turn-label">{UI_LABELS.turnPrefix}</span>
          <strong className="turn-number">{turn}</strong>
        </div>
      </div>

      <div className="top-bar-right">
        {totalAwaiting > 0 ? (
          <button
            type="button"
            className="awaiting-pill awaiting-pill-btn"
            onClick={onSelectNextAwaiting}
            title="Ordre suivant (Tab)"
          >
            {awaitingText}
          </button>
        ) : (
          <span className="awaiting-pill is-clear">{awaitingText}</span>
        )}

        <button type="button" className="btn btn-primary end-turn-btn" onClick={onEndTurn}>
          {UI_LABELS.endTurnButton}
        </button>
      </div>
    </header>
  );
}
