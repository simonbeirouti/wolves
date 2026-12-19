import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  createGame,
  getGameById,
  listGames,
  logTurn,
  eliminatePlayer,
  completeGame,
  deleteGame,
} from './db.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(express.json());

// List all games (history)
app.get('/api/games', (_req, res) => {
  try {
    res.json(listGames());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Get single game details
app.get('/api/games/:id', (req, res) => {
  const game = getGameById(Number(req.params.id));
  if (!game) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }
  res.json(game);
});

// Start a new game
app.post('/api/games', (req, res) => {
  const {
    playerNames,
    assignedPlayers,
    nightTimerSeconds,
    dayTimerSeconds,
    enableSeer,
    enableBodyguard,
  } = req.body as {
    playerNames?: string[];
    assignedPlayers?: Array<{ name: string; role: string }>;
    nightTimerSeconds?: number;
    dayTimerSeconds?: number;
    enableSeer?: boolean;
    enableBodyguard?: boolean;
  };

  const names =
    Array.isArray(assignedPlayers) && assignedPlayers.length > 0
      ? assignedPlayers.map((p) => String(p.name).trim()).filter(Boolean)
      : Array.isArray(playerNames)
        ? playerNames.map((n) => String(n).trim()).filter(Boolean)
        : [];

  if (names.length < 4) {
    res.status(400).json({ error: 'At least 4 valid player names are required' });
    return;
  }

  const game = createGame(
    names,
    Number(nightTimerSeconds) || 30,
    Number(dayTimerSeconds) || 120,
    {
      enableSeer: enableSeer ?? true,
      enableBodyguard: enableBodyguard ?? true,
      assignedPlayers:
        Array.isArray(assignedPlayers) && assignedPlayers.length >= 4
          ? assignedPlayers
          : undefined,
    }
  );
  res.status(201).json(game);
});

// Record a turn action (and optionally eliminate a player)
app.post('/api/games/:id/turns', (req, res) => {
  const gameId = Number(req.params.id);
  const { round, phase, actorRole, targetPlayerId, outcome, eliminateTarget } =
    req.body as {
      round: number;
      phase: 'night' | 'day';
      actorRole: string;
      targetPlayerId?: number | null;
      outcome: string;
      eliminateTarget?: boolean;
    };

  logTurn(
    gameId,
    round,
    phase,
    actorRole,
    targetPlayerId ?? null,
    outcome
  );

  if (eliminateTarget && targetPlayerId) {
    eliminatePlayer(gameId, targetPlayerId, round);
  }

  const updated = getGameById(gameId);
  res.json(updated);
});

// Mark a game completed
app.post('/api/games/:id/complete', (req, res) => {
  const gameId = Number(req.params.id);
  const { winner } = req.body as { winner: 'wolves' | 'villagers' };
  if (winner !== 'wolves' && winner !== 'villagers') {
    res.status(400).json({ error: 'Winner must be wolves or villagers' });
    return;
  }
  completeGame(gameId, winner);
  res.json(getGameById(gameId));
});

// Delete a game from history
app.delete('/api/games/:id', (req, res) => {
  deleteGame(Number(req.params.id));
  res.status(204).end();
});

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Wolves API running on http://localhost:${PORT}`);
});
