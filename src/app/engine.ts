// Single gateway to the engine: the rest of the presentation never imports src/engine/index.ts directly.
// While F1 and F2 were built, this pointed to stand-ins (Antigravity's « doublures »).
export { engine, lifeEngine } from '../engine';
