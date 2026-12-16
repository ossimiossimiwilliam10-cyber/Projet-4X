import {
  Visibility,
  type Building,
  type CityFocus,
  type CityReport,
  type Command,
  type GameEvent,
  type GameState,
  type Improvement,
  type LoadResult,
  type MapSize,
  type ProductionItem,
  type RefusalReason,
  type Relief,
  type Terrain,
  type UnitType,
  type Vegetation,
  type Work,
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

export const BUILDING_LABELS: Record<Building, string> = {
  granary: 'Grenier',
  workshop: 'Atelier',
};

export const IMPROVEMENT_LABELS: Record<Improvement, string> = {
  farm: 'Ferme',
  mine: 'Mine',
};

export const WORK_LABELS: Record<Work, string> = {
  farm: 'Ferme',
  mine: 'Mine',
  clear: 'Défrichage',
};

export const CITY_FOCUS_LABELS: Record<CityFocus, string> = {
  balanced: 'Équilibre',
  food: 'Nourriture',
  production: 'Production',
};

export const YIELD_LABELS = {
  food: 'Nourriture',
  production: 'Production',
} as const;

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

/** What a failed save looks like, depending on the vault's reason. */
export type SaveFailureReason = 'Unavailable' | 'QuotaExceeded';

export function formatSaveFailure(reason: SaveFailureReason): string {
  if (reason === 'QuotaExceeded') {
    return 'Impossible de sauvegarder : la place manque. Supprimez un tiroir ou exportez la partie dans un fichier.';
  }
  return 'Impossible de sauvegarder : le stockage du navigateur est indisponible. Exportez la partie dans un fichier pour la garder.';
}

export function formatSaveSuccess(drawerName: string): string {
  return `Partie sauvegardée dans le tiroir « ${drawerName} ».`;
}

const FRENCH_MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
] as const;

