import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pause, Volume2, VolumeX } from 'lucide-react';
import { useGame } from '../../store/GameContext.js';
import { resolveFocusTask } from '../../domain/focusTask.js';
import { formatTaskTime, getElapsedTaskSeconds } from '../../domain/taskWorkflow.js';
import { ActiveTaskState } from '../../store/types.js';

type TransitionPhase =
  | 'idle'
  | 'open-cover'
  | 'open-uncover'
  | 'close-cover'
  | 'close-uncover';

interface GridSpec {
  cols: number;
  rows: number;
  squareSize: number;
  total: number;
  coverOrder: number[];
  uncoverOrder: number[];
}

interface SessionSnapshot {
  key: string;
  title: string;
  active: ActiveTaskState;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function computeSquareGrid(vw: number, vh: number): { cols: number; rows: number; squareSize: number; total: number } {
  const safeW = Math.max(320, vw);
  const safeH = Math.max(320, vh);
  const targetSize = safeW < 480 ? 68 : safeW < 1024 ? 74 : 80;
  let cols = Math.max(1, Math.round(safeW / targetSize));
  let cellSize = safeW / cols;

  if (cellSize > 85) {
    cols = Math.ceil(safeW / 85);
    cellSize = safeW / cols;
  } else if (cellSize < 60 && safeW >= 120) {
    cols = Math.max(1, Math.floor(safeW / 60));
    cellSize = safeW / cols;
  }

  const squareSize = Math.ceil(cellSize);
  const rows = Math.max(1, Math.ceil(safeH / squareSize));
  return { cols, rows, squareSize, total: cols * rows };
}

function createShuffledRanks(total: number, avoid?: number[]): number[] {
  const arr = Array.from({ length: total }, (_, i) => i);
  const shuffle = (list: number[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
  };
  shuffle(arr);
  if (avoid && total > 1 && arr.every((v, idx) => v === avoid[idx])) {
    shuffle(arr);
    if (arr.every((v, idx) => v === avoid[idx])) {
      const tmp = arr[0];
      arr[0] = arr[1];
      arr[1] = tmp;
    }
  }
  return arr;
}

function buildGridSpec(): GridSpec {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 375;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 667;
  const { cols, rows, squareSize, total } = computeSquareGrid(vw, vh);
  const coverOrder = createShuffledRanks(total);
  const uncoverOrder = createShuffledRanks(total, coverOrder);
  return { cols, rows, squareSize, total, coverOrder, uncoverOrder };
}

export const FocusMode: React.FC = () => {
  const { state, dispatch, focusTaskId, focusAudioRef, closeFocus } = useGame();
  const active = focusTaskId ? state.activeTasks[focusTaskId] : undefined;
  const task = focusTaskId ? resolveFocusTask(state, focusTaskId) : null;
  const isOpen = Boolean(active && !active.isPaused && task && focusTaskId);

  const [phase, setPhase] = useState<TransitionPhase>('idle');
  const [showSession, setShowSession] = useState(false);
  const [gridSpec, setGridSpec] = useState<GridSpec>(() => buildGridSpec());
  const [reducedMode, setReducedMode] = useState(false);
  const [reducedOpacity, setReducedOpacity] = useState(0);

  const snapshotRef = useRef<SessionSnapshot | null>(null);
  if (isOpen && task && active && focusTaskId) {
    snapshotRef.current = {
      key: `${focusTaskId}:${active.startedAt}`,
      title: task.title,
      active,
    };
  }

  const prevIsOpenRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const pendingCloseActionRef = useRef<(() => void) | null>(null);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const animateReducedVeil = useCallback((from: number, to: number, durationMs: number) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const start = performance.now();
    setReducedOpacity(from);
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setReducedOpacity(from + (to - from) * progress);
      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    const element = focusAudioRef.current;
    if (!isOpen && element) {
      element.pause();
      try {
        element.currentTime = 0;
      } catch {}
    }
  }, [isOpen, focusAudioRef]);

  useEffect(() => {
    if (focusTaskId && !isOpen) {
      closeFocus();
    }
  }, [focusTaskId, isOpen, closeFocus]);

  useEffect(() => () => {
    clearScheduled();
    const element = focusAudioRef.current;
    if (element) {
      element.pause();
      try {
        element.currentTime = 0;
      } catch {}
    }
  }, [focusAudioRef, clearScheduled]);

  // Trigger opening transition when isOpen flips from false -> true
  useEffect(() => {
    const wasOpen = prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (!wasOpen && isOpen) {
      clearScheduled();
      pendingCloseActionRef.current = null;
      const reduced = prefersReducedMotion();
      setReducedMode(reduced);

      if (reduced) {
        setShowSession(false);
        setPhase('open-cover');
        animateReducedVeil(0, 1, 150);

        const t1 = window.setTimeout(() => {
          setShowSession(true);
          setPhase('open-uncover');
          animateReducedVeil(1, 0, 150);

          const t2 = window.setTimeout(() => {
            setPhase('idle');
            setReducedOpacity(0);
          }, 150);
          timersRef.current.push(t2);
        }, 150);
        timersRef.current.push(t1);
      } else {
        setGridSpec(buildGridSpec());
        setShowSession(false);
        setPhase('open-cover');

        // Step 1: tiles appear & scale 0->1.05 (350ms each, spread across 0.7s total)
        const t1 = window.setTimeout(() => {
          setShowSession(true);
          setPhase('open-uncover');

          // Step 2: tiles disappear in a new random order over 0.6s
          const t2 = window.setTimeout(() => {
            setPhase('idle');
          }, 600);
          timersRef.current.push(t2);
        }, 700);
        timersRef.current.push(t1);
      }
      return;
    }

    // If closed externally (e.g. RESET_DATA), hide session immediately if not in closing sequence
    if (wasOpen && !isOpen && phase !== 'close-cover' && phase !== 'close-uncover') {
      clearScheduled();
      setShowSession(false);
      setPhase('idle');
      setReducedOpacity(0);
    }
  }, [isOpen, phase, clearScheduled, animateReducedVeil]);

  const requestCloseWithTransition = useCallback(
    (actionAfterCover: () => void) => {
      if (phase === 'close-cover' || phase === 'close-uncover') return;
      clearScheduled();
      pendingCloseActionRef.current = actionAfterCover;
      const reduced = prefersReducedMotion();
      setReducedMode(reduced);

      if (reduced) {
        setPhase('close-cover');
        animateReducedVeil(0, 1, 150);

        const t1 = window.setTimeout(() => {
          const fn = pendingCloseActionRef.current;
          pendingCloseActionRef.current = null;
          setShowSession(false);
          fn?.();
          setPhase('close-uncover');
          animateReducedVeil(1, 0, 150);

          const t2 = window.setTimeout(() => {
            setPhase('idle');
            setReducedOpacity(0);
          }, 150);
          timersRef.current.push(t2);
        }, 150);
        timersRef.current.push(t1);
      } else {
        setGridSpec(buildGridSpec());
        setPhase('close-cover');

        // Close Step 1: black squares cover screen in 0.45s
        const t1 = window.setTimeout(() => {
          const fn = pendingCloseActionRef.current;
          pendingCloseActionRef.current = null;
          setShowSession(false);
          fn?.();
          setPhase('close-uncover');

          // Close Step 2: black squares disappear randomly in 0.45s
          const t2 = window.setTimeout(() => {
            setPhase('idle');
          }, 450);
          timersRef.current.push(t2);
        }, 450);
        timersRef.current.push(t1);
      }
    },
    [phase, clearScheduled, animateReducedVeil]
  );

  const sessionData =
    isOpen && task && active && focusTaskId
      ? { key: `${focusTaskId}:${active.startedAt}`, title: task.title, active }
      : snapshotRef.current;

  const isClosing = phase === 'close-cover';

  return (
    <>
      <audio ref={focusAudioRef} src="/assets/focus/ambient.m4a" loop preload="none" aria-hidden="true" />
      {showSession && sessionData ? (
        <FocusSession
          key={sessionData.key}
          title={sessionData.title}
          active={sessionData.active}
          musicRef={focusAudioRef}
          isClosing={isClosing}
          onComplete={() => {
            if (!task) return;
            const completeAction = task.complete;
            requestCloseWithTransition(() => {
              dispatch(completeAction);
              closeFocus();
            });
          }}
          onPause={() => {
            if (!focusTaskId) return;
            const targetId = focusTaskId;
            requestCloseWithTransition(() => {
              dispatch({ type: 'PAUSE_TASK', payload: { questId: targetId } });
              closeFocus();
            });
          }}
        />
      ) : null}
      {phase !== 'idle' && (
        <FocusTransitionOverlay
          phase={phase}
          gridSpec={gridSpec}
          reducedMode={reducedMode}
          reducedOpacity={reducedOpacity}
        />
      )}
    </>
  );
};

function FocusTransitionOverlay({
  phase,
  gridSpec,
  reducedMode,
  reducedOpacity,
}: {
  phase: Exclude<TransitionPhase, 'idle'>;
  gridSpec: GridSpec;
  reducedMode: boolean;
  reducedOpacity: number;
}) {
  const isCovering = phase === 'open-cover' || phase === 'close-cover';
  const isOpenSequence = phase === 'open-cover' || phase === 'open-uncover';
  const tileDuration = isCovering
    ? isOpenSequence
      ? 350
      : 225
    : isOpenSequence
    ? 250
    : 225;
  const staggerSpan = isCovering
    ? isOpenSequence
      ? 350
      : 225
    : isOpenSequence
    ? 350
    : 225;
  const order = isCovering ? gridSpec.coverOrder : gridSpec.uncoverOrder;
  const denom = Math.max(1, gridSpec.total - 1);

  const tiles = useMemo(
    () =>
      Array.from({ length: gridSpec.total }, (_, idx) => {
        const rank = order[idx] ?? idx;
        const delay = Math.round((rank / denom) * staggerSpan);
        return (
          <div
            key={idx}
            className={`focus-grid-tile ${isCovering ? 'tile-in' : 'tile-out'}`}
            style={{
              animationDuration: `${tileDuration}ms`,
              animationDelay: `${delay}ms`,
            }}
          />
        );
      }),
    [gridSpec.total, order, denom, staggerSpan, tileDuration, isCovering]
  );

  if (reducedMode) {
    return createPortal(
      <div
        className="focus-reduced-veil"
        aria-hidden="true"
        style={{
          opacity: reducedOpacity,
          pointerEvents: isCovering ? 'auto' : 'none',
        }}
      />,
      document.body
    );
  }

  return createPortal(
    <div
      key={phase}
      className={`focus-grid-transition ${isCovering ? 'is-covering' : 'is-uncovering'}`}
      aria-hidden="true"
      style={{
        gridTemplateColumns: `repeat(${gridSpec.cols}, minmax(0, 1fr))`,
        gridAutoRows: `${gridSpec.squareSize}px`,
        pointerEvents: isCovering ? 'auto' : 'none',
      }}
    >
      {tiles}
    </div>,
    document.body
  );
}

function FocusSession({
  title,
  active,
  musicRef,
  isClosing = false,
  onComplete,
  onPause,
}: {
  title: string;
  active: ActiveTaskState;
  musicRef: React.RefObject<HTMLAudioElement | null>;
  isClosing?: boolean;
  onComplete: () => void;
  onPause: () => void;
}) {
  const [elapsed, setElapsed] = useState(() => getElapsedTaskSeconds(active));
  const [muted, setMuted] = useState(() => (musicRef.current ? musicRef.current.muted : false));
  const dialog = useRef<HTMLDivElement>(null);
  const pauseRef = useRef(onPause);
  pauseRef.current = onPause;

  useEffect(() => {
    if (isClosing) return;
    const tick = () => setElapsed(getElapsedTaskSeconds(active));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [active, isClosing]);

  useEffect(() => {
    const element = musicRef.current;
    if (!element) return;
    const onVolumeChange = () => setMuted(element.muted);
    element.addEventListener('volumechange', onVolumeChange);
    element.muted = false;
    setMuted(false);
    if (element.paused) {
      void element.play().catch(() => {
        element.muted = true;
        setMuted(true);
      });
    }
    return () => {
      element.removeEventListener('volumechange', onVolumeChange);
    };
  }, [musicRef]);

  useEffect(() => {
    const shell = document.querySelector<HTMLElement>('.app-shell');
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    const wasInert = shell?.inert ?? false;
    if (shell) {
      shell.inert = true;
      shell.classList.add('focus-background');
    }
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        pauseRef.current();
      }
      if (event.key === 'Tab') {
        const buttons = Array.from(
          dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || []
        );
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = oldOverflow;
      if (shell) {
        shell.inert = wasInert;
        shell.classList.remove('focus-background');
      }
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  const toggleSound = () => {
    const next = !muted;
    const element = musicRef.current;
    if (element) {
      element.muted = next;
      if (!next) {
        void element.play().catch(() => {
          element.muted = true;
          setMuted(true);
        });
      }
    }
    setMuted(next);
  };

  return createPortal(
    <div className="focus-overlay">
      <div
        ref={dialog}
        className="focus-session"
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-task-title"
        tabIndex={-1}
      >
        <video
          className="focus-video"
          src="/assets/focus/study.mp4"
          poster="/assets/focus/study-poster.jpg"
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
        />
        <div className="focus-video-shade" />
        <button
          type="button"
          className="focus-sound"
          onClick={toggleSound}
          disabled={isClosing}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          aria-pressed={!muted}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <div className="focus-stage">
          <div className="focus-content">
            <div className="focus-live" aria-hidden="true">
              <span /> TẬP TRUNG
            </div>
            <h1 id="focus-task-title">{title}</h1>
            <div className="focus-clock" role="timer" aria-label="Thời gian tập trung">
              {formatTaskTime(elapsed)}
            </div>
            <div className="focus-actions">
              <button type="button" className="focus-complete" onClick={onComplete} disabled={isClosing}>
                <Check size={19} />
                Hoàn thành
              </button>
              <button type="button" className="focus-pause" onClick={onPause} disabled={isClosing}>
                <Pause size={17} />
                Thoát / Tạm dừng
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
