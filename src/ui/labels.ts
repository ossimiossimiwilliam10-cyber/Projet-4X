import {
  Visibility,
  type Command,
  type GameEvent,
  type GameState,
  type LoadResult,
  type MapSize,
  type RefusalReason,
  type Relief,
  type Terrain,
  type UnitType,
  type Vegetation,
} from '../engine/contract';

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  settlers: 'Pionniers',
  scout: 'Éclaireur',
  militia: 'Milice',
  workers: 'Ouvriers',
};

export const UNIT_SYMBOLS: Record<UnitType, string> = {
  settlers: 'P',
  scout: 'É',
  militia: 'M',
  workers: 'O',
};

export const TERRAIN_LABELS: Record<Terrain, string> = {
  ocean: 'Océan',
  coast: 'Côte',
  grassland: 'Prairie',
  plains: 'Plaine',
  desert: 'Désert',
  tundra: 'Toundra',
  snow: 'Neige',
};

export const RELIEF_LABELS: Record<Relief, string> = {
  flat: 'Plat',
  hills: 'Collines',
  mountains: 'Montagnes',
};

export const VEGETATION_LABELS: Record<Vegetation, string> = {
  none: 'Aucune',
  forest: 'Forêt',
  jungle: 'Jungle',
  marsh: 'Marais',
};

export const MAP_SIZE_LABELS: Record<MapSize, string> = {
  small: 'Petite (60 × 38)',
  standard: 'Normale (84 × 54)',
  large: 'Grande (106 × 66)',
};

export const REFUSAL_MESSAGES: Record<RefusalReason, string> = {
  NotYourTurn: "Ce n'est pas votre tour.",
  UnknownUnit: 'Cette unité est introuvable.',
  NotYourUnit: 'Cette unité ne vous appartient pas.',
  NoMovesLeft: "Cette unité n'a plus de points de mouvement ce tour-ci.",
  InvalidTile: 'Cette case est hors de la carte.',
  Unreachable: 'Aucun chemin connu ne mène à cette case.',
  TileOccupied: 'Une unité étrangère occupe déjà cette case.',
  CannotFoundCity: 'Cette unité ne peut pas fonder de ville.',
  BadCitySite: 'Impossible de fonder une ville sur ce terrain.',
  TooCloseToCity: 'Une autre ville est trop proche (3 cases ou moins).',
  UnknownCity: 'Cette ville est introuvable.',
  NotYourCity: 'Cette ville ne vous appartient pas.',
  CannotProduce: 'Cette ville ne peut pas produire cela.',
  CannotWork: 'Cette unité ne sait pas aménager le terrain.',
  BadWorkSite: 'Ce travail est impossible sur cette case.',
  NotYourTerritory: 'Les ouvriers ne travaillent que sur votre territoire.',
};

export const DEFAULT_REFUSAL_MESSAGE = 'Ordre refusé.';

export function formatRefusalReason(reason: string): string {
  if (Object.prototype.hasOwnProperty.call(REFUSAL_MESSAGES, reason)) {
    return REFUSAL_MESSAGES[reason as RefusalReason];
  }
  return DEFAULT_REFUSAL_MESSAGE;
}

export const DEFAULT_LOAD_ERROR_MESSAGE = 'Impossible de charger cette sauvegarde.';

export function formatLoadError(result: Exclude<LoadResult, { ok: true }>): string {
  if (result.reason === 'Unreadable') {
    return 'Sauvegarde illisible ou endommagée.';
  }
  if (result.reason === 'WrongVersion') {
    return `Version de sauvegarde incompatible (trouvée : v${result.found}, attendue : v${result.expected}).`;
  }
  return DEFAULT_LOAD_ERROR_MESSAGE;
}

export function formatLegalCommandLabel(command: Command): string {
  switch (command.type) {
    case 'FoundCity':
      return 'Fonder une ville';
    case 'SkipUnit':
      return 'Passer';
    case 'EndTurn':
      return 'Fin du tour';
    case 'MoveUnit':
      return 'Déplacer';
    case 'StartWork':
      return command.work === 'farm' ? 'Bâtir une ferme' : command.work === 'mine' ? 'Creuser une mine' : 'Défricher';
    case 'SetProduction':
      return 'Choisir la production';
    case 'SetCityFocus':
      return "Changer l'orientation";
  }
}

