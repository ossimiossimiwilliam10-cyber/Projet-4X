// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { engine } from '../app/engine';
import type { SaveVault } from '../app/vault';
import type { GameState } from '../engine/contract';
import { UI_LABELS } from './labels';

vi.mock('../render/MapView', () => ({
  default: () => <div data-testid="mock-map-view" />,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A vault that always fails to save: like a full disk, or a missing IndexedDB. */
function failingVault(): SaveVault {
  return {
    available: async () => true,
    saveDrawer: async () => ({ ok: false, reason: 'QuotaExceeded' }),
    saveAutoDrawer: async () => ({ ok: false, reason: 'QuotaExceeded' }),
    listDrawers: async () => [],
    loadDrawer: async () => null,
    loadLatestAuto: async () => null,
    deleteDrawer: async () => false,
    migrateLegacySaves: async () => ({ migrated: 0, kept: 0 }),
    requestPersistence: async () => false,
  };
}

function startGame(): void {
  render(<App sessionDeps={{ vault: failingVault() }} />);
  fireEvent.click(screen.getByRole('button', { name: UI_LABELS.startNewGameButton }));
}

describe('les échecs de sauvegarde se voient', () => {
  it('un échec de sauvegarde automatique est écrit dans le fil une seule fois par séance', async () => {
    startGame();

    // Two turns, two automatic saves, both refused: the feed says it once, with what to do.
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await waitFor(() => {
      expect(screen.getByText(UI_LABELS.autoSaveError)).toBeTruthy();
    });
    expect(screen.getByText(UI_LABELS.autoSaveError).textContent).toContain('Exportez la partie');

    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    await waitFor(() => {
      expect(screen.getByText('3')).toBeTruthy();
    });
    expect(screen.getAllByText(UI_LABELS.autoSaveError)).toHaveLength(1);
  });

  it('un échec de sauvegarde manuelle dit que la place manque, avec quoi faire', async () => {
    startGame();

    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.menuButton }));
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.saveButton }));

    await waitFor(() => {
      expect(screen.getByText(/la place manque/)).toBeTruthy();
    });
    expect(screen.getByText(/Supprimez un tiroir ou exportez la partie/)).toBeTruthy();
  });
});

describe('« Continuer » et le repli', () => {
  it('quand la plus récente est illisible, il reprend la précédente et le dit dans le fil', async () => {
    const state = engine.newGame({ seed: 42, mapSize: 'small', opponents: 1 });
    const game = {
      drawer: { id: 2, name: 'Tour 2 — Brumelins', type: 'auto' as const, turn: 2, peopleName: 'Brumelins', date: 1, format: 2, size: 10 },
      result: { ok: true as const, state },
    };
    const vaultWithFallback: SaveVault = {
      ...failingVault(),
      listDrawers: async () => [game.drawer],
      loadLatestAuto: async () => ({ game, skipped: 1 }),
    };

    render(<App sessionDeps={{ vault: vaultWithFallback }} />);
    const continueButton = screen.getByRole('button', { name: UI_LABELS.continueButton });
    await waitFor(() => {
      expect((continueButton as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(continueButton);

    await waitFor(() => {
      expect(screen.getByText(/reprise de la précédente \(1 ignorée\)/)).toBeTruthy();
    });
    expect(screen.getByText('Pionniers')).toBeTruthy();
  });
});

describe('les tiroirs en jeu', () => {
  it('« Sauvegarder » dans le menu ouvre un nouveau tiroir manuel, nommé par le coffre d’après le tour et le peuple', async () => {
    const saved: { types: string[] } = { types: [] };
    const vaultRecording: SaveVault = {
      ...failingVault(),
      saveDrawer: async (_state: GameState, options) => {
        saved.types.push(options.type);
        return {
          ok: true,
          drawer: { id: 1, name: 'Tour 1 — Avéloriens', type: options.type, turn: 1, peopleName: 'Avéloriens', date: 1, format: 2, size: 10 },
        };
      },
    };
    render(<App sessionDeps={{ vault: vaultRecording }} />);
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.startNewGameButton }));
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.menuButton }));
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.saveButton }));

    await waitFor(() => {
      expect(screen.getByText(/Partie sauvegardée dans le tiroir « Tour 1 — Avéloriens »/)).toBeTruthy();
    });
    expect(saved.types).toEqual(['manual']);
  });
});
