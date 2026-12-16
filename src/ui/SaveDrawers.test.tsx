// @vitest-environment jsdom
import { IDBFactory } from 'fake-indexeddb';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { engine } from '../app/engine';
import { vault, type SaveDrawer } from '../app/vault';
import { formatDrawerDate, formatDrawerSize, UI_LABELS } from './labels';
import SaveDrawers from './SaveDrawers';

vi.mock('../render/MapView', () => ({
  default: () => <div data-testid="mock-map-view" />,
}));

function drawer(overrides: Partial<SaveDrawer> & { id: number }): SaveDrawer {
  return {
    name: 'Tour 10 — Brumelins',
    type: 'manual',
    turn: 10,
    peopleName: 'Brumelins',
    date: new Date(2026, 11, 16, 14, 30).getTime(),
    format: 2,
    size: 123_456,
    ...overrides,
  };
}

beforeEach(() => {
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = new IDBFactory();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('les formats de la liste des tiroirs', () => {
  it('dit la date et la taille en français, sans dépendre de la machine', () => {
    expect(formatDrawerDate(new Date(2026, 11, 16, 14, 5).getTime())).toBe('16 décembre 2026, 14:05');
    expect(formatDrawerDate(new Date(2026, 0, 3, 9, 0).getTime())).toBe('3 janvier 2026, 09:00');
    expect(formatDrawerSize(512)).toBe('512 o');
    expect(formatDrawerSize(123_456)).toBe('121 Ko');
    expect(formatDrawerSize(5 * 1024 * 1024)).toBe('5.0 Mo');
  });
});

describe('la liste des tiroirs', () => {
  it('montre les tiroirs avec le nom, le tour, la date, la taille et le type', () => {
    const drawers = [
      drawer({ id: 2, name: 'Tour 10 — Brumelins', type: 'manual' }),
      drawer({ id: 1, name: 'Tour 8 — Brumelins', type: 'auto', turn: 8, size: 98_765 }),
    ];
    render(<SaveDrawers drawers={drawers} onLoad={() => {}} onDelete={() => {}} onClose={() => {}} />);

    expect(screen.getByText('Tour 10 — Brumelins')).toBeTruthy();
    expect(screen.getByText('Tour 8 — Brumelins')).toBeTruthy();
    expect(screen.getAllByText(/16 décembre 2026/).length).toBe(2);
    expect(screen.getByText(/Manuelle/)).toBeTruthy();
    expect(screen.getByText(/Automatique/)).toBeTruthy();
    expect(screen.getByText(/121 Ko/)).toBeTruthy();
    expect(screen.getByText(/96 Ko/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: UI_LABELS.drawerLoadButton })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: UI_LABELS.drawerDeleteButton })).toHaveLength(2);

    // The newest comes first.
    const names = screen.getAllByText(/Tour \d+ — Brumelins/).map((node) => node.textContent);
    expect(names).toEqual(['Tour 10 — Brumelins', 'Tour 8 — Brumelins']);
  });

  it('supprimer demande toujours confirmation, et la question nomme le tiroir', () => {
    const onDelete = vi.fn();
    const onLoad = vi.fn();
    const target = drawer({ id: 2, name: 'Ma partie préférée' });
    const confirmSpy = vi.spyOn(window, 'confirm');

    confirmSpy.mockReturnValue(false);
    render(<SaveDrawers drawers={[target]} onLoad={onLoad} onDelete={onDelete} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.drawerDeleteButton }));
    expect(confirmSpy).toHaveBeenCalledWith('Supprimer le tiroir « Ma partie préférée » ?');
    expect(onDelete).not.toHaveBeenCalled();

    confirmSpy.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.drawerDeleteButton }));
    expect(onDelete).toHaveBeenCalledWith(2);
    expect(onLoad).not.toHaveBeenCalled();
  });
});

describe('les tiroirs dans le jeu', () => {
  it('charger un tiroir depuis l’écran d’accueil ouvre la partie', async () => {
    const state = engine.newGame({ seed: 55, mapSize: 'small', opponents: 1 });
    const saved = await vault.saveDrawer(state, { type: 'auto', name: 'Ma partie' });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    render(<App />);

    // The home screen waits for the drawers, then « Charger… » opens the list.
    const openButton = await screen.findByRole('button', { name: UI_LABELS.loadButton });
    await waitFor(() => {
      expect((openButton as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(openButton);

    await waitFor(() => {
      expect(screen.getByText('Ma partie')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.drawerLoadButton }));

    // The game opens on the loaded state: the first unit awaiting orders is the Pionniers.
    await waitFor(() => {
      expect(screen.getByText('Pionniers')).toBeTruthy();
    });
  });

  it('supprimer un tiroir depuis l’écran d’accueil le fait disparaître de la liste', async () => {
    const state = engine.newGame({ seed: 56, mapSize: 'small', opponents: 1 });
    const saved = await vault.saveDrawer(state, { type: 'manual', name: 'À supprimer' });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<App />);

    const openButton = await screen.findByRole('button', { name: UI_LABELS.loadButton });
    await waitFor(() => {
      expect((openButton as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(openButton);
    await waitFor(() => {
      expect(screen.getByText('À supprimer')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: UI_LABELS.drawerDeleteButton }));

    await waitFor(() => {
      expect(screen.queryByText('À supprimer')).toBeNull();
    });
    expect(screen.getByText(UI_LABELS.drawersEmpty)).toBeTruthy();
    expect(confirmSpy).toHaveBeenCalledWith('Supprimer le tiroir « À supprimer » ?');
  });
});
