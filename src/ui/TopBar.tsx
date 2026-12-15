import { getPlayerColors } from '../render/palette';
import { UI_LABELS } from './labels';

export interface TopBarProps {
  turn: number;
  peopleName: string;
  awaitingOrdersCount: number;
  onSelectNextAwaiting(): void;
  onEndTurn(): void;
  onToggleMenu(): void;
}

export default function TopBar({
  turn,
  peopleName,
  awaitingOrdersCount,
  onSelectNextAwaiting,
  onEndTurn,
  onToggleMenu,
}: TopBarProps) {
  const playerColor = getPlayerColors(0).css;
  const awaitingText =
    awaitingOrdersCount === 0
      ? UI_LABELS.allOrdersGiven
      : awaitingOrdersCount === 1
        ? UI_LABELS.awaitingOrdersSingular
        : UI_LABELS.awaitingOrdersPlural(awaitingOrdersCount);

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
        {awaitingOrdersCount > 0 ? (
          <button
            type="button"
            className="awaiting-pill awaiting-pill-btn"
            onClick={onSelectNextAwaiting}
            title="Unité suivante (Tab)"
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
