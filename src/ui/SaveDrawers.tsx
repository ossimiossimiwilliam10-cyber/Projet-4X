import type { SaveDrawer as Drawer } from '../app/vault';
import { formatDrawerDate, formatDrawerSize, UI_LABELS } from './labels';

export interface SaveDrawersProps {
  drawers: readonly Drawer[];
  onLoad(id: number): void;
  onDelete(id: number): void;
  onClose(): void;
}

/** The list of drawers: the card of each one, never the game itself. */
export default function SaveDrawers({ drawers, onLoad, onDelete, onClose }: SaveDrawersProps) {
  const handleDelete = (drawer: Drawer) => {
    // Deleting always asks, and the question names the drawer.
    if (window.confirm(`Supprimer le tiroir « ${drawer.name} » ?`)) {
      onDelete(drawer.id);
    }
  };

  return (
    <div className="menu-backdrop" role="dialog" aria-modal="true" aria-label={UI_LABELS.drawersTitle}>
      <div className="menu-card drawer-card">
        <div className="menu-header">
          <h2>{UI_LABELS.drawersTitle}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {UI_LABELS.closeMenuButton}
          </button>
        </div>

        {drawers.length === 0 ? (
          <p className="drawer-empty">{UI_LABELS.drawersEmpty}</p>
        ) : (
          <ul className="drawer-list">
            {drawers.map((drawer) => (
              <li key={drawer.id} className="drawer-row">
                <div className="drawer-info">
                  <span className="drawer-name">{drawer.name}</span>
                  <span className="drawer-meta">
                    Tour {drawer.turn} · {formatDrawerDate(drawer.date)} · {formatDrawerSize(drawer.size)} ·{' '}
                    {drawer.type === 'auto' ? UI_LABELS.drawerTypeAuto : UI_LABELS.drawerTypeManual}
                  </span>
                </div>
                <div className="drawer-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onLoad(drawer.id)}
                  >
                    {UI_LABELS.drawerLoadButton}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDelete(drawer)}
                  >
                    {UI_LABELS.drawerDeleteButton}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