/** « 16 décembre 2026, 14:30 » — in French, without depending on the locale of the machine. */
export function formatDrawerDate(milliseconds: number): string {
  const date = new Date(milliseconds);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${FRENCH_MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function formatDrawerSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function formatLoadError(result: Exclude<LoadResult, { ok: true }>): string {
  if (result.reason === 'Unreadable') {
    return 'Sauvegarde illisible ou endommagée.';
  }
  if (result.reason === 'WrongVersion') {
    if (result.found > result.expected) {
      return `Cette sauvegarde vient d'une version plus récente du jeu (v${result.found} ; le jeu connaît v${result.expected}). Mettez le jeu à jour pour la charger.`;
    }
    return `Version de sauvegarde incompatible (trouvée : v${result.found}, attendue : v${result.expected}).`;
  }
  return DEFAULT_LOAD_ERROR_MESSAGE;
}

export function formatProductionItemLabel(item: ProductionItem): string {
  return item.kind === 'unit'
    ? UNIT_TYPE_LABELS[item.unitType]
    : BUILDING_LABELS[item.building];
}

export function formatWorkActionLabel(work: Work, turns?: number): string {
  const base =
    work === 'farm'
      ? 'Bâtir une ferme'
      : work === 'mine'
        ? 'Creuser une mine'
        : 'Défricher';
  if (turns === undefined) return base;
  return `${base} (${turns} ${turns > 1 ? 'tours' : 'tour'})`;
}

export function formatWorkInProgress(work: Work, turnsLeft: number): string {
  const rest = turnsLeft > 1 ? `${turnsLeft} tours restants` : `${turnsLeft} tour restant`;
  return `${WORK_LABELS[work]} en cours — ${rest}`;
}

export function formatLegalCommandLabel(command: Command, workTurns?: number): string {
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
      return formatWorkActionLabel(command.work, workTurns);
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

/**
 * Formats arrival time from the contract's 1-based turn index (1 = this turn, 2 = next turn…).
 */
export function formatPathArrival(contractTurns: number): string {
  if (contractTurns <= 1) return 'arrivée ce tour-ci';
  if (contractTurns === 2) return 'arrivée au prochain tour';
  return `arrivée dans ${contractTurns - 1} tours`;
}

/**
 * Compact badge text drawn on end-of-turn markers along a planned path, matching `formatPathArrival`.
 */
export function formatPathTurnMarker(contractTurn: number): string {
  if (contractTurn <= 1) return 'ce tour';
  if (contractTurn === 2) return 'prochain';
  return `dans ${contractTurn - 1} t.`;
}

export function formatAwaitingSummary(unitCount: number, cityCount: number): string {
  if (unitCount <= 0 && cityCount <= 0) {
    return 'Aucun ordre en attente';
  }
  if (unitCount > 0 && cityCount <= 0) {
    return unitCount === 1
      ? '1 unité attend un ordre'
      : `${unitCount} unités attendent un ordre`;
  }
  if (unitCount <= 0 && cityCount > 0) {
    return cityCount === 1
      ? '1 ville attend un ordre'
      : `${cityCount} villes attendent un ordre`;
  }
  const unitsPart = unitCount === 1 ? '1 unité' : `${unitCount} unités`;
  const citiesPart = cityCount === 1 ? '1 ville' : `${cityCount} villes`;
  return `${unitsPart} et ${citiesPart} attendent un ordre`;
}

export function formatCityGrowthStatus(
  report: Pick<CityReport, 'turnsToGrow' | 'turnsToStarve'>,
): string {
  if (report.turnsToGrow !== null) {
    return report.turnsToGrow === 1
      ? 'grandit dans 1 tour'
      : `grandit dans ${report.turnsToGrow} tours`;
  }
  if (report.turnsToStarve !== null) {
    return report.turnsToStarve === 1
      ? 'famine dans 1 tour'
      : `famine dans ${report.turnsToStarve} tours`;
  }
  return 'stagne';
}

export const CITY_BLOCKED_POPULATION_LABEL = 'en attente : il faut un habitant de plus';

function formatWorkCompletedSentence(work: Work): string {
  if (work === 'farm') return 'Ferme terminée.';
  if (work === 'mine') return 'Mine terminée.';
  return 'Défrichage terminé.';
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
  const humanExpansions: number[] = [];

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

      case 'CityGrew': {
        const city = state.cities.find((c) => c.id === event.cityId);
        if (!city) break;
        const noun = event.population > 1 ? 'habitants' : 'habitant';
        if (event.player === 0) {
          drafts.push({
            tone: 'success',
            text: `${city.name} compte maintenant ${event.population} ${noun}.`,
          });
        } else if (humanVis[city.tile] === Visibility.Visible) {
          drafts.push({
            tone: 'info',
            text: `${city.name} compte maintenant ${event.population} ${noun}.`,
          });
        }
        break;
      }

      case 'CityStarved': {
        const city = state.cities.find((c) => c.id === event.cityId);
        if (!city) break;
        const noun = event.population > 1 ? 'habitants' : 'habitant';
        if (event.player === 0) {
          drafts.push({
            tone: 'warning',
            text: `Famine à ${city.name} : il reste ${event.population} ${noun}.`,
          });
        } else if (humanVis[city.tile] === Visibility.Visible) {
          drafts.push({
            tone: 'info',
            text: `Famine à ${city.name}.`,
          });
        }
        break;
      }

      case 'ProductionCompleted': {
        const city = state.cities.find((c) => c.id === event.cityId);
        if (!city) break;
        const itemLabel = formatProductionItemLabel(event.item);
        if (event.player === 0) {
          drafts.push({
            tone: 'success',
            text: `${city.name} a terminé : ${itemLabel}.`,
          });
        } else if (humanVis[city.tile] === Visibility.Visible && event.item.kind === 'unit') {
          drafts.push({
            tone: 'info',
            text: `${city.name} a terminé : ${itemLabel}.`,
          });
        }
        break;
      }

      case 'TerritoryExpanded': {
        if (event.player === 0) {
          humanExpansions.push(event.cityId);
        }
        break;
      }

      case 'WorkCompleted': {
        const sentence = formatWorkCompletedSentence(event.work);
        if (event.player === 0) {
          drafts.push({
            tone: 'success',
            text: sentence,
          });
        } else if (humanVis[event.tile] === Visibility.Visible) {
          const ownerName = state.players[event.player]?.peopleName ?? 'Peuple étranger';
          drafts.push({
            tone: 'info',
            text: `${ownerName} : ${sentence}`,
          });
        }
        break;
      }

      case 'UnitSkipped':
        break;
    }
  }

  if (humanExpansions.length === 1) {
    const city = state.cities.find((c) => c.id === humanExpansions[0]);
    const cityName = city?.name ?? 'votre ville';
    drafts.push({
      tone: 'info',
      text: `Le territoire de ${cityName} s'étend.`,
    });
  } else if (humanExpansions.length > 1) {
    drafts.push({
      tone: 'info',
      text: `Votre territoire s'étend (+${humanExpansions.length} cases).`,
    });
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
  loadButton: 'Charger…',
  importButton: 'Importer un fichier',
  saveButton: 'Sauvegarder',
  exportButton: 'Exporter dans un fichier',
  drawersTitle: 'Choisir une sauvegarde',
  drawerLoadButton: 'Charger',
  drawerDeleteButton: 'Supprimer',
  drawerTypeAuto: 'Automatique',
  drawerTypeManual: 'Manuelle',
  drawersEmpty: 'Aucune sauvegarde pour l’instant.',
  homeStorageUnavailable: 'Le stockage du navigateur est indisponible ici : les sauvegardes peuvent ne pas survivre à la fermeture de la page. L’export et l’import de fichiers restent possibles.',
  returnHomeButton: "Retour à l'accueil",
  endTurnButton: 'Fin du tour',
  menuButton: 'Menu',
  closeMenuButton: 'Fermer',
  turnPrefix: 'Tour',
  movementLabel: 'Mouvement',
  multiTurnHeading: 'Trajet programmé',
  skippedThisTurn: 'En attente ce tour',
  unknownTile: 'Terre inconnue',
  saveSuccess: 'Partie sauvegardée.',
  autoSaveError: 'La sauvegarde automatique a échoué. Exportez la partie dans un fichier pour ne rien perdre.',
  noAutoSave: 'Aucune sauvegarde automatique à reprendre.',
  noManualSave: 'Aucune sauvegarde manuelle à charger.',
  deleteError: 'Impossible de supprimer ce tiroir.',
  saveError: 'Échec de la sauvegarde locale.',
  loadSuccess: 'Sauvegarde chargée.',
  exportSuccess: 'Sauvegarde exportée en JSON.',
  importSuccess: 'Fichier de sauvegarde importé.',
} as const;
