/**
 * The decor of a life: a world of F2, grown by the AI for every people, then frozen. In F3 nothing
 * changes it any more: its cities keep their size, their buildings and their borders.
 */
export const DECOR = {
  /** How many F2 turns the AI plays for every people before the life begins. */
  turns: 120,
} as const;

/**
 * How many people live in a city of F2 size `population` (index = size, from 1). Past the end of
 * the table, each size adds `INHABITANTS_PAST_TABLE`. The crowd is a number: only the notables and
 * their households are persons.
 */
export const INHABITANTS_BY_SIZE: readonly number[] = [
  0, 800, 1800, 3000, 4500, 6200, 8200, 10500, 13000, 16000, 19500, 23500, 28000, 33000, 38500, 44500,
];
export const INHABITANTS_PAST_TABLE = 6500;
