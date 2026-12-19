import type { GameRecord } from './types';

export async function fetchGames(): Promise<GameRecord[]> {
  const res = await fetch('/api/games');
  if (!res.ok) throw new Error('Failed to load game history');
  return res.json();
}

export async function fetchGame(id: number): Promise<GameRecord> {
  const res = await fetch(`/api/games/${id}`);
  if (!res.ok) throw new Error('Failed to load game');
  return res.json();
}

export async function createGameApi(
  playerNames: string[],
  nightTimerSeconds: number,
  dayTimerSeconds: number,
  options?: {
    enableSeer?: boolean;
    enableBodyguard?: boolean;
    assignedPlayers?: Array<{ name: string; role: string }>;
  }
): Promise<GameRecord> {
  const res = await fetch('/api/games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerNames,
      assignedPlayers: options?.assignedPlayers,
      nightTimerSeconds,
      dayTimerSeconds,
      enableSeer: options?.enableSeer ?? true,
      enableBodyguard: options?.enableBodyguard ?? true,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create game');
  }
  return res.json();
}

export async function recordTurnApi(
  gameId: number,
  payload: {
    round: number;
    phase: 'night' | 'day';
    actorRole: string;
    targetPlayerId?: number | null;
    outcome: string;
    eliminateTarget?: boolean;
  }
): Promise<GameRecord> {
  const res = await fetch(`/api/games/${gameId}/turns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to record turn');
  return res.json();
}

export async function completeGameApi(
  gameId: number,
  winner: 'wolves' | 'villagers'
): Promise<GameRecord> {
  const res = await fetch(`/api/games/${gameId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ winner }),
  });
  if (!res.ok) throw new Error('Failed to complete game');
  return res.json();
}

export async function deleteGameApi(gameId: number): Promise<void> {
  await fetch(`/api/games/${gameId}`, { method: 'DELETE' });
}
