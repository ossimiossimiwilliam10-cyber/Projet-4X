import type { EngineApi } from '../engine/contract';
import { doublure } from './doublure';

// Single gateway to the engine: points to the F2 stand-in while Codex completes F2 in src/engine.
export const engine: EngineApi = doublure;
