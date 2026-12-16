import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  // .claude holds the working copies of Claude's sessions: each one is checked on its own.
  globalIgnores(['dist', 'coverage', 'node_modules', '.claude']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  // The engine stays pure and deterministic (AGENTS.md): no rendering, no UI, no clock, no hidden randomness.
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['pixi.js', 'pixi.js/*', 'react', 'react/*', 'react-dom', 'react-dom/*'],
              message: 'Le moteur reste pur : ni rendu ni interface (AGENTS.md).',
            },
            {
              group: ['**/render', '**/render/**', '**/ui', '**/ui/**', '**/app', '**/app/**'],
              message: 'Le moteur ne dépend que de lui-même (AGENTS.md).',
            },
          ],
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Le hasard du moteur passe par src/engine/rng.ts, sa graine dans l’état.' },
        { object: 'Date', property: 'now', message: 'Le moteur ne lit pas l’horloge : le temps du jeu vit dans l’état.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date']", message: 'Le moteur ne lit pas l’horloge : le temps du jeu vit dans l’état.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Le moteur ne connaît pas le navigateur.' },
        { name: 'document', message: 'Le moteur ne connaît pas le navigateur.' },
        { name: 'localStorage', message: 'La sauvegarde dans le navigateur passe par src/app.' },
        { name: 'performance', message: 'Le moteur ne lit pas l’horloge.' },
      ],
    },
  },
  // F3, the third law: the screen of a life reads only what the character knows (PerceivedState),
  // never the whole state, nor a person as the engine holds it.
  {
    files: ['src/ui/person/**/*.{ts,tsx}', 'src/ui/time/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/engine/contract'],
              importNames: ['GameState', 'Person', 'Health', 'LifeState', 'TimeState', 'IllnessCase', 'Pregnancy'],
              message: 'L’écran d’une vie ne lit que PerceivedState, ce que le personnage sait (troisième loi).',
            },
            {
              group: ['**/engine/life', '**/engine/life/**', '**/engine/people', '**/engine/people/**', '**/engine/time', '**/engine/time/**', '**/engine/index'],
              message: 'L’écran passe par src/app/engine.ts et ne lit que PerceivedState (troisième loi).',
            },
          ],
        },
      ],
    },
  },
]);
