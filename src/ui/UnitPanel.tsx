import type { Command, Unit, UnitTypeInfo } from '../engine/contract';
import { getPlayerColors } from '../render/palette';
import {
  formatLegalCommandLabel,
  formatLegalCommandShortcut,
  UI_LABELS,
  UNIT_SYMBOLS,
  UNIT_TYPE_LABELS,
} from './labels';

export interface UnitPanelProps {
  unit: Unit;
  unitInfo: UnitTypeInfo;
  legalCommands: readonly Command[];
  onCommand(command: Command): void;
}

export default function UnitPanel({
  unit,
  unitInfo,
  legalCommands,
  onCommand,
}: UnitPanelProps) {
  const playerColor = getPlayerColors(unit.owner).css;

  return (
    <aside className="unit-panel" aria-label="Unité sélectionnée">
      <div className="unit-panel-header">
        <span
          className="unit-emblem"
          style={{ borderColor: playerColor }}
          aria-hidden="true"
        >
          {UNIT_SYMBOLS[unit.type]}
        </span>
        <div className="unit-meta">
          <h2 className="unit-title">{UNIT_TYPE_LABELS[unit.type]}</h2>
          <div className="unit-moves">
            <span className="unit-moves-label">{UI_LABELS.movementLabel}</span>
            <strong className="unit-moves-value">
              {unit.movesLeft} / {unitInfo.moves}
            </strong>
          </div>
        </div>
      </div>

      {(unit.destination !== null || unit.skipped) && (
        <div className="unit-status-note">
          {unit.destination !== null ? UI_LABELS.multiTurnHeading : UI_LABELS.skippedThisTurn}
        </div>
      )}

      {legalCommands.length > 0 && (
        <div className="unit-orders">
          {legalCommands.map((cmd) => {
            const shortcut = formatLegalCommandShortcut(cmd);
            return (
              <button
                key={cmd.type}
                type="button"
                className={`btn ${cmd.type === 'FoundCity' ? 'btn-primary' : 'btn-secondary'} unit-order-btn`}
                onClick={() => onCommand(cmd)}
              >
                <span>{formatLegalCommandLabel(cmd)}</span>
                {shortcut && <kbd className="key-hint">{shortcut}</kbd>}
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
