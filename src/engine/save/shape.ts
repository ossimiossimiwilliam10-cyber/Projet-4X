import type { GameState } from '../contract';

/**
 * The shape of a game state: every path of the state (like `units[].work.turnsLeft`) with the
 * types found there. Array lengths do not count, so a bigger map or more units keep the same
 * shape. The shape is the contract of the save format: when it changes, SAVE_VERSION must move.
 */
export type ShapeType = 'null' | 'boolean' | 'number' | 'string' | 'array' | 'object';

export interface ShapeNode {
  /** The types found at this path, in canonical order. */
  types: readonly ShapeType[];
  /** For objects: the shape of every key ever found there, by key. */
  children?: Readonly<Record<string, ShapeNode>>;
  /** For arrays: the union of the shapes of every element ever found there. */
  items?: ShapeNode;
}

const TYPE_ORDER: readonly ShapeType[] = ['null', 'boolean', 'number', 'string', 'array', 'object'];

interface MutableNode {
  types: Set<ShapeType>;
  children: Map<string, MutableNode>;
  items: MutableNode | null;
}

function newMutableNode(): MutableNode {
  return { types: new Set(), children: new Map(), items: null };
}

function kindOf(value: unknown): ShapeType | null {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean': return 'boolean';
    case 'number': return 'number';
    case 'string': return 'string';
    case 'object': return Array.isArray(value) ? 'array' : 'object';
    default: return null;
  }
}

function recordInto(node: MutableNode, value: unknown): void {
  const kind = kindOf(value);
  if (kind === null) return;
  node.types.add(kind);
  if (kind === 'array') {
    const items = node.items ?? newMutableNode();
    node.items = items;
    for (const element of value as readonly unknown[]) recordInto(items, element);
  } else if (kind === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record).sort()) {
      const child = node.children.get(key) ?? newMutableNode();
      node.children.set(key, child);
      recordInto(child, record[key]);
    }
  }
}

function freeze(node: MutableNode): ShapeNode {
  const result: ShapeNode = { types: TYPE_ORDER.filter((type) => node.types.has(type)) };
  if (node.children.size > 0) {
    const children: Record<string, ShapeNode> = {};
    for (const key of [...node.children.keys()].sort()) {
      const child = node.children.get(key);
      if (child !== undefined) children[key] = freeze(child);
    }
    result.children = children;
  }
  if (node.items !== null) result.items = freeze(node.items);
  return result;
}

/** Describes the shape of a state: one node per path, array lengths left out. */
export function describeStateShape(state: GameState): ShapeNode {
  const root = newMutableNode();
  recordInto(root, state);
  return freeze(root);
}

/** The node at a dotted path like `units[].work.turnsLeft`, or null. */
export function shapeAt(shape: ShapeNode, path: string): ShapeNode | null {
  let node: ShapeNode | null = shape;
  for (const segment of path.split('.')) {
    if (node === null) return null;
    if (segment.endsWith('[]')) {
      const key = segment.slice(0, -2);
      node = key === '' ? (node.items ?? null) : (node.children?.[key]?.items ?? null);
    } else {
      node = node.children?.[segment] ?? null;
    }
  }
  return node;
}

/** Reads a shape from JSON data, as recorded in src/engine/fixtures/forme-v2.json. */
export function decodeShape(value: unknown): ShapeNode {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('La forme enregistrée doit être un objet.');
  }
  const record = value as Record<string, unknown>;
  const types = record.types;
  if (!Array.isArray(types) || !types.every((type) => TYPE_ORDER.includes(type as ShapeType))) {
    throw new Error('La forme enregistrée a des types inconnus.');
  }
  const node: ShapeNode = { types: types as ShapeType[] };
  if (record.children !== undefined) {
    if (record.children === null || typeof record.children !== 'object' || Array.isArray(record.children)) {
      throw new Error('La forme enregistrée a des enfants illisibles.');
    }
    const children: Record<string, ShapeNode> = {};
    for (const [key, child] of Object.entries(record.children as Record<string, unknown>)) {
      children[key] = decodeShape(child);
    }
    node.children = children;
  }
  if (record.items !== undefined) node.items = decodeShape(record.items);
  return node;
}

function joinPath(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

function typesLabel(types: readonly ShapeType[]): string {
  return types.length === 0 ? '« aucun »' : types.join(', ');
}

/**
 * The paths where two shapes differ, as French lines (`chemin : types avant -> après`,
 * `chemin : champ ajouté`, `chemin : champ supprimé`), for the guardian's message.
 */
export function diffShapes(recorded: ShapeNode, current: ShapeNode, path = '', out: string[] = []): string[] {
  const recordedTypes = typesLabel(recorded.types);
  const currentTypes = typesLabel(current.types);
  if (recordedTypes !== currentTypes) {
    out.push(`${path === '' ? 'racine' : path} : types ${recordedTypes} -> ${currentTypes}`);
  }

  const recordedKeys = Object.keys(recorded.children ?? {});
  const currentKeys = Object.keys(current.children ?? {});
  for (const key of recordedKeys) {
    if (current.children?.[key] === undefined) out.push(`${joinPath(path, key)} : champ supprimé`);
  }
  for (const key of currentKeys) {
    if (recorded.children?.[key] === undefined) out.push(`${joinPath(path, key)} : champ ajouté`);
  }
  for (const key of currentKeys) {
    const recordedChild = recorded.children?.[key];
    const currentChild = current.children?.[key];
    if (recordedChild !== undefined && currentChild !== undefined) {
      diffShapes(recordedChild, currentChild, joinPath(path, key), out);
    }
  }

  const itemsPath = `${path}[]`;
  if (recorded.items !== undefined && current.items !== undefined) {
    diffShapes(recorded.items, current.items, itemsPath, out);
  } else if (recorded.items !== undefined) {
    out.push(`${itemsPath} : éléments supprimés`);
  } else if (current.items !== undefined) {
    out.push(`${itemsPath} : éléments ajoutés`);
  }

  return out;
}
