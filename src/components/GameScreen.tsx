import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Trophy,
} from 'lucide-react';
import { completeGameApi, recordTurnApi } from '../api';
import {
  getRoleDisplay,
  type CustomCharacter,
  type GameRecord,
  type Player,
  type Winner,
} from '../types';
import { TimerBar } from './TimerBar';

type Step =
  | 'role_reveal'
  | 'night_intro'
  | 'wolves_turn'
  | 'wolves_close'
  | 'seer_turn'
  | 'seer_close'
  | 'bodyguard_turn'
  | 'morning_reveal'
  | 'day_vote'
  | 'day_result'
  | 'game_over';

interface GameScreenProps {
  game: GameRecord;
  enabledRoles: { seer: boolean; bodyguard: boolean };
  customChars: CustomCharacter[];
  gamePaused: boolean;
  darkMode: boolean;
  onGameUpdate: (game: GameRecord) => void;
  onNewGame: () => void;
}

function checkWinner(players: Player[]): Winner {
  const alive = players.filter((p) => p.is_alive === 1);
  const aliveWolves = alive.filter((p) => p.role === 'wolf').length;
  const aliveVillagers = alive.length - aliveWolves;
  if (aliveWolves === 0) return 'villagers';
  if (aliveWolves >= aliveVillagers) return 'wolves';
  return null;
}

