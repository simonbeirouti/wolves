import { useState } from 'react';
import {
  History,
  Maximize,
  Minimize,
  Moon,
  Pause,
  Play,
  Plus,
  Sun,
} from 'lucide-react';
import { createGameApi } from './api';
import { GameScreen } from './components/GameScreen';
import { HistoryDrawer } from './components/HistoryDrawer';
import { SetupScreen, type EnabledRoles } from './components/SetupScreen';
import type { CustomCharacter, GameRecord, Role } from './types';

export default function App() {
  const [activeGame, setActiveGame] = useState<GameRecord | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gamePaused, setGamePaused] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('wolves_theme');
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [enabledRoles, setEnabledRoles] = useState<EnabledRoles>({
    seer: true,
    bodyguard: true,
  });
  const [customChars, setCustomChars] = useState<CustomCharacter[]>(() => {
    try {
      const saved = localStorage.getItem('wolves_custom_chars_v2');
      return saved ? (JSON.parse(saved) as CustomCharacter[]) : [];
    } catch {
      return [];
    }
  });

  const handleChangeCustomChars = (next: CustomCharacter[]) => {
    setCustomChars(next);
    try {
      localStorage.setItem('wolves_custom_chars_v2', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('wolves_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleStartGame = async (
    assignedPlayers: Array<{ name: string; role: Role }>,
    nightTimerSeconds: number,
    dayTimerSeconds: number
  ) => {
    const game = await createGameApi(
      assignedPlayers.map((p) => p.name),
      nightTimerSeconds,
      dayTimerSeconds,
      {
        enableSeer: enabledRoles.seer,
        enableBodyguard: enabledRoles.bodyguard,
        assignedPlayers,
      }
    );
    setGamePaused(false);
    setActiveGame(game);
  };

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden transition-colors ${
        darkMode
          ? 'bg-[#18191c] text-[#e8eaed]'
          : 'bg-[#f8f9fa] text-[#202124]'
      }`}
    >
      {/* Simplified Minimal Top-Right Controls */}
      <div
        className={`fixed right-4 top-4 z-40 flex items-center gap-1 rounded-full p-1 backdrop-blur-sm ${
          darkMode ? 'bg-white/10 text-[#e8eaed]' : 'bg-black/5 text-[#202124]'
        }`}
      >
        {activeGame && (
          <>
            <button
              type="button"
              onClick={() => setGamePaused((p) => !p)}
              title={gamePaused ? 'Resume Game' : 'Pause Game'}
              className="rounded-full p-2 opacity-75 hover:bg-black/10 hover:opacity-100 transition"
            >
              {gamePaused ? (
                <Play className="h-4 w-4 fill-current" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setGamePaused(false);
                setActiveGame(null);
              }}
              title="New Game"
              className="rounded-full p-2 opacity-75 hover:bg-black/10 hover:opacity-100 transition"
            >
              <Plus className="h-4 w-4" />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={toggleDarkMode}
          title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="rounded-full p-2 opacity-75 hover:bg-black/10 hover:opacity-100 transition"
        >
          {darkMode ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          title="Game History"
          className="rounded-full p-2 opacity-75 hover:bg-black/10 hover:opacity-100 transition"
        >
          <History className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          className="rounded-full p-2 opacity-75 hover:bg-black/10 hover:opacity-100 transition"
        >
          {isFullscreen ? (
            <Minimize className="h-4 w-4" />
          ) : (
            <Maximize className="h-4 w-4" />
          )}
        </button>
      </div>

      {activeGame ? (
        <GameScreen
          game={activeGame}
          enabledRoles={enabledRoles}
          customChars={customChars}
          gamePaused={gamePaused}
          darkMode={darkMode}
          onGameUpdate={setActiveGame}
          onNewGame={() => {
            setGamePaused(false);
            setActiveGame(null);
          }}
        />
      ) : (
        <SetupScreen
          enabledRoles={enabledRoles}
          customChars={customChars}
          darkMode={darkMode}
          onChangeEnabledRoles={setEnabledRoles}
          onChangeCustomChars={handleChangeCustomChars}
          onStartGame={handleStartGame}
        />
      )}

      {/* Global Pause Overlay */}
      {activeGame && gamePaused && (
        <div
          className={`fixed inset-0 z-30 flex items-center justify-center backdrop-blur-md ${
            darkMode ? 'bg-[#18191c]/95 text-[#e8eaed]' : 'bg-[#f8f9fa]/95 text-[#202124]'
          }`}
        >
          <div className="flex flex-col items-center gap-5 text-center">
            <Pause className="h-12 w-12 text-[#1a73e8]" />
            <h2 className="text-4xl font-bold">Paused</h2>
            <p className={`text-sm ${darkMode ? 'text-[#9aa0a6]' : 'text-[#5f6368]'}`}>
              Timers are frozen and the current screen is hidden.
            </p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setGamePaused(false)}
                className="flex items-center gap-2 rounded-full bg-[#1a73e8] px-8 py-3 text-sm font-bold text-white hover:bg-[#1557b0] transition"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  setGamePaused(false);
                  setActiveGame(null);
                }}
                className={`rounded-full px-6 py-3 text-sm font-semibold transition ${
                  darkMode
                    ? 'text-[#f28b82] hover:bg-white/10'
                    : 'text-[#d93025] hover:bg-black/5'
                }`}
              >
                End Game
              </button>
            </div>
          </div>
        </div>
      )}

      <HistoryDrawer
        open={historyOpen}
        darkMode={darkMode}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
