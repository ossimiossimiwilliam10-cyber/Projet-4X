import { useRef, type ChangeEvent } from 'react';
import { GAME_TITLE } from '../app/meta';
import { UI_LABELS } from './labels';

export interface GameMenuProps {
  hasManualSave: boolean;
  onSave(): void;
  onLoad(): void;
  onExport(): void;
  onImport(file: File): void;
  onReturnHome(): void;
  onClose(): void;
}

export default function GameMenu({
  hasManualSave,
  onSave,
  onLoad,
  onExport,
  onImport,
  onReturnHome,
  onClose,
}: GameMenuProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImport(file);
    }
    event.target.value = '';
  };

  return (
    <div className="menu-backdrop" role="dialog" aria-modal="true" aria-label="Menu de la partie">
      <div className="menu-card">
        <div className="menu-header">
          <h2>{GAME_TITLE}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {UI_LABELS.closeMenuButton}
          </button>
        </div>

        <div className="menu-actions">
          <button type="button" className="btn btn-primary" onClick={onSave}>
            {UI_LABELS.saveButton}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={!hasManualSave}
            onClick={onLoad}
          >
            {UI_LABELS.loadButton}
          </button>

          <button type="button" className="btn btn-secondary" onClick={onExport}>
            {UI_LABELS.exportButton}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            {UI_LABELS.importButton}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label={UI_LABELS.importButton}
            onChange={handleFileChange}
          />

          <hr className="menu-divider" />

          <button type="button" className="btn btn-danger" onClick={onReturnHome}>
            {UI_LABELS.returnHomeButton}
          </button>
        </div>
      </div>
    </div>
  );
}
