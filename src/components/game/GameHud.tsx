"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { PlayTriangle } from "@/components/game/QuizCta";
import { getRegionConfig } from "@/data/countries";
import { modeLabels } from "@/data/gameModes";
import { features } from "@/config/features";
import { useGameStore } from "@/store/gameStore";
import { formatTime } from "@/utils/formatTime";

const brandIconSrc = "/brand/geomaster-icon-192.png";

type GameHudProps = {
  onOpenLanding: () => void;
  onOpenRegionPanel: () => void;
  regionPanelOpen: boolean;
  /** Explore-mode search field, injected so the HUD stays free of map wiring. */
  exploreSearch?: ReactNode;
  exploreSearchCompact?: ReactNode;
};

function GeoMasterBrand({
  onOpenLanding,
  compact = false,
  iconOnly = false,
  showMode = true,
}: {
  onOpenLanding: () => void;
  compact?: boolean;
  /** Mid-quiz the wordmark is dead weight; the icon still opens the intro. */
  iconOnly?: boolean;
  /** "Explore" is only true while exploring, not during a quiz. */
  showMode?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpenLanding}
      className={`flex shrink-0 items-center gap-2 rounded-xl border border-white/20 bg-[#132a30] text-left transition hover:bg-[#1d3c43] ${
        compact ? "min-h-11 px-2.5" : "min-h-11 px-3"
      }`}
      aria-label="Open GeoMaster intro"
      title="Open GeoMaster intro"
    >
      <span
        className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-cyan-100/18 bg-cyan-200/10 shadow-inner shadow-cyan-950/30 ${
          compact ? "size-7" : "size-8"
        }`}
      >
        <Image
          src={brandIconSrc}
          width={compact ? 28 : 32}
          height={compact ? 28 : 32}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
          priority
        />
      </span>
      <span
        className={
          iconOnly
            ? "hidden"
            : compact
              ? "hidden min-w-0 min-[360px]:block"
              : "min-w-0"
        }
      >
        {/* On a very narrow header the icon carries the brand on its own so the
            search field and quiz action keep usable widths. */}
        <span
          className={`block truncate font-semibold text-white/90 ${
            compact ? "text-sm" : "text-[0.95rem]"
          }`}
        >
          GeoMaster
        </span>
        {!compact && showMode ? (
          <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-cyan-50/58">
            Explore
          </span>
        ) : null}
      </span>
    </button>
  );
}

function HudFeedbackFlash({
  tone,
  sequence,
}: {
  tone: "correct" | "assisted" | "wrong" | "missed" | "complete";
  sequence: number;
}) {
  const toneClass =
    tone === "assisted"
      ? "border-amber-200/34 bg-amber-300/10"
      : tone === "wrong" || tone === "missed"
        ? "border-rose-200/34 bg-rose-300/10"
        : tone === "complete"
          ? "border-cyan-200/34 bg-cyan-300/10"
          : "border-emerald-200/34 bg-emerald-300/10";

  return (
    <motion.span
      key={sequence}
      className={`pointer-events-none absolute inset-0 rounded-2xl border ${toneClass}`}
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: [0, 0.34, 0], scale: [0.985, 1.012, 1] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

export function GameHud({
  onOpenLanding,
  onOpenRegionPanel,
  regionPanelOpen,
  exploreSearch,
  exploreSearchCompact,
}: GameHudProps) {
  const prefersReducedMotion = useReducedMotion();
  const selectedRegion = useGameStore((state) => state.selectedRegion);
  const selectedMode = useGameStore((state) => state.selectedMode);
  const guessedCountryIds = useGameStore((state) => state.guessedCountryIds);
  const countryResults = useGameStore((state) => state.countryResults);
  const total = useGameStore((state) => state.total);
  const remainingSeconds = useGameStore((state) => state.remainingSeconds);
  const gameStatus = useGameStore((state) => state.gameStatus);
  const lastFeedbackEvent = useGameStore((state) => state.lastFeedbackEvent);
  const startQuiz = useGameStore((state) => state.startQuiz);
  const retryQuiz = useGameStore((state) => state.retryQuiz);
  const pauseQuiz = useGameStore((state) => state.pauseQuiz);
  const resumeQuiz = useGameStore((state) => state.resumeQuiz);
  const tick = useGameStore((state) => state.tick);
  const timerMode = useGameStore((state) => state.timerMode);
  const region = getRegionConfig(selectedRegion);
  const customQuizSet = useGameStore((state) => state.customQuizSet);
  // A focused practice or daily run names itself rather than its host region.
  const quizLabel = customQuizSet?.label ?? region.label;
  const modeBResults = Object.values(countryResults);
  const perfectCount = modeBResults.filter(
    (result) => result.status === "correct",
  ).length;
  const assistedCount = modeBResults.filter(
    (result) => result.status === "assisted",
  ).length;
  const missedCount = modeBResults.filter(
    (result) => result.status === "missed",
  ).length;
  const isTargetQueueMode =
    selectedMode === "identify-shaded" ||
    selectedMode === "click-country" ||
    selectedMode === "capital-challenge";
  const identifiedCount = isTargetQueueMode
    ? perfectCount + assistedCount
    : guessedCountryIds.length;
  const progressCount = isTargetQueueMode
    ? modeBResults.length
    : guessedCountryIds.length;
  const progress = total === 0 ? 0 : progressCount / total;
  const isIdle = gameStatus === "idle";
  const isExplore = isIdle && !regionPanelOpen;
  const isSetup = isIdle && regionPanelOpen;
  const isFinished =
    gameStatus === "completed" ||
    gameStatus === "failed" ||
    gameStatus === "gave-up";
  const isUntimed = features.untimedMode && timerMode === "untimed";
  const showTimer = gameStatus !== "idle" && !isUntimed;
  const statusLabel = isSetup
    ? "Quiz setup"
    : isFinished
      ? gameStatus === "completed"
        ? "Complete"
        : gameStatus === "gave-up"
          ? "Ended"
          : "Time expired"
      : gameStatus === "paused"
        ? "Paused"
        : "Quiz active";
  const contextLabel = `${quizLabel} · ${modeLabels[selectedMode]}`;
  const feedbackTone = lastFeedbackEvent?.completed
    ? "complete"
    : lastFeedbackEvent?.kind === "correct" ||
        lastFeedbackEvent?.kind === "assisted" ||
        lastFeedbackEvent?.kind === "wrong" ||
        lastFeedbackEvent?.kind === "missed"
      ? lastFeedbackEvent.kind
      : null;

  useEffect(() => {
    if (gameStatus !== "running") {
      return;
    }

    const intervalId = window.setInterval(tick, 1000);
    // Browsers throttle background intervals, so re-derive the clock the moment
    // the tab (or a woken phone) comes back rather than waiting for a tick.
    const syncOnVisible = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };

    document.addEventListener("visibilitychange", syncOnVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", syncOnVisible);
    };
  }, [gameStatus, tick]);

  if (isFinished || isSetup) {
    return (
      <>
        <div className="absolute left-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 sm:hidden">
          <GeoMasterBrand onOpenLanding={onOpenLanding} compact />
        </div>
        <div className="absolute left-4 top-4 z-20 hidden sm:block">
          <GeoMasterBrand onOpenLanding={onOpenLanding} />
        </div>
      </>
    );
  }

  const primaryAction =
    gameStatus === "running"
      ? { label: "Pause", action: pauseQuiz, tone: "amber" as const }
      : gameStatus === "paused"
        ? { label: "Resume", action: resumeQuiz, tone: "emerald" as const }
        : isFinished
          ? { label: "Try Again", action: retryQuiz, tone: "emerald" as const }
          : {
              label: "Start Quiz",
              action: startQuiz,
              tone: "emerald" as const,
            };

  // During setup the panel's own "Start Quiz" button is the strong CTA, so the
  // HUD primary stays a quiet secondary to avoid two competing green buttons.
  const primaryToneClass =
    primaryAction.tone === "emerald"
      ? "border-emerald-100/30 bg-emerald-300/20 text-emerald-50 hover:bg-emerald-300/28"
      : primaryAction.tone === "amber"
        ? "border-amber-100/70 bg-[#f1d48f] text-[#352d18] hover:bg-amber-100"
        : "border-sky-100/24 bg-sky-300/14 text-sky-50 hover:bg-sky-300/22";

  return (
    <>
      {isExplore ? (
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="absolute left-1/2 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 flex min-h-14 w-[min(26rem,calc(100vw-1rem))] -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#132a30]/94 px-2.5 py-2 text-white shadow-lg shadow-black/24 backdrop-blur-xl sm:hidden"
        >
          <GeoMasterBrand onOpenLanding={onOpenLanding} compact />
          {exploreSearchCompact}
          <button
            type="button"
            onClick={onOpenRegionPanel}
            className="min-h-11 shrink-0 rounded-full border border-white/12 bg-white/8 px-3 text-xs font-semibold text-white/70 transition hover:bg-white/14 hover:text-white"
          >
            {/* The search field takes the middle of this header, so the label
                shortens only when it is actually competing for room. */}
            {exploreSearchCompact ? "Quiz" : "Choose Quiz"}
          </button>
        </motion.header>
      ) : gameStatus === "running" || gameStatus === "paused" ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          data-testid="mobile-quiz-hud"
          className="atlas-mobile-hud pointer-events-none absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 flex items-center justify-between text-white sm:hidden"
        >
          <span className="rounded-full border border-white/12 bg-[#132a30]/94 px-3 py-2 text-sm font-semibold tabular-nums text-white/86 shadow-lg shadow-black/24 backdrop-blur-xl">
            {progressCount}/{total}
          </span>
          <div className="pointer-events-auto flex items-center gap-2">
            {showTimer ? (
              <span className="rounded-full border border-white/12 bg-[#132a30]/94 px-3 py-2 text-white shadow-lg shadow-black/24 backdrop-blur-xl">
                <p className="font-mono text-sm font-semibold tabular-nums">
                  {formatTime(remainingSeconds)}
                </p>
              </span>
            ) : null}
            <button
              type="button"
              onClick={primaryAction.action}
              className={`min-h-11 rounded-full border px-4 py-2 text-xs font-semibold transition ${primaryToneClass}`}
            >
              {primaryAction.label}
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="absolute left-2 right-2 top-[calc(0.75rem+env(safe-area-inset-top))] z-20 flex min-h-14 items-center justify-between gap-2 overflow-hidden rounded-2xl border border-white/12 bg-[#132a30]/94 px-2.5 py-2 text-white shadow-lg shadow-black/24 backdrop-blur-xl sm:hidden"
        >
          <AnimatePresence>
            {feedbackTone && lastFeedbackEvent && !prefersReducedMotion ? (
              <HudFeedbackFlash
                tone={feedbackTone}
                sequence={lastFeedbackEvent.sequence}
              />
            ) : null}
          </AnimatePresence>
          <GeoMasterBrand onOpenLanding={onOpenLanding} compact iconOnly />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-white/60">
              {statusLabel}
            </p>
            <p className="truncate text-sm font-semibold text-white/86">
              {isSetup ? contextLabel : `${identifiedCount}/${total}`}
            </p>
          </div>
          {showTimer ? (
            <div className="rounded-xl border border-white/10 bg-white/7 px-2.5 py-1.5 text-center">
              <p className="font-mono text-sm font-semibold tabular-nums text-white">
                {formatTime(remainingSeconds)}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={primaryAction.action}
            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${primaryToneClass}`}
          >
            {isSetup ? <PlayTriangle size="sm" /> : null}
            <span>
              {isFinished ? "Again" : primaryAction.label.replace(" Quiz", "")}
            </span>
          </button>
        </motion.header>
      )}

      {isExplore ? (
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="absolute left-1/2 top-4 z-20 hidden min-h-[3.25rem] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/12 bg-[#132a30]/94 px-2.5 py-2 text-white shadow-lg shadow-black/22 backdrop-blur-xl sm:flex"
        >
          <GeoMasterBrand onOpenLanding={onOpenLanding} />
          {exploreSearch}
          <button
            type="button"
            onClick={onOpenRegionPanel}
            className="min-h-11 rounded-full border border-white/12 bg-white/7 px-4 text-sm font-semibold text-white/66 transition hover:bg-white/12 hover:text-white"
          >
            Choose Quiz
          </button>
        </motion.header>
      ) : (
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="absolute left-1/2 top-4 z-20 hidden min-h-[3.25rem] w-[min(58rem,calc(100vw-2rem))] -translate-x-1/2 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 overflow-hidden rounded-2xl border border-white/12 bg-[#132a30]/94 px-3 py-2 text-white shadow-lg shadow-black/24 backdrop-blur-xl sm:grid"
        >
          <AnimatePresence>
            {feedbackTone && lastFeedbackEvent && !prefersReducedMotion ? (
              <HudFeedbackFlash
                tone={feedbackTone}
                sequence={lastFeedbackEvent.sequence}
              />
            ) : null}
          </AnimatePresence>
          <div className="min-w-0">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/60">
              {statusLabel}
            </p>
            <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-2">
              <p className="truncate text-sm font-semibold text-white/84">
                {quizLabel}
              </p>
              <span className="rounded-full border border-white/10 bg-white/7 px-2.5 py-1 text-xs font-semibold text-white/58">
                {modeLabels[selectedMode]}
              </span>
              {!isIdle && !isSetup ? (
                <span className="rounded-full border border-white/10 bg-white/7 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white/72">
                  {identifiedCount}/{total}
                </span>
              ) : null}
            </div>
            {isTargetQueueMode && modeBResults.length > 0 && !isIdle ? (
              <p className="mt-1 text-[0.68rem] font-medium text-white/60">
                Perfect {perfectCount} · Hints {assistedCount} · Missed{" "}
                {missedCount}
              </p>
            ) : null}
          </div>

          <div className="flex justify-center">
            <GeoMasterBrand onOpenLanding={onOpenLanding} showMode={false} />
          </div>

          <div className="flex min-w-0 shrink-0 items-center justify-end gap-2">
            {!isIdle ? (
              <div className="hidden w-28 items-center gap-2 lg:flex">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-200 to-sky-300"
                    initial={false}
                    animate={{ width: `${progress * 100}%` }}
                    transition={{ type: "spring", stiffness: 180, damping: 26 }}
                  />
                </div>
              </div>
            ) : null}
            {isFinished ? (
              <button
                type="button"
                onClick={onOpenRegionPanel}
                className="min-h-11 rounded-full border border-white/12 bg-white/7 px-4 text-sm font-semibold text-white/66 transition hover:bg-white/12 hover:text-white"
              >
                Choose Quiz
              </button>
            ) : null}
            {showTimer ? (
              <div className="min-w-16 text-right">
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-white/58">
                  Timer
                </p>
                <p className="font-mono text-base font-semibold tabular-nums text-white">
                  {formatTime(remainingSeconds)}
                </p>
              </div>
            ) : null}
            <button
              type="button"
              onClick={primaryAction.action}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition ${primaryToneClass}`}
            >
              {isSetup ? <PlayTriangle /> : null}
              <span>{primaryAction.label}</span>
            </button>
          </div>
        </motion.header>
      )}
    </>
  );
}
