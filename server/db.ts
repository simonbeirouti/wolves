import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'wolves.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    ended_at TEXT,
    status TEXT NOT NULL DEFAULT 'in_progress',
    winner TEXT,
    player_count INTEGER NOT NULL,
    wolf_count INTEGER NOT NULL,
    night_timer_seconds INTEGER NOT NULL DEFAULT 30,
    day_timer_seconds INTEGER NOT NULL DEFAULT 120
  );

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    is_alive INTEGER NOT NULL DEFAULT 1,
    eliminated_round INTEGER,
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS turns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id INTEGER NOT NULL,
    round INTEGER NOT NULL,
    phase TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    target_player_id INTEGER,
    outcome TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
    FOREIGN KEY (target_player_id) REFERENCES players(id) ON DELETE SET NULL
  );
`);

export type Role = 'wolf' | 'seer' | 'bodyguard' | 'villager' | string;

export function assignRoles(
  names: string[],
  options?: { enableSeer?: boolean; enableBodyguard?: boolean }
): Array<{ name: string; role: Role }> {
  const count = names.length;
  const wolfCount = Math.max(1, Math.floor(count / 3));
  const enableSeer = options?.enableSeer ?? true;
  const enableBodyguard = options?.enableBodyguard ?? true;
  const roles: Role[] = [];

  for (let i = 0; i < wolfCount; i++) roles.push('wolf');
  if (enableSeer && count - roles.length >= 1) roles.push('seer');
  if (enableBodyguard && count - roles.length >= 1) roles.push('bodyguard');
  while (roles.length < count) roles.push('villager');

  // Fisher-Yates shuffle
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }

  return names.map((name, idx) => ({ name: name.trim(), role: roles[idx] }));
}

export function createGame(
  playerNames: string[],
  nightTimerSeconds = 30,
  dayTimerSeconds = 120,
  options?: {
    enableSeer?: boolean;
    enableBodyguard?: boolean;
    assignedPlayers?: Array<{ name: string; role: Role }>;
  }
) {
  const assigned =
    options?.assignedPlayers && options.assignedPlayers.length >= 4
      ? options.assignedPlayers.map((p) => ({
          name: p.name.trim(),
          role: p.role,
        }))
      : assignRoles(playerNames, options);
  const wolfCount = assigned.filter((p) => p.role === 'wolf').length;

  const insertGame = db.prepare(`
    INSERT INTO games (player_count, wolf_count, night_timer_seconds, day_timer_seconds)
    VALUES (?, ?, ?, ?)
  `);
  const result = insertGame.run(
    assigned.length,
    wolfCount,
    nightTimerSeconds,
    dayTimerSeconds
  );
  const gameId = Number(result.lastInsertRowid);

  const insertPlayer = db.prepare(`
    INSERT INTO players (game_id, name, role) VALUES (?, ?, ?)
  `);
  for (const p of assigned) {
    insertPlayer.run(gameId, p.name, p.role);
  }

  return getGameById(gameId);
}

export function getGameById(gameId: number) {
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as
    | Record<string, unknown>
    | undefined;
  if (!game) return null;

  const players = db
    .prepare('SELECT * FROM players WHERE game_id = ? ORDER BY id ASC')
    .all(gameId);

  const turns = db
    .prepare(
      `
      SELECT t.*, p.name AS target_player_name
      FROM turns t
      LEFT JOIN players p ON t.target_player_id = p.id
      WHERE t.game_id = ?
      ORDER BY t.id ASC
    `
    )
    .all(gameId);

  return { ...game, players, turns };
}

export function listGames() {
  const games = db
    .prepare('SELECT * FROM games ORDER BY id DESC LIMIT 50')
    .all() as Array<Record<string, unknown>>;

  return games.map((g) => {
    const players = db
      .prepare('SELECT * FROM players WHERE game_id = ? ORDER BY id ASC')
      .all(Number(g.id));
    return { ...g, players };
  });
}

export function logTurn(
  gameId: number,
  round: number,
  phase: 'night' | 'day',
  actorRole: string,
  targetPlayerId: number | null,
  outcome: string
) {
  const stmt = db.prepare(`
    INSERT INTO turns (game_id, round, phase, actor_role, target_player_id, outcome)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(gameId, round, phase, actorRole, targetPlayerId, outcome);
}

export function eliminatePlayer(
  gameId: number,
  playerId: number,
  round: number
) {
  db.prepare(
    `UPDATE players SET is_alive = 0, eliminated_round = ? WHERE id = ? AND game_id = ?`
  ).run(round, playerId, gameId);
}

export function completeGame(gameId: number, winner: 'wolves' | 'villagers') {
  db.prepare(
    `UPDATE games SET status = 'completed', winner = ?, ended_at = datetime('now') WHERE id = ?`
  ).run(winner, gameId);
}

export function deleteGame(gameId: number) {
  db.prepare('DELETE FROM games WHERE id = ?').run(gameId);
}
