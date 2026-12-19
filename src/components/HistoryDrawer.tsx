import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Moon, Sun, Trash2, X } from 'lucide-react';
import { deleteGameApi, fetchGame, fetchGames } from '../api';
import type { GameRecord } from '../types';

interface HistoryDrawerProps {
  open: boolean;
  darkMode: boolean;
  onClose: () => void;
}

export function HistoryDrawer({ open, darkMode, onClose }: HistoryDrawerProps) {
  const [games, setGames] = useState<GameRecord[]>([]);
  const [selected, setSelected] = useState<GameRecord | null>(null);
  const [loading, setLoading] = useState(false);

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await fetchGames();
      setGames(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setSelected(null);
      loadList();
    }
  }, [open]);

  if (!open) return null;

  const openDetails = async (id: number) => {
    const full = await fetchGame(id);
    setSelected(full);
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteGameApi(id);
    if (selected?.id === id) setSelected(null);
    loadList();
  };

  const mutedText = darkMode ? 'text-[#9aa0a6]' : 'text-[#5f6368]';
  const divider = darkMode
    ? 'divide-white/10 border-white/10'
    : 'divide-[#f1f3f4] border-[#f1f3f4]';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <div
        className={`flex h-full w-full max-w-md flex-col border-l shadow-xl transition-colors ${
          darkMode
            ? 'border-white/10 bg-[#18191c] text-[#e8eaed]'
            : 'border-[#e8eaed] bg-white text-[#202124]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            darkMode ? 'border-white/10' : 'border-[#e8eaed]'
          }`}
        >
          <div className="flex items-center gap-2">
            {selected && (
              <button
                type="button"
                onClick={() => setSelected(null)}
                className={`rounded-full p-1 ${mutedText} hover:opacity-100`}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="text-base font-semibold">
              {selected ? `Game #${selected.id}` : 'History'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-full p-1.5 ${mutedText} hover:opacity-100`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Flat List Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className={`py-8 text-center text-sm ${mutedText}`}>
              Loading...
            </p>
          ) : selected ? (
            <div className="space-y-6">
              <div className={`flex items-center justify-between text-xs ${mutedText}`}>
                <span>{selected.started_at}</span>
                <span
                  className={`font-semibold uppercase ${
                    selected.winner === 'wolves'
                      ? darkMode
                        ? 'text-[#f28b82]'
                        : 'text-[#d93025]'
                      : selected.winner === 'villagers'
                        ? darkMode
                          ? 'text-[#81c995]'
                          : 'text-[#188038]'
                        : 'text-[#f9ab00]'
                  }`}
                >
                  {selected.winner ? `${selected.winner} won` : 'In progress'}
                </span>
              </div>

              <div>
                <h3
                  className={`mb-2 text-xs font-semibold uppercase tracking-wider ${mutedText}`}
                >
                  Players ({selected.players?.length ?? 0})
                </h3>
                <div className={`divide-y border-y ${divider}`}>
                  {selected.players?.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span
                        className={
                          p.is_alive
                            ? 'font-medium'
                            : 'opacity-45 line-through'
                        }
                      >
                        {p.name}
                      </span>
                      <span className={`text-xs capitalize ${mutedText}`}>
                        {p.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3
                  className={`mb-2 text-xs font-semibold uppercase tracking-wider ${mutedText}`}
                >
                  Turns ({selected.turns?.length ?? 0})
                </h3>
                {selected.turns && selected.turns.length > 0 ? (
                  <div className={`divide-y border-y ${divider}`}>
                    {selected.turns.map((t) => (
                      <div key={t.id} className="flex items-start gap-2.5 py-2.5">
                        {t.phase === 'night' ? (
                          <Moon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${mutedText}`} />
                        ) : (
                          <Sun className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f9ab00]" />
                        )}
                        <div className="text-sm">
                          <p className={`text-xs ${mutedText}`}>
                            R{t.round} • {t.phase}
                          </p>
                          <p>{t.outcome}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${mutedText}`}>No turns recorded.</p>
                )}
              </div>
            </div>
          ) : games.length === 0 ? (
            <p className={`py-12 text-center text-sm ${mutedText}`}>
              No games yet.
            </p>
          ) : (
            <div className={`divide-y ${divider}`}>
              {games.map((g) => (
                <div
                  key={g.id}
                  onClick={() => openDetails(g.id)}
                  className={`group flex cursor-pointer items-center justify-between py-3 -mx-2 px-2 rounded-lg transition ${
                    darkMode ? 'hover:bg-white/5' : 'hover:bg-[#f8f9fa]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold">Game #{g.id}</span>
                      <span
                        className={`text-xs font-medium capitalize ${
                          g.winner === 'wolves'
                            ? darkMode
                              ? 'text-[#f28b82]'
                              : 'text-[#d93025]'
                            : g.winner === 'villagers'
                              ? darkMode
                                ? 'text-[#81c995]'
                                : 'text-[#188038]'
                              : 'text-[#f9ab00]'
                        }`}
                      >
                        {g.winner ? `${g.winner} won` : 'In progress'}
                      </span>
                    </div>
                    <p className={`text-xs ${mutedText}`}>
                      {g.player_count} players • {g.started_at}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => handleDelete(g.id, e)}
                      className={`rounded-full p-1.5 opacity-0 group-hover:opacity-100 hover:text-[#f28b82] transition ${mutedText}`}
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <ChevronRight className={`h-4 w-4 ${mutedText}`} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
