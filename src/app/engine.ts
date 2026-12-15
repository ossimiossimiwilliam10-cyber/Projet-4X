import type { EngineApi } from '../engine/contract';
import { doublure } from './doublure';

// Single gateway to the engine: Claude replaces `doublure` with `src/engine` at integration.
export const engine: EngineApi = doublure;
