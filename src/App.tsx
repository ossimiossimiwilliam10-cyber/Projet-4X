import { GAME_TITLE } from './app/meta';

// F0 placeholder: F1 replaces it with the home screen and the map.
export default function App() {
  return (
    <main className="socle">
      <h1>{GAME_TITLE}</h1>
      <p>Le socle est prêt. La carte, les unités et les tours arrivent avec F1.</p>
    </main>
  );
}
