import { useState } from 'react';
import {
  Check,
  Clock,
  GripVertical,
  Play,
  Plus,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  getRoleDisplay,
  ROLE_META,
  type AssignedPlayer,
  type CustomCharacter,
  type Role,
} from '../types';

export interface EnabledRoles {
  seer: boolean;
  bodyguard: boolean;
}

interface SetupScreenProps {
  enabledRoles: EnabledRoles;
  customChars: CustomCharacter[];
  darkMode: boolean;
  onChangeEnabledRoles: (next: EnabledRoles) => void;
  onChangeCustomChars: (next: CustomCharacter[]) => void;
  onStartGame: (
    assignedPlayers: Array<{ name: string; role: Role }>,
    nightTimerSeconds: number,
    dayTimerSeconds: number
  ) => Promise<void>;
}

const EMOJI_CHOICES = ['🎭', '🧙', '🕵️', '🧛', '👻', '🦊', '🦉', '⚔️', '⭐', '🔥'];

function autoAssignRole(
  existing: AssignedPlayer[],
  enabled: EnabledRoles,
  enabledCustom: CustomCharacter[]
): Role {
  const totalNext = existing.length + 1;
  const targetWolves = Math.max(1, Math.floor(totalNext / 3));
  const currentWolves = existing.filter((p) => p.role === 'wolf').length;
  if (currentWolves < targetWolves) return 'wolf';

  if (enabled.seer && !existing.some((p) => p.role === 'seer')) return 'seer';
  if (enabled.bodyguard && !existing.some((p) => p.role === 'bodyguard')) {
    return 'bodyguard';
  }
  for (const c of enabledCustom) {
    if (!existing.some((p) => p.role === c.name)) return c.name;
  }
  return 'villager';
}