export function formatLegalCommandShortcut(command: Command): string | null {
  switch (command.type) {
    case 'FoundCity':
      return 'F';
    case 'SkipUnit':
      return 'Espace';
    case 'EndTurn':
      return 'Entrée';
    case 'MoveUnit':
    case 'StartWork':
    case 'SetProduction':
    case 'SetCityFocus':
      return null;
  }
}

export type MessageTone = 'info' | 'success' | 'warning';

export interface FeedDraft {
  tone: MessageTone;
  text: string;
}

/**
 * Turns engine events into brief French messages for the human player (player 0),
 * hiding any AI action that takes place outside player 0's current visibility.
 */
export function formatGameEvents(
  state: GameState,
  events: readonly GameEvent[],
): FeedDraft[] {
  const humanVis = state.players[0]?.visibility ?? [];
  const drafts: FeedDraft[] = [];
  const reportedAiMoves = new Set<string>();

  for (const event of events) {
    switch (event.type) {
      case 'TurnStarted': {
        drafts.push({
          tone: 'info',
          text: `Tour ${event.turn}`,
        });
        break;
      }

      case 'CityFounded': {
        const city = state.cities.find((c) => c.id === event.cityId);
        if (!city) break;
        if (event.player === 0) {
          drafts.push({
            tone: 'success',
            text: `Ville fondée : ${city.name}.`,
          });
        } else if (humanVis[city.tile] === Visibility.Visible) {
          const owner = state.players[event.player];
          const ownerName = owner?.peopleName ?? 'Un peuple étranger';
          drafts.push({
            tone: 'info',
            text: `${ownerName} a fondé ${city.name}.`,
          });
        }
        break;
      }

      case 'MoveInterrupted': {
        if (event.player === 0) {
          const unit = state.units.find((u) => u.id === event.unitId);
          const unitName = unit ? UNIT_TYPE_LABELS[unit.type] : 'Unité';
          drafts.push({
            tone: 'warning',
            text: `Trajet interrompu : ${unitName} attend vos ordres.`,
          });
        }
        break;
      }

      case 'UnitMoved': {
        if (event.player !== 0) {
          const seen = event.path.some((tileIdx) => humanVis[tileIdx] === Visibility.Visible);
          const key = `${event.player}:${event.unitId}`;
          if (seen && !reportedAiMoves.has(key)) {
            reportedAiMoves.add(key);
            const unit = state.units.find((u) => u.id === event.unitId);
            const unitName = unit ? UNIT_TYPE_LABELS[unit.type] : 'Unité';
            const ownerName = state.players[event.player]?.peopleName ?? 'Peuple étranger';
            drafts.push({
              tone: 'info',
              text: `Mouvement repéré : ${unitName} (${ownerName}).`,
            });
          }
        }
        break;
      }

      case 'UnitSkipped':
        break;
    }
  }

  return drafts;
}

export const UI_LABELS = {
  subtitle: 'De la première cité au gouvernement moderne',
  newGameSection: 'Nouvelle partie',
  savedGamesSection: 'Reprendre une partie',
  seedLabel: 'Graine du monde',
  rollSeedButton: 'Tirer une graine',
  mapSizeLabel: 'Taille de la carte',
  opponentsLabel: 'Adversaires',
  startNewGameButton: 'Nouvelle partie',
  continueButton: 'Continuer',
  loadButton: 'Charger',
  importButton: 'Importer un fichier',
  saveButton: 'Sauvegarder',
  exportButton: 'Exporter dans un fichier',
  returnHomeButton: "Retour à l'accueil",
  endTurnButton: 'Fin du tour',
  menuButton: 'Menu',
  closeMenuButton: 'Fermer',
  turnPrefix: 'Tour',
  movementLabel: 'Mouvement',
  awaitingOrdersSingular: '1 unité attend un ordre',
  awaitingOrdersPlural: (count: number) => `${count} unités attendent un ordre`,
  allOrdersGiven: 'Toutes les unités ont reçu un ordre',
  multiTurnHeading: 'Trajet programmé',
  skippedThisTurn: 'En attente ce tour',
  unknownTile: 'Terre inconnue',
  saveSuccess: 'Partie sauvegardée.',
  saveError: 'Échec de la sauvegarde locale.',
  loadSuccess: 'Sauvegarde chargée.',
  exportSuccess: 'Sauvegarde exportée en JSON.',
  importSuccess: 'Fichier de sauvegarde importé.',
} as const;
