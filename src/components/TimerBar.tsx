import { useEffect, useState } from 'react';
import { Pause, Play, Plus, RotateCcw } from 'lucide-react';

interface TimerBarProps {
  durationSeconds: number;
  timerKey: string;
  isNight: boolean;
  externalPaused?: boolean;
  onExpire?: () => void;
}

export function TimerBar({
  durationSeconds,
  timerKey,
  isNight,
  externalPaused = false,
  onExpire,
}: TimerBarProps) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const [totalSeconds, setTotalSeconds] = useState(durationSeconds);
  const [paused, setPaused] = useState(false);

  const isPaused = paused || externalPaused;

  useEffect(() => {
    setSecondsLeft(durationSeconds);
    setTotalSeconds(durationSeconds);
    setPaused(false);
  }, [timerKey, durationSeconds]);

  useEffect(() => {
    if (isPaused || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          onExpire?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPaused, secondsLeft, onExpire]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${mins}:${secs.toString().padStart(2, '0')}`;
  const pct =
    totalSeconds > 0 ? Math.max(0, (secondsLeft / totalSeconds) * 100) : 0;
  const isUrgent = secondsLeft <= 10 && secondsLeft > 0;
  const isDone = secondsLeft === 0;

  return (
    <div className="w-full max-w-xl px-2">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`font-mono text-3xl font-bold tracking-tight tabular-nums ${
              isUrgent || isDone
                ? isNight
                  ? 'text-[#f28b82] animate-pulse'
                  : 'text-[#d93025] animate-pulse'
                : isNight
                  ? 'text-white'
                  : 'text-[#202124]'
            }`}
          >
            {formatted}
          </span>
          {isDone && (
            <span className="text-xs font-semibold uppercase tracking-wider text-[#d93025]">
              Time Up
            </span>
          )}
          {isPaused && !isDone && (
            <span className="text-xs font-semibold uppercase tracking-wider text-[#f9ab00]">
              Paused
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              isNight
                ? 'text-[#bdc1c6] hover:bg-white/10 hover:text-white'
                : 'text-[#5f6368] hover:bg-black/5 hover:text-[#202124]'
            }`}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSecondsLeft((s) => s + 15);
              setTotalSeconds((t) => Math.max(t, secondsLeft + 15));
            }}
            className={`flex items-center gap-0.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              isNight
                ? 'text-[#bdc1c6] hover:bg-white/10 hover:text-white'
                : 'text-[#5f6368] hover:bg-black/5 hover:text-[#202124]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            15s
          </button>
          <button
            type="button"
            onClick={() => {
              setSecondsLeft(durationSeconds);
              setTotalSeconds(durationSeconds);
              setPaused(false);
            }}
            title="Reset timer"
            className={`rounded-full p-1.5 transition ${
              isNight
                ? 'text-[#bdc1c6] hover:bg-white/10 hover:text-white'
                : 'text-[#5f6368] hover:bg-black/5 hover:text-[#202124]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className={`mt-2 h-1 w-full overflow-hidden rounded-full ${
          isNight ? 'bg-white/10' : 'bg-black/10'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${
            isUrgent || isDone
              ? 'bg-[#d93025]'
              : isNight
                ? 'bg-[#8ab4f8]'
                : 'bg-[#1a73e8]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
