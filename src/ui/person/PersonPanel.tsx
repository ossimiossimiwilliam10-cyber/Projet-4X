import type { LifeCommand, PerceivedState } from '../../engine/contract';
import { formatAge } from '../lifeLabels';

export interface PersonPanelProps {
  /** What the character knows today: the panel reads nothing else (the third law). */
  perceived: PerceivedState;
  /** SetCap, ProposeMarriage and DesignateHeir go through here. */
  onCommand(command: LifeCommand): void;
}

/**
 * The character, their family, the notables of their city, marriage and heir (F3).
 * Placeholder of the skeleton: Antigravity fills it (equipe/CONSIGNE_F3_antigravity_2026-12-16.md).
 */
export default function PersonPanel({ perceived }: PersonPanelProps) {
  const character = perceived.persons.find((person) => person.id === perceived.characterId);
  return (
    <aside className="person-panel" aria-label="Votre personnage">
      {character === undefined
        ? 'Votre lignée s’est éteinte.'
        : `${character.givenName} ${character.familyName}, ${formatAge(character.age)}`}
    </aside>
  );
}