export function SetupScreen({
  enabledRoles,
  customChars,
  darkMode,
  onChangeEnabledRoles,
  onChangeCustomChars,
  onStartGame,
}: SetupScreenProps) {
  const [players, setPlayers] = useState<AssignedPlayer[]>([]);
  const [newName, setNewName] = useState('');
  const [nightTimer, setNightTimer] = useState(30);
  const [dayTimer, setDayTimer] = useState(120);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverRole, setDragOverRole] = useState<Role | null>(null);

  const [customName, setCustomName] = useState('');
  const [customEmoji, setCustomEmoji] = useState('🎭');
  const [customDesc, setCustomDesc] = useState('');

  const enabledCustomChars = customChars.filter((c) => c.enabled);

  const handleAddCustomChar = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    const next: CustomCharacter = {
      id: `char-${Date.now()}`,
      name: trimmed,
      emoji: customEmoji,
      description: customDesc.trim() || 'Custom character',
      enabled: true,
    };
    onChangeCustomChars([...customChars, next]);
    setCustomName('');
    setCustomDesc('');
  };

  const activeRoles: Role[] = [
    'wolf',
    ...(enabledRoles.seer ? (['seer'] as Role[]) : []),
    ...(enabledRoles.bodyguard ? (['bodyguard'] as Role[]) : []),
    ...enabledCustomChars.map((c) => c.name),
    'villager',
  ];

  const addPlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const role = autoAssignRole(players, enabledRoles, enabledCustomChars);
    setPlayers((prev) => [
      ...prev,
      { id: `p-${Date.now()}-${Math.random()}`, name: trimmed, role },
    ]);
    setNewName('');
    setError(null);
  };

  const removePlayer = (id: string) => {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  };

  const movePlayerToRole = (playerId: string, role: Role) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === playerId ? { ...p, role } : p))
    );
  };

  const shuffleRoles = () => {
    if (players.length === 0) return;
    const count = players.length;
    const wolfCount = Math.max(1, Math.floor(count / 3));
    const pool: Role[] = [];
    for (let i = 0; i < wolfCount; i++) pool.push('wolf');
    if (enabledRoles.seer && pool.length < count) pool.push('seer');
    if (enabledRoles.bodyguard && pool.length < count) pool.push('bodyguard');
    for (const c of enabledCustomChars) {
      if (pool.length < count) pool.push(c.name);
    }
    while (pool.length < count) pool.push('villager');

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setPlayers((prev) => prev.map((p, idx) => ({ ...p, role: pool[idx] })));
  };

  const toggleOptionalRole = (role: 'seer' | 'bodyguard') => {
    const nextEnabled = !enabledRoles[role];
    onChangeEnabledRoles({ ...enabledRoles, [role]: nextEnabled });
    if (!nextEnabled) {
      setPlayers((prev) =>
        prev.map((p) => (p.role === role ? { ...p, role: 'villager' } : p))
      );
    }
  };

  const handleStart = async () => {
    if (players.length < 4) {
      setError('Add at least 4 players to start.');
      return;
    }
    if (!players.some((p) => p.role === 'wolf')) {
      setError('At least 1 player must be a Wolf.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onStartGame(
        players.map((p) => ({ name: p.name, role: p.role })),
        nightTimer,
        dayTimer
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start game');
    } finally {
      setSubmitting(false);
    }
  };

  const surface = darkMode
    ? 'border-white/10 bg-[#222429] text-[#e8eaed]'
    : 'border-[#dadce0] bg-white text-[#202124]';
  const mutedText = darkMode ? 'text-[#9aa0a6]' : 'text-[#5f6368]';
  const subtleBtn = darkMode
    ? 'bg-white/10 text-[#e8eaed] hover:bg-white/15'
    : 'bg-[#f1f3f4] text-[#3c4043] hover:bg-[#e8eaed]';

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center overflow-y-auto px-6 py-10 transition-colors ${
        darkMode
          ? 'bg-[#18191c] text-[#e8eaed]'
          : 'bg-[#f8f9fa] text-[#202124]'
      }`}
    >
      <div className="w-full max-w-3xl space-y-6">
        {/* Centered Title */}
        <div className="text-center">
          <h1 className="text-5xl font-bold tracking-tight">Wolves</h1>
          <p className={`mt-1.5 text-sm ${mutedText}`}>
            Add players below — roles auto-assign and can be dragged to change
          </p>
        </div>

        {/* Single Google-style Pill Input */}
        <div
          className={`mx-auto flex max-w-xl items-center gap-2 rounded-full border px-5 py-2.5 shadow-sm transition focus-within:border-[#1a73e8] ${surface}`}
        >
          <UserPlus className={`h-5 w-5 shrink-0 ${mutedText}`} />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
            placeholder="Type a player name and press Enter..."
            className="flex-1 bg-transparent text-base placeholder:opacity-50 focus:outline-none"
          />
          <button
            type="button"
            onClick={addPlayer}
            disabled={!newName.trim()}
            className="rounded-full bg-[#1a73e8] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#1557b0] disabled:opacity-30 transition"
          >
            Add
          </button>
        </div>

        {/* Role Buckets with Drag & Drop */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span
              className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}
            >
              Assigned Characters ({players.length})
            </span>
            <div className="flex items-center gap-2">
              {players.length > 1 && (
                <button
                  type="button"
                  onClick={shuffleRoles}
                  className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${subtleBtn}`}
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Shuffle
                </button>
              )}
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  darkMode
                    ? 'bg-[#8ab4f8]/15 text-[#8ab4f8] hover:bg-[#8ab4f8]/25'
                    : 'bg-[#e8f0fe] text-[#1967d2] hover:bg-[#d2e3fc]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Tweak Roles
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {activeRoles.map((role) => {
              const assigned = players.filter((p) => p.role === role);
              const isOver = dragOverRole === role;
              const display = getRoleDisplay(role, customChars);
              return (
                <div
                  key={role}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverRole(role);
                  }}
                  onDragLeave={() => setDragOverRole(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverRole(null);
                    if (draggedId) {
                      movePlayerToRole(draggedId, role);
                      setDraggedId(null);
                    }
                  }}
                  className={`flex min-h-36 flex-col rounded-2xl border p-3.5 transition ${
                    isOver
                      ? darkMode
                        ? 'border-[#8ab4f8] bg-[#8ab4f8]/10'
                        : 'border-[#1a73e8] bg-[#e8f0fe]/60'
                      : surface
                  }`}
                >
                  <div
                    className={`flex items-center justify-between border-b pb-2 ${
                      darkMode ? 'border-white/10' : 'border-[#f1f3f4]'
                    }`}
                  >
                    <span className="truncate text-sm font-semibold">
                      {display.emoji} {display.plural}
                    </span>
                    <span className={`text-xs font-semibold ${mutedText}`}>
                      {assigned.length}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-1 flex-col gap-1.5">
                    {assigned.length === 0 ? (
                      <span className={`m-auto text-xs opacity-50 ${mutedText}`}>
                        Drop here
                      </span>
                    ) : (
                      assigned.map((p) => (
                        <div
                          key={p.id}
                          draggable
                          onDragStart={() => setDraggedId(p.id)}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverRole(null);
                          }}
                          className={`flex cursor-grab items-center justify-between rounded-xl border px-2.5 py-1.5 text-sm font-medium active:cursor-grabbing ${
                            darkMode
                              ? 'border-white/10 bg-white/5 text-[#e8eaed] hover:bg-white/10'
                              : 'border-[#e8eaed] bg-[#f8f9fa] text-[#202124] hover:border-[#dadce0]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-40" />
                            <span className="truncate">{p.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePlayer(p.id)}
                            className="rounded-full p-0.5 opacity-60 hover:text-[#f28b82] hover:opacity-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Timers Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-3.5 text-xs ${surface}`}
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <Clock className="h-4 w-4 text-[#1a73e8]" /> Timers
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className={mutedText}>Night:</span>
              {[20, 30, 45].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNightTimer(s)}
                  className={`rounded-full px-2.5 py-1 font-semibold transition ${
                    nightTimer === s
                      ? 'bg-[#1a73e8] text-white'
                      : subtleBtn
                  }`}
                >
                  {s}s
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className={mutedText}>Day:</span>
              {[60, 120, 180].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDayTimer(s)}
                  className={`rounded-full px-2.5 py-1 font-semibold transition ${
                    dayTimer === s
                      ? 'bg-[#1a73e8] text-white'
                      : subtleBtn
                  }`}
                >
                  {s / 60}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="text-center text-sm font-medium text-[#f28b82]">
            {error}
          </p>
        )}

        {/* Start Game Button */}
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={submitting || players.length < 4}
            onClick={handleStart}
            className="flex items-center gap-2.5 rounded-full bg-[#1a73e8] px-10 py-3.5 text-base font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-[#1557b0] active:scale-95 disabled:opacity-40"
          >
            <Play className="h-5 w-5 fill-current" />
            {submitting
              ? 'Starting...'
              : players.length < 4
                ? `Add ${4 - players.length} More Player${4 - players.length === 1 ? '' : 's'}`
                : `Start Game (${players.length} Players)`}
          </button>
        </div>
      </div>

      {/* Tweak Roles & Custom Characters Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div
            className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl ${surface}`}
          >
            <div
              className={`flex items-center justify-between border-b pb-3.5 ${
                darkMode ? 'border-white/10' : 'border-[#e8eaed]'
              }`}
            >
              <h3 className="text-lg font-bold">Tweak Roles</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={`rounded-full p-1.5 ${mutedText} hover:opacity-100`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className={`mt-4 divide-y ${
                darkMode ? 'divide-white/10' : 'divide-[#f1f3f4]'
              }`}
            >
              {(['seer', 'bodyguard'] as const).map((role) => {
                const enabled = enabledRoles[role];
                return (
                  <div
                    key={role}
                    className="flex items-center justify-between py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{ROLE_META[role].emoji}</span>
                      <div>
                        <p className="text-sm font-semibold">
                          {ROLE_META[role].name}
                        </p>
                        <p className={`text-xs ${mutedText}`}>
                          {ROLE_META[role].description}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleOptionalRole(role)}
                      className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        enabled
                          ? 'bg-[#1a73e8] text-white'
                          : subtleBtn
                      }`}
                    >
                      {enabled && <Check className="h-3.5 w-3.5" />}
                      {enabled ? 'Included' : 'Off'}
                    </button>
                  </div>
                );
              })}

              {/* Custom Characters List */}
              {customChars.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{c.emoji}</span>
                    <div>
                      <p className="text-sm font-semibold">{c.name}</p>
                      <p className={`text-xs ${mutedText}`}>{c.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextEnabled = !c.enabled;
                        onChangeCustomChars(
                          customChars.map((item) =>
                            item.id === c.id
                              ? { ...item, enabled: nextEnabled }
                              : item
                          )
                        );
                        if (!nextEnabled) {
                          setPlayers((prev) =>
                            prev.map((p) =>
                              p.role === c.name ? { ...p, role: 'villager' } : p
                            )
                          );
                        }
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        c.enabled ? 'bg-[#1a73e8] text-white' : subtleBtn
                      }`}
                    >
                      {c.enabled ? 'Included' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeCustomChars(
                          customChars.filter((item) => item.id !== c.id)
                        );
                        setPlayers((prev) =>
                          prev.map((p) =>
                            p.role === c.name ? { ...p, role: 'villager' } : p
                          )
                        );
                      }}
                      className={`rounded-full p-1.5 ${mutedText} hover:text-[#f28b82]`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Create Custom Character */}
            <div
              className={`mt-4 space-y-3 rounded-2xl border p-4 ${
                darkMode
                  ? 'border-white/10 bg-[#18191c]'
                  : 'border-[#e8eaed] bg-[#f8f9fa]'
              }`}
            >
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}
              >
                Create Custom Character
              </p>
              <div className="flex flex-wrap gap-1">
                {EMOJI_CHOICES.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setCustomEmoji(em)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg text-base transition ${
                      customEmoji === em
                        ? 'bg-[#1a73e8] ring-2 ring-[#1a73e8]/30'
                        : darkMode
                          ? 'bg-white/5 hover:bg-white/10'
                          : 'border border-[#dadce0] bg-white hover:bg-[#e8f0fe]'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && handleAddCustomChar()
                  }
                  placeholder="Character name"
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none ${
                    darkMode
                      ? 'border-white/10 bg-[#222429] text-[#e8eaed]'
                      : 'border-[#dadce0] bg-white text-[#202124]'
                  }`}
                />
                <input
                  type="text"
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="Ability (optional)"
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm focus:border-[#1a73e8] focus:outline-none ${
                    darkMode
                      ? 'border-white/10 bg-[#222429] text-[#e8eaed]'
                      : 'border-[#dadce0] bg-white text-[#202124]'
                  }`}
                />
                <button
                  type="button"
                  disabled={!customName.trim()}
                  onClick={handleAddCustomChar}
                  className="rounded-xl bg-[#1a73e8] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1557b0] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full bg-[#1a73e8] px-6 py-2 text-sm font-semibold text-white hover:bg-[#1557b0]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
