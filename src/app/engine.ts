// Single gateway to the engine: the rest of the presentation never imports src/engine/index.ts directly.
// Until F1 was put together, this pointed to a stand-in (Antigravity's « doublure »).
export { engine } from '../engine';
