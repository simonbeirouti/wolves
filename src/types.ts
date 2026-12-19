export type Role = 'wolf' | 'seer' | 'bodyguard' | 'villager' | (string & {});

export interface CustomCharacter {
  id: string;
  name: string;
  emoji: string;
  description: string;
  enabled: boolean;
}

export function getRoleDisplay(
  role: string,
  customChars: CustomCharacter[] = []
): { name: string; plural: string; emoji: string; description: string } {
  if (role in ROLE_META) {
    return ROLE_META[role as keyof typeof ROLE_META];
  }
  const custom = customChars.find((c) => c.name === role || c.id === role);
  if (custom) {
    return {
      name: custom.name,
      plural: custom.name,
      emoji: custom.emoji,
      description: custom.description,
    };
  }
  return {
    name: role,
    plural: role,
    emoji: '🎭',
    description: 'Custom character.',
  };
}

export type GameStatus = 'in_progress' | 'completed';
export type Winner = 'wolves' | 'villagers' | null;

export interface AssignedPlayer {
  id: string;
  name: string;
  role: Role;
}

export const ROLE_META: Record<
  Role,
  { name: string; plural: string; emoji: string; description: string }
> = {
  wolf: {
    name: 'Wolf',
    plural: 'Wolves',
    emoji: '🐺',
    description: 'Eliminate one villager each night.',
  },
  seer: {
    name: 'Seer',
    plural: 'Seers',
    emoji: '🔮',
    description: 'Inspect one player each night.',
  },
  bodyguard: {
    name: 'Bodyguard',
    plural: 'Bodyguards',
    emoji: '🛡️',
    description: 'Protect one player each night.',
  },
  villager: {
    name: 'Villager',
    plural: 'Villagers',
    emoji: '🏡',
    description: 'Discuss and vote out the Wolves.',
  },
};

export interface Player {
  id: number;
  game_id: number;
  name: string;
  role: Role;
  is_alive: number;
  eliminated_round: number | null;
}

export interface TurnLog {
  id: number;
  game_id: number;
  round: number;
  phase: 'night' | 'day';
  actor_role: Role | 'village';
  target_player_id: number | null;
  target_player_name?: string | null;
  outcome: string;
  created_at: string;
}

export interface GameRecord {
  id: number;
  started_at: string;
  ended_at: string | null;
  status: GameStatus;
  winner: Winner;
  player_count: number;
  wolf_count: number;
  night_timer_seconds: number;
  day_timer_seconds: number;
  players?: Player[];
  turns?: TurnLog[];
}
