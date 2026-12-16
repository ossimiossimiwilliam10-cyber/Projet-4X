import { useGameSession, type SessionDependencies } from './app/session';
import GameScreen from './ui/GameScreen';
import HomeScreen from './ui/HomeScreen';

export interface AppProps {
  sessionDeps?: SessionDependencies;
}

export default function App({ sessionDeps }: AppProps) {
  const session = useGameSession(sessionDeps);

  if (session.screen === 'game' && session.gameState !== null) {
    return (
      <GameScreen
        gameState={session.gameState}
        selectedUnitId={session.selectedUnitId}
        selectedCityId={session.selectedCityId}
        messages={session.messages}
        drawers={session.drawers}
        cameraFocusKey={session.cameraFocusKey}
        focusedTile={session.focusedTile}
        tileFocusKey={session.tileFocusKey}
        onCommand={session.dispatchCommand}
        onSelectCity={session.selectCity}
        onClearSelection={session.clearSelection}
        onSelectOnTile={session.selectOnTile}
        onSelectNextAwaiting={session.selectNextAwaiting}
        onSaveManual={session.saveManual}
        onLoadDrawer={session.loadDrawer}
        onDeleteDrawer={session.deleteDrawer}
        onExportFile={session.exportFile}
        onImportFile={session.importFile}
        onReturnHome={session.returnHome}
      />
    );
  }

  return (
    <HomeScreen
      drawers={session.drawers}
      vaultAvailable={session.vaultAvailable}
      errorMessage={session.homeError}
      onStartNewGame={session.startNewGame}
      onContinue={() => {
        void session.continueAuto();
      }}
      onLoadDrawer={(id) => {
        void session.loadDrawer(id);
      }}
      onDeleteDrawer={(id) => {
        void session.deleteDrawer(id);
      }}
      onImportFile={(file) => {
        void session.importFile(file);
      }}
    />
  );
}
