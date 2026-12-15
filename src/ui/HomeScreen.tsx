import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { GAME_TITLE } from '../app/meta';
import type { MapSize, NewGameOptions } from '../engine/contract';
import { MAP_SIZE_LABELS, UI_LABELS } from './labels';

export interface HomeScreenProps {
  hasAutoSave: boolean;
  hasManualSave: boolean;
  errorMessage: string | null;
  onStartNewGame(options: NewGameOptions): void;
  onContinue(): void;
  onLoadManual(): void;
  onImportFile(file: File): void;
}

const MAP_SIZES: readonly MapSize[] = ['small', 'standard', 'large'];
const OPPONENT_COUNTS = [1, 2, 3, 4] as const;

function randomSeed(): number {
  return Math.floor(Math.random() * 900_000_000) + 100_000_000;
}

export default function HomeScreen({
  hasAutoSave,
  hasManualSave,
  errorMessage,
  onStartNewGame,
  onContinue,
  onLoadManual,
  onImportFile,
}: HomeScreenProps) {
  const [seedInput, setSeedInput] = useState<string>(() => String(randomSeed()));
  const [mapSize, setMapSize] = useState<MapSize>('standard');
  const [opponents, setOpponents] = useState<number>(3);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleRollSeed = () => {
    setSeedInput(String(randomSeed()));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number.parseInt(seedInput.trim(), 10);
    const seed = Number.isFinite(parsed) ? parsed : randomSeed();
    onStartNewGame({
      seed,
      mapSize,
      opponents,
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    event.target.value = '';
  };

  return (
    <main className="home-shell">
      <div className="home-container">
        <header className="home-header">
          <div className="home-emblem" aria-hidden="true" />
          <h1>{GAME_TITLE}</h1>
          <p className="home-subtitle">{UI_LABELS.subtitle}</p>
        </header>

        {errorMessage && (
          <div className="home-error" role="alert">
            {errorMessage}
          </div>
        )}

        <div className="home-grid">
          <section className="panel-card" aria-labelledby="new-game-heading">
            <h2 id="new-game-heading">{UI_LABELS.newGameSection}</h2>
            <form className="new-game-form" onSubmit={handleSubmit}>
              <div className="field-group">
                <label htmlFor="seed-input">{UI_LABELS.seedLabel}</label>
                <div className="seed-row">
                  <input
                    id="seed-input"
                    type="number"
                    className="text-input"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value)}
                    placeholder="Ex. 48291034"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleRollSeed}
                  >
                    {UI_LABELS.rollSeedButton}
                  </button>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">{UI_LABELS.mapSizeLabel}</span>
                <div className="segmented-group" role="radiogroup" aria-label={UI_LABELS.mapSizeLabel}>
                  {MAP_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={mapSize === size}
                      className={`segment-btn ${mapSize === size ? 'is-active' : ''}`}
                      onClick={() => setMapSize(size)}
                    >
                      {MAP_SIZE_LABELS[size]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">{UI_LABELS.opponentsLabel}</span>
                <div className="segmented-group" role="radiogroup" aria-label={UI_LABELS.opponentsLabel}>
                  {OPPONENT_COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={opponents === count}
                      className={`segment-btn ${opponents === count ? 'is-active' : ''}`}
                      onClick={() => setOpponents(count)}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-large">
                {UI_LABELS.startNewGameButton}
              </button>
            </form>
          </section>

          <section className="panel-card" aria-labelledby="resume-heading">
            <h2 id="resume-heading">{UI_LABELS.savedGamesSection}</h2>
            <div className="resume-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!hasAutoSave}
                onClick={onContinue}
              >
                {UI_LABELS.continueButton}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={!hasManualSave}
                onClick={onLoadManual}
              >
                {UI_LABELS.loadButton}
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
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
