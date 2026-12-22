"use client";

import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countries as allCountries, type Country } from "@/data/countries";
import { useGameStore, type IdentifyGuessResult } from "@/store/gameStore";
import {
  findCountryMatch,
  matchWhileTyping,
  normalizeCountryText,
} from "@/utils/countryMatcher";
import { useLateQuizHint } from "@/hooks/useLateQuizHint";

/** How long typing must stop before a name that could run longer is taken. */
const AMBIGUOUS_NAME_DELAY_MS = 1200;

type TypeToFillInputProps = {
  onCountryMatched: (
    country: Country,
    outcome?: Extract<IdentifyGuessResult["outcome"], "correct" | "assisted">,
  ) => void;
};

export function TypeToFillInput({
  onCountryMatched,
}: TypeToFillInputProps) {
  const quizCountries = useGameStore((state) => state.quizCountries);
  const selectedMode = useGameStore((state) => state.selectedMode);
  const currentInput = useGameStore((state) => state.currentInput);
  const guessedCountryIds = useGameStore((state) => state.guessedCountryIds);
  const gameStatus = useGameStore((state) => state.gameStatus);
  const lastFeedbackEvent = useGameStore((state) => state.lastFeedbackEvent);
  const currentTargetCountry = useGameStore(
    (state) => state.currentTargetCountry,
  );
  const smartHint = useGameStore((state) => state.smartHint);
  const setCurrentInput = useGameStore((state) => state.setCurrentInput);
  const submitTypeGuess = useGameStore((state) => state.submitTypeGuess);
  const submitIdentifyGuess = useGameStore(
    (state) => state.submitIdentifyGuess,
  );
  const submitCapitalGuess = useGameStore((state) => state.submitCapitalGuess);
  const recordFeedbackEvent = useGameStore(
    (state) => state.recordFeedbackEvent,
  );
  const setMapDebug = useGameStore((state) => state.setMapDebug);
  const availableCountries = useMemo(
    () =>
      quizCountries.filter(
        (country) => !guessedCountryIds.includes(country.iso_a3),
      ),
    [guessedCountryIds, quizCountries],
  );
  const [localHint, setLocalHint] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const feedbackTimeoutRef = useRef<number | null>(null);
  const pendingMatchRef = useRef<number | null>(null);
  const cancelPendingMatch = useCallback(() => {
    if (pendingMatchRef.current !== null) {
      window.clearTimeout(pendingMatchRef.current);
      pendingMatchRef.current = null;
    }
  }, []);
  useEffect(() => cancelPendingMatch, [cancelPendingMatch]);
  const lateHint = useLateQuizHint();
  const feedbackControls = useAnimationControls();
  const prefersReducedMotion = useReducedMotion();
  const inputDisabled = gameStatus !== "running";
  const inputRef = useRef<HTMLInputElement>(null);
  // Desktop only: on touch screens focusing would open the keyboard over the
  // map before the player has looked at it.
  useEffect(() => {
    if (!inputDisabled && window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [inputDisabled, selectedMode]);
  const showFeedback = useCallback((message: string) => {
    setFeedbackMessage(message);
    if (feedbackTimeoutRef.current !== null) {
      window.clearTimeout(feedbackTimeoutRef.current);
    }
    feedbackTimeoutRef.current = window.setTimeout(() => {
      setFeedbackMessage(null);
      feedbackTimeoutRef.current = null;
    }, 1800);
  }, []);
  const clearFeedback = useCallback(() => {
    setFeedbackMessage(null);
    if (feedbackTimeoutRef.current !== null) {
      window.clearTimeout(feedbackTimeoutRef.current);
      feedbackTimeoutRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      if (feedbackTimeoutRef.current !== null) {
        window.clearTimeout(feedbackTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    void feedbackControls.start({
      opacity: 1,
      y: 0,
      scale: 1,
      x: 0,
      transition: { type: "spring", stiffness: 280, damping: 30 },
    });
  }, [feedbackControls]);

  useEffect(() => {
    if (
      lastFeedbackEvent?.kind !== "wrong" &&
      lastFeedbackEvent?.kind !== "missed"
    ) {
      return;
    }

    const tone = lastFeedbackEvent.kind;
    const feedbackBorder =
      tone === "missed" ? "rgba(254,205,211,0.38)" : "rgba(254,205,211,0.32)";
    const baseBorder = "rgba(255,255,255,0.12)";

    if (!prefersReducedMotion) {
      void feedbackControls.start({
        x: tone === "missed" ? [0, -4, 4, -2, 2, 0] : [0, -5, 5, -3, 3, 0],
        borderColor: [baseBorder, feedbackBorder, baseBorder],
        boxShadow: [
          "0 20px 25px -5px rgba(0,0,0,0.3)",
          "0 20px 38px -8px rgba(136,19,55,0.32)",
          "0 20px 25px -5px rgba(0,0,0,0.3)",
        ],
        transition: { duration: tone === "missed" ? 0.38 : 0.3 },
      });
    } else {
      void feedbackControls.start({
        borderColor: [baseBorder, feedbackBorder, baseBorder],
        transition: { duration: 0.28 },
      });
    }
  }, [feedbackControls, lastFeedbackEvent, prefersReducedMotion]);

  if (selectedMode === "click-country") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.98 }}
        animate={feedbackControls}
        transition={{ type: "spring", stiffness: 280, damping: 30 }}
        className="pointer-events-none absolute inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl rounded-2xl border border-white/12 bg-zinc-950/62 p-1.5 shadow-xl shadow-black/30 backdrop-blur-xl transition-colors sm:inset-x-4 sm:bottom-6 sm:rounded-3xl sm:p-2"
      >
        <div className="grid min-h-12 place-items-center rounded-xl border border-white/10 bg-white/9 px-4 text-center text-sm font-semibold text-white/76 sm:h-16 sm:rounded-2xl sm:px-6 sm:text-base">
          {gameStatus === "running"
            ? currentTargetCountry
              ? `Find: ${currentTargetCountry.name} · Tap the country`
              : "Tap the country shown in the prompt"
            : gameStatus === "completed"
              ? "Quiz complete"
              : gameStatus === "failed"
                ? "Time expired"
                : gameStatus === "gave-up"
                  ? "Quiz ended"
            : "Choose a region, then start the quiz"}
        </div>
        {lateHint.hintText ? (
          <p className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full border border-amber-200/20 bg-zinc-950/72 px-3 py-1 text-xs font-semibold text-amber-100 backdrop-blur-xl">
            Hint: {lateHint.hintText}
          </p>
        ) : null}
        {lateHint.eligible ? (
          <button
            type="button"
            onClick={lateHint.request}
            className="pointer-events-auto absolute -top-10 left-3 min-h-11 rounded-full border border-amber-200/24 bg-amber-300/12 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200/70"
          >
            Hint?
          </button>
        ) : null}
      </motion.div>
    );
  }

  const vibrate = (pattern: number | number[]) => {
    navigator.vibrate?.(pattern);
  };

  const recordMatchDebug = (
    value: string,
    match: ReturnType<typeof findCountryMatch>,
    accepted: boolean,
  ) => {
    setMapDebug({
      lastRawInput: value,
      lastNormalizedInput: normalizeCountryText(value),
      lastMatchedIso: match?.country.iso_a3 ?? null,
      lastMatchedName: match?.country.name ?? null,
      lastMatchMethod: match?.matchedBy ?? null,
      lastMatchAccepted: accepted,
    });
  };

  const acceptMatch = (
    country: Country,
    outcome?: Extract<IdentifyGuessResult["outcome"], "correct" | "assisted">,
  ) => {
    vibrate(14);
    setLocalHint(null);
    clearFeedback();
    onCountryMatched(country, outcome);
  };

  const submitTypedMatch = (
    value: string,
    match: NonNullable<ReturnType<typeof findCountryMatch>>,
  ) => {
    const accepted = submitTypeGuess(match.country) === "accepted";

    recordMatchDebug(value, match, accepted);

    if (accepted) {
      acceptMatch(match.country);
    }
  };

  const handleChange = (value: string) => {
    if (inputDisabled) {
      return;
    }

    cancelPendingMatch();
    setCurrentInput(value);
    setFeedbackMessage(null);

    if (selectedMode !== "type-to-fill") {
      return;
    }

    const match = matchWhileTyping(value, availableCountries, allCountries);

    if (!match || match.accept === "enter") {
      recordMatchDebug(value, match, false);
      return;
    }

    if (match.accept === "pause") {
      pendingMatchRef.current = window.setTimeout(() => {
        pendingMatchRef.current = null;
        submitTypedMatch(value, match);
      }, AMBIGUOUS_NAME_DELAY_MS);
      return;
    }

    submitTypedMatch(value, match);
  };

  const handleSubmit = () => {
    if (inputDisabled) {
      return;
    }

    if (selectedMode === "type-to-fill" && !currentInput.trim()) {
      return;
    }

    cancelPendingMatch();

    // Enter takes whatever is still waiting, including a name held back while
    // typing because a longer one starts the same way.
    if (selectedMode === "type-to-fill") {
      const pending = findCountryMatch(
        currentInput,
        availableCountries,
        allCountries,
      );

      if (pending) {
        submitTypedMatch(currentInput, pending);
        return;
      }
    }

    const match = findCountryMatch(
      currentInput,
      quizCountries,
      allCountries,
    );
    const globalMatch = findCountryMatch(currentInput, allCountries);

    if (
      selectedMode === "identify-shaded" ||
      selectedMode === "capital-challenge"
    ) {
      if (currentInput.trim().length < 2) {
        setLocalHint("Type an answer");
        recordFeedbackEvent("wrong");
        vibrate([18, 24, 18]);
        return;
      }

      if (globalMatch && !match) {
        showFeedback("Not in this quiz");
      }

      const result =
        selectedMode === "capital-challenge"
          ? submitCapitalGuess(match?.country ?? null)
          : submitIdentifyGuess(match?.country ?? null);
      setLocalHint(null);

      recordMatchDebug(
        currentInput,
        match,
        result.outcome === "correct" || result.outcome === "assisted",
      );

      if (
        (result.outcome === "correct" || result.outcome === "assisted") &&
        result.country
      ) {
        acceptMatch(result.country, result.outcome);
      } else {
        vibrate([18, 24, 18]);
      }

      return;
    }

    if (!match) {
      recordMatchDebug(currentInput, null, false);
      if (globalMatch) {
        setCurrentInput("");
        showFeedback("Not in this quiz");
      } else {
        setLocalHint("No country found");
        showFeedback("No country found");
      }
      vibrate([18, 24, 18]);
      return;
    }

    if (guessedCountryIds.includes(match.country.iso_a3)) {
      setCurrentInput("");
      setLocalHint(null);
      showFeedback(`Already guessed ${match.country.name}`);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={feedbackControls}
      transition={{ type: "spring", stiffness: 280, damping: 30 }}
      className="atlas-answer-dock absolute inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl rounded-2xl border border-white/12 bg-zinc-950/62 p-1.5 shadow-xl shadow-black/30 backdrop-blur-xl transition-colors sm:inset-x-4 sm:bottom-6 sm:rounded-3xl sm:p-2"
    >
      <label className="atlas-answer-label" htmlFor="country-guess">
        Country name
      </label>
      <div className="atlas-answer-row">
      <input
        ref={inputRef}
        id="country-guess"
        value={currentInput}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            handleSubmit();
          }
        }}
        disabled={inputDisabled}
        type="text"
        name="geomaster-country-answer"
        inputMode="text"
        enterKeyHint={selectedMode === "type-to-fill" ? "done" : "go"}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        spellCheck={false}
        placeholder={
          gameStatus === "idle"
            ? "Choose a region, then start the quiz"
            : gameStatus === "completed"
              ? "Quiz complete"
              : gameStatus === "failed"
                ? "Time expired"
                : gameStatus === "gave-up"
                  ? "Quiz ended"
                  : selectedMode === "identify-shaded"
                    ? "Country name"
                    : selectedMode === "capital-challenge"
                      ? "Country name"
                      : "Type a country..."
        }
        className="atlas-answer-input h-12 w-full rounded-xl border border-white/10 bg-white/9 px-4 text-center text-base font-medium text-white outline-none ring-0 transition placeholder:text-white/52 focus:border-emerald-300/40 focus:bg-white/14 focus:shadow-[0_0_34px_rgba(52,211,153,0.16)] disabled:cursor-not-allowed disabled:opacity-70 sm:h-16 sm:rounded-2xl sm:px-6 sm:text-2xl"
      />
      {(selectedMode === "identify-shaded" ||
        selectedMode === "capital-challenge") &&
      gameStatus === "running" ? (
        <button
          type="button"
          onClick={handleSubmit}
          className="atlas-check-answer atlas-primary"
        >
          Check answer
        </button>
      ) : null}
      </div>
      {feedbackMessage || localHint || smartHint ? (
        <p className={`pointer-events-none absolute -top-10 left-1/2 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-2xl border px-3 py-1 text-center text-xs font-semibold leading-4 backdrop-blur-xl sm:-top-9 sm:max-w-[min(36rem,calc(100vw-2rem))] sm:rounded-full ${feedbackMessage ? "border-rose-200/24 bg-zinc-950/76 text-rose-50" : "border-amber-200/20 bg-zinc-950/68 text-amber-100"}`} aria-live="polite">
          {feedbackMessage ?? smartHint ?? localHint}
        </p>
      ) : null}
      {lateHint.eligible && !feedbackMessage && !localHint ? (
        <button
          type="button"
          onClick={lateHint.request}
          className="absolute -top-10 left-3 min-h-11 rounded-full border border-amber-200/24 bg-amber-300/12 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200/70"
        >
          Hint?
        </button>
      ) : null}
    </motion.div>
  );
}