export function GameScreen({
  game,
  enabledRoles,
  customChars,
  gamePaused,
  darkMode,
  onGameUpdate,
  onNewGame,
}: GameScreenProps) {
  const players = game.players ?? [];
  const alivePlayers = players.filter((p) => p.is_alive === 1);
  const deadPlayers = players.filter((p) => p.is_alive === 0);

  const [step, setStep] = useState<Step>('role_reveal');
  const [round, setRound] = useState(1);

  const [revealIdx, setRevealIdx] = useState(0);
  const [roleVisible, setRoleVisible] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [wolfTargetId, setWolfTargetId] = useState<number | null>(null);
  const [seerInspected, setSeerInspected] = useState<Player | null>(null);
  const [morningSummary, setMorningSummary] = useState<string>('');
  const [morningSaved, setMorningSaved] = useState<boolean>(false);
  const [dayResultSummary, setDayResultSummary] = useState<string>('');
  const [dayResultEliminated, setDayResultEliminated] = useState<boolean>(false);
  const [winner, setWinner] = useState<Winner>(game.winner);
  const [busy, setBusy] = useState(false);

  const isNight =
    step === 'role_reveal' ||
    step === 'night_intro' ||
    step === 'wolves_turn' ||
    step === 'wolves_close' ||
    step === 'seer_turn' ||
    step === 'seer_close' ||
    step === 'bodyguard_turn';

  const isDark = darkMode;
  const mutedText = isDark ? 'text-[#9aa0a6]' : 'text-[#5f6368]';
  const headingText = isDark ? 'text-white' : 'text-[#202124]';
  const wolfText = isDark ? 'text-[#f28b82]' : 'text-[#c5221f]';
  const seerText = isDark ? 'text-[#8ab4f8]' : 'text-[#1967d2]';
  const bgText = isDark ? 'text-[#81c995]' : 'text-[#137333]';

  const finishIfWon = async (updatedGame: GameRecord): Promise<boolean> => {
    const w = checkWinner(updatedGame.players ?? []);
    if (w) {
      const completed = await completeGameApi(updatedGame.id, w);
      onGameUpdate(completed);
      setWinner(w);
      setStep('game_over');
      return true;
    }
    return false;
  };

  const resolveNightWithoutBodyguard = async (targetId: number | null) => {
    const wolfTarget = players.find((p) => p.id === targetId);
    let updated = game;
    if (wolfTarget) {
      updated = await recordTurnApi(game.id, {
        round,
        phase: 'night',
        actorRole: 'wolf',
        targetPlayerId: wolfTarget.id,
        outcome: `${wolfTarget.name} was eliminated during Night ${round}.`,
        eliminateTarget: true,
      });
      setMorningSummary(`${wolfTarget.name} was eliminated in the night.`);
      setMorningSaved(false);
    } else {
      setMorningSummary('No one died last night.');
      setMorningSaved(true);
    }
    onGameUpdate(updated);
    setSelectedId(null);
    setWolfTargetId(null);
    setSeerInspected(null);
    const ended = await finishIfWon(updated);
    if (!ended) setStep('morning_reveal');
  };

  const handleConfirmWolfKill = async () => {
    if (!selectedId || busy) return;
    setBusy(true);
    try {
      const target = players.find((p) => p.id === selectedId);
      const updated = await recordTurnApi(game.id, {
        round,
        phase: 'night',
        actorRole: 'wolf',
        targetPlayerId: selectedId,
        outcome: `Wolves targeted ${target?.name ?? 'Unknown'}.`,
      });
      onGameUpdate(updated);
      setWolfTargetId(selectedId);
      setSelectedId(null);
      if (!enabledRoles.seer && !enabledRoles.bodyguard) {
        await resolveNightWithoutBodyguard(selectedId);
      } else {
        setStep('wolves_close');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSeerInspect = async () => {
    if (!selectedId || busy) return;
    const target = players.find((p) => p.id === selectedId) ?? null;
    if (!target) return;
    setBusy(true);
    try {
      const isWolf = target.role === 'wolf';
      const updated = await recordTurnApi(game.id, {
        round,
        phase: 'night',
        actorRole: 'seer',
        targetPlayerId: target.id,
        outcome: `Seer inspected ${target.name} (${isWolf ? 'Wolf' : 'Villager'}).`,
      });
      onGameUpdate(updated);
      setSeerInspected(target);
    } finally {
      setBusy(false);
    }
  };

  const handleBodyguardSave = async () => {
    if (!selectedId || busy) return;
    setBusy(true);
    try {
      const protectedPlayer = players.find((p) => p.id === selectedId);
      const wolfTarget = players.find((p) => p.id === wolfTargetId);
      const saved = wolfTargetId !== null && selectedId === wolfTargetId;

      let updated = await recordTurnApi(game.id, {
        round,
        phase: 'night',
        actorRole: 'bodyguard',
        targetPlayerId: selectedId,
        outcome: saved
          ? `Bodyguard protected ${protectedPlayer?.name} — SAVED!`
          : `Bodyguard protected ${protectedPlayer?.name}.`,
      });

      if (!saved && wolfTarget) {
        updated = await recordTurnApi(game.id, {
          round,
          phase: 'night',
          actorRole: 'wolf',
          targetPlayerId: wolfTarget.id,
          outcome: `${wolfTarget.name} was eliminated during Night ${round}.`,
          eliminateTarget: true,
        });
        setMorningSummary(`${wolfTarget.name} was eliminated in the night.`);
        setMorningSaved(false);
      } else {
        setMorningSummary('No one died last night! Saved by the Bodyguard.');
        setMorningSaved(true);
      }

      onGameUpdate(updated);
      setSelectedId(null);
      setWolfTargetId(null);
      setSeerInspected(null);

      const ended = await finishIfWon(updated);
      if (!ended) setStep('morning_reveal');
    } finally {
      setBusy(false);
    }
  };

  const handleDayVoteEliminate = async (skip = false) => {
    if (busy) return;
    if (!skip && !selectedId) return;
    setBusy(true);
    try {
      const target = skip ? null : players.find((p) => p.id === selectedId);
      const updated = await recordTurnApi(game.id, {
        round,
        phase: 'day',
        actorRole: 'village',
        targetPlayerId: target?.id ?? null,
        outcome: target
          ? `Village voted to eliminate ${target.name} (${getRoleDisplay(target.role, customChars).name}).`
          : `Village skipped the vote on Day ${round}.`,
        eliminateTarget: Boolean(target),
      });
      onGameUpdate(updated);
      setSelectedId(null);

      const ended = await finishIfWon(updated);
      if (!ended) {
        if (target) {
          setDayResultSummary(
            `${target.name} was voted out (${target.role === 'wolf' ? 'Wolf' : 'Villager'}).`
          );
          setDayResultEliminated(true);
        } else {
          setDayResultSummary('No one was eliminated today.');
          setDayResultEliminated(false);
        }
        setStep('day_result');
      }
    } finally {
      setBusy(false);
    }
  };

  const renderPlayerButtons = (
    accent: 'red' | 'blue' | 'green',
    candidates: Player[] = alivePlayers
  ) => {
    const selectedStyle = {
      red: isDark
        ? 'border-[#f28b82] bg-[#f28b82]/20 text-white'
        : 'border-[#d93025] bg-[#fce8e6] text-[#c5221f]',
      blue: isDark
        ? 'border-[#8ab4f8] bg-[#8ab4f8]/20 text-white'
        : 'border-[#1a73e8] bg-[#e8f0fe] text-[#1967d2]',
      green: isDark
        ? 'border-[#81c995] bg-[#81c995]/20 text-white'
        : 'border-[#188038] bg-[#e6f4ea] text-[#137333]',
    }[accent];

    return (
      <div className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">
        {candidates.map((p) => {
          const isSelected = selectedId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`flex items-center justify-center rounded-2xl border px-4 py-4 text-base font-semibold transition active:scale-[0.98] ${
                isSelected
                  ? selectedStyle
                  : isDark
                    ? 'border-white/10 bg-white/5 text-[#e8eaed] hover:bg-white/10'
                    : 'border-[#dadce0] bg-white text-[#202124] hover:bg-[#f1f3f4]'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>
    );
  };

  const statusLabel =
    step === 'role_reveal'
      ? 'Role Reveal'
      : step === 'game_over'
        ? 'Game Over'
        : `${isNight ? 'Night' : 'Day'} ${round}`;

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center px-6 py-8 transition-colors duration-300 ${
        isDark
          ? 'bg-[#18191c] text-[#e8eaed]'
          : 'bg-[#f8f9fa] text-[#202124]'
      }`}
    >
      <div className="flex w-full max-w-3xl flex-col items-center justify-center gap-6 text-center">
        {/* Status Line */}
        <div
          className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-widest ${mutedText}`}
        >
          {isNight ? (
            <Moon className="h-3.5 w-3.5 text-[#8ab4f8]" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-[#f9ab00]" />
          )}
          <span>{statusLabel}</span>
          <span>•</span>
          <span>
            {alivePlayers.length} / {players.length} Alive
          </span>
        </div>

        {/* 1. ROLE REVEAL */}
        {step === 'role_reveal' && players[revealIdx] && (
          <div className="flex flex-col items-center gap-6">
            <span className={`text-xs font-medium ${seerText}`}>
              Player {revealIdx + 1} of {players.length}
            </span>
            <h2 className={`text-4xl font-bold sm:text-5xl ${headingText}`}>
              Pass screen to {players[revealIdx].name}
            </h2>

            {!roleVisible ? (
              <button
                type="button"
                onClick={() => setRoleVisible(true)}
                className="mt-2 flex items-center gap-2.5 rounded-full bg-[#1a73e8] px-9 py-4 text-base font-bold text-white hover:bg-[#1557b0] active:scale-95 transition"
              >
                <Eye className="h-5 w-5" />
                Tap to Reveal Role
              </button>
            ) : (
              <div className="flex flex-col items-center gap-6">
                <div className="py-2">
                  <div className="text-6xl">
                    {getRoleDisplay(players[revealIdx].role, customChars).emoji}
                  </div>
                  <p className={`mt-3 text-4xl font-bold ${headingText}`}>
                    {getRoleDisplay(players[revealIdx].role, customChars).name}
                  </p>
                  <p className={`mt-2 max-w-md text-sm ${mutedText}`}>
                    {getRoleDisplay(players[revealIdx].role, customChars).description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRoleVisible(false);
                    if (revealIdx + 1 < players.length) {
                      setRevealIdx((i) => i + 1);
                    } else {
                      setStep('night_intro');
                    }
                  }}
                  className="flex items-center gap-2 rounded-full bg-[#1a73e8] px-9 py-3.5 text-base font-bold text-white hover:bg-[#1557b0] active:scale-95 transition"
                >
                  <EyeOff className="h-5 w-5" />
                  Hide &amp;{' '}
                  {revealIdx + 1 < players.length
                    ? 'Next Player'
                    : 'Start Night 1'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. NIGHT INTRO */}
        {step === 'night_intro' && (
          <div className="flex flex-col items-center gap-5">
            <Moon className="h-14 w-14 text-[#8ab4f8]" />
            <h2 className={`text-4xl font-bold sm:text-5xl ${headingText}`}>
              Night {round} Falls
            </h2>
            <p className={`max-w-md ${mutedText}`}>
              Everyone, close your eyes. Each role will take their turn one by
              one.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setStep('wolves_turn');
              }}
              className="mt-2 flex items-center gap-2.5 rounded-full bg-[#d93025] px-9 py-4 text-lg font-bold text-white hover:bg-[#b3261e] active:scale-95 transition"
            >
              <span>🐺</span>
              Wolves, Open Eyes
            </button>
          </div>
        )}

        {/* 3. WOLVES TURN */}
        {step === 'wolves_turn' && (
          <>
            <TimerBar
              durationSeconds={game.night_timer_seconds}
              timerKey={`night-${round}-wolves`}
              isNight={isDark}
              externalPaused={gamePaused}
            />
            <div>
              <h2 className={`text-3xl font-bold ${wolfText}`}>
                🐺 Wolves’ Turn
              </h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                Select one villager to eliminate tonight.
              </p>
            </div>
            {renderPlayerButtons(
              'red',
              alivePlayers.filter((p) => p.role !== 'wolf')
            )}
            <button
              type="button"
              disabled={!selectedId || busy}
              onClick={handleConfirmWolfKill}
              className="flex items-center gap-2 rounded-full bg-[#d93025] px-9 py-3.5 text-base font-bold text-white hover:bg-[#b3261e] active:scale-95 disabled:opacity-40 transition"
            >
              <Check className="h-5 w-5" />
              Confirm Target &amp; Close Eyes
            </button>
          </>
        )}

        {/* 4. WOLVES CLOSE */}
        {step === 'wolves_close' && (
          <div className="flex flex-col items-center gap-5">
            <EyeOff className={`h-14 w-14 ${mutedText}`} />
            <h2 className={`text-4xl font-bold ${headingText}`}>
              Wolves, Close Your Eyes
            </h2>
            <p className={mutedText}>
              Next up: {enabledRoles.seer ? 'Seer' : 'Bodyguard'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setSeerInspected(null);
                setStep(enabledRoles.seer ? 'seer_turn' : 'bodyguard_turn');
              }}
              className={`mt-2 flex items-center gap-2.5 rounded-full px-9 py-4 text-lg font-bold text-white active:scale-95 transition ${
                enabledRoles.seer
                  ? 'bg-[#1a73e8] hover:bg-[#1557b0]'
                  : 'bg-[#188038] hover:bg-[#137333]'
              }`}
            >
              <span>{enabledRoles.seer ? '🔮' : '🛡️'}</span>
              {enabledRoles.seer ? 'Seer' : 'Bodyguard'}, Open Eyes
            </button>
          </div>
        )}

        {/* 5. SEER TURN */}
        {step === 'seer_turn' && (
          <>
            <TimerBar
              durationSeconds={game.night_timer_seconds}
              timerKey={`night-${round}-seer`}
              isNight={isDark}
              externalPaused={gamePaused}
            />
            <div>
              <h2 className={`text-3xl font-bold ${seerText}`}>
                🔮 Seer’s Turn
              </h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                {seerInspected
                  ? 'Inspection Result'
                  : 'Choose one player to inspect.'}
              </p>
            </div>

            {seerInspected ? (
              <div className="flex flex-col items-center gap-6">
                <div>
                  <p className={`text-lg ${mutedText}`}>
                    {seerInspected.name} is a
                  </p>
                  <p
                    className={`mt-1 text-5xl font-bold ${
                      seerInspected.role === 'wolf' ? wolfText : bgText
                    }`}
                  >
                    {seerInspected.role === 'wolf' ? '🐺 Wolf' : '🏡 Villager'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setStep('seer_close');
                  }}
                  className="flex items-center gap-2 rounded-full bg-[#1a73e8] px-9 py-3.5 text-base font-bold text-white hover:bg-[#1557b0] active:scale-95 transition"
                >
                  <EyeOff className="h-5 w-5" />
                  Done — Close Eyes
                </button>
              </div>
            ) : (
              <>
                {renderPlayerButtons(
                  'blue',
                  alivePlayers.filter((p) => p.role !== 'seer')
                )}
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={!selectedId || busy}
                    onClick={handleSeerInspect}
                    className="flex items-center gap-2 rounded-full bg-[#1a73e8] px-9 py-3.5 text-base font-bold text-white hover:bg-[#1557b0] active:scale-95 disabled:opacity-40 transition"
                  >
                    <Eye className="h-5 w-5" />
                    Inspect Player
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      setStep('seer_close');
                    }}
                    className={`rounded-full px-6 py-3.5 text-sm font-semibold ${mutedText} hover:opacity-100`}
                  >
                    Skip
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* 6. SEER CLOSE */}
        {step === 'seer_close' && (
          <div className="flex flex-col items-center gap-5">
            <EyeOff className={`h-14 w-14 ${mutedText}`} />
            <h2 className={`text-4xl font-bold ${headingText}`}>
              Seer, Close Your Eyes
            </h2>
            <p className={mutedText}>
              {enabledRoles.bodyguard
                ? 'Next up: Bodyguard'
                : 'Night is ending.'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setSelectedId(null);
                if (enabledRoles.bodyguard) {
                  setStep('bodyguard_turn');
                } else {
                  setBusy(true);
                  try {
                    await resolveNightWithoutBodyguard(wolfTargetId);
                  } finally {
                    setBusy(false);
                  }
                }
              }}
              className="mt-2 flex items-center gap-2.5 rounded-full bg-[#188038] px-9 py-4 text-lg font-bold text-white hover:bg-[#137333] active:scale-95 transition"
            >
              <span>{enabledRoles.bodyguard ? '🛡️' : '☀️'}</span>
              {enabledRoles.bodyguard
                ? 'Bodyguard, Open Eyes'
                : 'End Night & Wake Village'}
            </button>
          </div>
        )}

        {/* 7. BODYGUARD TURN */}
        {step === 'bodyguard_turn' && (
          <>
            <TimerBar
              durationSeconds={game.night_timer_seconds}
              timerKey={`night-${round}-bodyguard`}
              isNight={isDark}
              externalPaused={gamePaused}
            />
            <div>
              <h2 className={`text-3xl font-bold ${bgText}`}>
                🛡️ Bodyguard’s Turn
              </h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                Select one player to protect tonight (including yourself).
              </p>
            </div>
            {renderPlayerButtons('green', alivePlayers)}
            <button
              type="button"
              disabled={!selectedId || busy}
              onClick={handleBodyguardSave}
              className="flex items-center gap-2 rounded-full bg-[#188038] px-9 py-3.5 text-base font-bold text-white hover:bg-[#137333] active:scale-95 disabled:opacity-40 transition"
            >
              <Shield className="h-5 w-5" />
              Protect Player &amp; End Night
            </button>
          </>
        )}

        {/* 8. MORNING REVEAL */}
        {step === 'morning_reveal' && (
          <div className="flex flex-col items-center gap-5">
            <Sun className="h-14 w-14 text-[#f9ab00]" />
            <h2 className={`text-4xl font-bold sm:text-5xl ${headingText}`}>
              Day {round} — Morning
            </h2>
            <p
              className={`max-w-lg text-xl font-semibold ${
                morningSaved ? bgText : wolfText
              }`}
            >
              {morningSummary}
            </p>
            {deadPlayers.length > 0 && (
              <p className={`text-xs ${mutedText}`}>
                Eliminated so far: {deadPlayers.map((p) => p.name).join(', ')}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setStep('day_vote');
              }}
              className="mt-2 rounded-full bg-[#1a73e8] px-9 py-4 text-base font-semibold text-white hover:bg-[#1557b0] active:scale-95 transition"
            >
              Start Day Discussion &amp; Vote
            </button>
          </div>
        )}

        {/* 9. DAY VOTE */}
        {step === 'day_vote' && (
          <>
            <TimerBar
              durationSeconds={game.day_timer_seconds}
              timerKey={`day-${round}-vote`}
              isNight={isDark}
              externalPaused={gamePaused}
            />
            <div>
              <h2 className={`text-3xl font-bold ${headingText}`}>
                Day {round} Vote
              </h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                Discuss and select a player to eliminate, or skip the vote.
              </p>
            </div>
            {renderPlayerButtons('blue', alivePlayers)}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={!selectedId || busy}
                onClick={() => handleDayVoteEliminate(false)}
                className="flex items-center gap-2 rounded-full bg-[#1a73e8] px-9 py-3.5 text-base font-semibold text-white hover:bg-[#1557b0] active:scale-95 disabled:opacity-40 transition"
              >
                <Check className="h-5 w-5" />
                Eliminate Selected
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDayVoteEliminate(true)}
                className={`rounded-full px-6 py-3.5 text-sm font-semibold ${mutedText} hover:opacity-100 transition`}
              >
                Skip Vote → Next Night
              </button>
            </div>
          </>
        )}

        {/* 9b. DAY VOTE RESULT */}
        {step === 'day_result' && (
          <div className="flex flex-col items-center gap-5">
            <Sun className="h-14 w-14 text-[#f9ab00]" />
            <h2 className={`text-4xl font-bold ${headingText}`}>
              Day {round} Result
            </h2>
            <p
              className={`max-w-lg text-xl font-semibold ${
                dayResultEliminated ? wolfText : mutedText
              }`}
            >
              {dayResultSummary}
            </p>
            <button
              type="button"
              onClick={() => {
                setRound((r) => r + 1);
                setStep('night_intro');
              }}
              className="mt-2 rounded-full bg-[#1a73e8] px-9 py-4 text-base font-semibold text-white hover:bg-[#1557b0] active:scale-95 transition"
            >
              Begin Night {round + 1}
            </button>
          </div>
        )}

        {/* 10. GAME OVER */}
        {step === 'game_over' && (
          <div className="flex w-full max-w-xl flex-col items-center gap-6">
            <Trophy
              className={`h-16 w-16 ${winner === 'wolves' ? wolfText : bgText}`}
            />
            <h2 className={`text-5xl font-bold ${headingText}`}>
              {winner === 'wolves' ? '🐺 Wolves Win!' : '🏡 Villagers Win!'}
            </h2>
            <div className="grid w-full gap-6 sm:grid-cols-2 text-left">
              <div>
                <p
                  className={`mb-2 text-xs font-semibold uppercase tracking-wider ${wolfText}`}
                >
                  🐺 Wolves
                </p>
                <div
                  className={`divide-y border-y ${
                    isDark
                      ? 'divide-white/10 border-white/10'
                      : 'divide-[#e8eaed] border-[#e8eaed]'
                  }`}
                >
                  {players
                    .filter((p) => p.role === 'wolf')
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <span
                          className={
                            p.is_alive
                              ? 'font-semibold'
                              : 'opacity-45 line-through'
                          }
                        >
                          {p.name}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
              <div>
                <p
                  className={`mb-2 text-xs font-semibold uppercase tracking-wider ${bgText}`}
                >
                  🏡 Villagers
                </p>
                <div
                  className={`divide-y border-y ${
                    isDark
                      ? 'divide-white/10 border-white/10'
                      : 'divide-[#e8eaed] border-[#e8eaed]'
                  }`}
                >
                  {players
                    .filter((p) => p.role !== 'wolf')
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <span
                          className={
                            p.is_alive
                              ? 'font-semibold'
                              : 'opacity-45 line-through'
                          }
                        >
                          {p.name}
                        </span>
                        {p.role !== 'villager' && (
                          <span className={`text-xs ${mutedText}`}>
                            {getRoleDisplay(p.role, customChars).emoji}{' '}
                            {getRoleDisplay(p.role, customChars).name}
                          </span>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onNewGame}
              className="mt-2 flex items-center gap-2 rounded-full bg-[#1a73e8] px-9 py-3.5 text-base font-semibold text-white hover:bg-[#1557b0] active:scale-95 transition"
            >
              <RotateCcw className="h-5 w-5" />
              Start New Game
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
