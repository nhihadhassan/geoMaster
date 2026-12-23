// Carries saved progress from one web address to another. Browsers keep each
// address's storage private, so the page at the old address packs the data up
// and the page at the new one unpacks it. Nothing is sent to a server.
import { regionConfigs } from "@/data/countries";
import { modeLabels } from "@/data/gameModes";
import {
  LAST_SETUP_KEY,
  AUTO_HIDE_CORRECT_CARD_KEY,
  SOUND_EFFECTS_ENABLED_KEY,
  TIMER_MODE_KEY,
  TIMER_MULTIPLIER_KEY,
  TIMER_MULTIPLIER_OPTIONS,
} from "@/store/preferences";
import {
  PROGRESS_KEY,
  PROGRESS_VERSION,
  type StoredProgress,
} from "@/store/progressStore";
import { QUIZ_PROGRESS_KEY } from "@/store/quizPersistence";
import {
  getMasteredCount,
  type CountryProgress,
  type ProgressMap,
} from "@/utils/countryMastery";
import { DAILY_KEY, type DailyRecord } from "@/utils/dailyChallenge";

export type Transfer = {
  progress: StoredProgress | null;
  daily: DailyRecord | null;
  /** The unfinished quiz, exactly as stored. */
  quiz: string | null;
  /** Settings by storage key, exactly as stored. */
  preferences: Record<string, string>;
};

/** An error whose message is written for the player. */
export class TransferError extends Error {}

const APP = "geomaster";
const PACKAGE_VERSION = 1;
const GZIP_PREFIX = "gm1g.";
const PLAIN_PREFIX = "gm1p.";
// Real progress is about 25 KB. The caps stop a crafted code from filling
// memory, including one that is tiny until it is decompressed.
const MAX_LENGTH = 1_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const UNREADABLE =
  "That transfer code is incomplete or damaged. Copy the whole code again, or use a backup file.";

// --- Checking values -------------------------------------------------------

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isCountryId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z]{3}$/.test(value);

const isResult = (value: unknown): value is CountryProgress["lastResult"] =>
  value === "correct" || value === "assisted" || value === "missed";

const isRegion = (value: unknown) =>
  typeof value === "string" && Object.hasOwn(regionConfigs, value);

const isMode = (value: unknown) =>
  typeof value === "string" && Object.hasOwn(modeLabels, value);

const isCountryList = (value: unknown) =>
  Array.isArray(value) && value.every(isCountryId);

const isCountryRecord = (
  value: unknown,
  check: (entry: unknown) => boolean,
) =>
  isObject(value) &&
  Object.entries(value).every(([iso, entry]) => isCountryId(iso) && check(entry));

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const parseProgress = (raw: string): StoredProgress | null => {
  const value = parseJson(raw);

  if (
    !isObject(value) ||
    value.v !== PROGRESS_VERSION ||
    !isObject(value.countries)
  ) {
    return null;
  }

  const countries: ProgressMap = {};

  for (const [iso, entry] of Object.entries(value.countries)) {
    if (
      isCountryId(iso) &&
      isObject(entry) &&
      isCount(entry.correct) &&
      isCount(entry.assisted) &&
      isCount(entry.missed) &&
      isAmount(entry.lastSeenAt) &&
      isResult(entry.lastResult)
    ) {
      countries[iso] = {
        correct: entry.correct,
        assisted: entry.assisted,
        missed: entry.missed,
        lastSeenAt: entry.lastSeenAt,
        lastResult: entry.lastResult,
      };
    }
  }

  if (Object.keys(countries).length === 0) {
    return null;
  }

  return {
    v: PROGRESS_VERSION,
    countries,
    lastPlayedAt: isAmount(value.lastPlayedAt) ? value.lastPlayedAt : 0,
    runsCompleted: isCount(value.runsCompleted) ? value.runsCompleted : 0,
  };
};

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00.000Z`) / DAY_MS;

const parseDaily = (raw: string): DailyRecord | null => {
  const value = parseJson(raw);

  if (
    !isObject(value) ||
    typeof value.lastPlayedDay !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.lastPlayedDay) ||
    !Number.isInteger(dayNumber(value.lastPlayedDay)) ||
    !isCount(value.streak) ||
    !isCount(value.bestStreak)
  ) {
    return null;
  }

  return {
    lastPlayedDay: value.lastPlayedDay,
    streak: value.streak,
    bestStreak: value.bestStreak,
  };
};

// Resuming trusts the saved quiz's shape, so check all of it here.
const isUsableQuiz = (raw: string) => {
  const quiz = parseJson(raw);

  return (
    isObject(quiz) &&
    (quiz.v === 2 || quiz.v === 3) &&
    isRegion(quiz.region) &&
    isMode(quiz.mode) &&
    (quiz.status === "running" || quiz.status === "paused") &&
    isCountryList(quiz.guessedCountryIds) &&
    isCountryList(quiz.targetQueue) &&
    isCountryRecord(
      quiz.countryResults,
      (entry) =>
        isObject(entry) && isResult(entry.status) && isCount(entry.attemptsUsed),
    ) &&
    isCountryRecord(quiz.incorrectAttempts, isCount) &&
    isAmount(quiz.score) &&
    isCount(quiz.total) &&
    isAmount(quiz.remainingSeconds) &&
    (quiz.currentTargetIso === null || isCountryId(quiz.currentTargetIso)) &&
    (quiz.hintsUsed === undefined || isCount(quiz.hintsUsed)) &&
    (quiz.hintTargetIso === undefined ||
      quiz.hintTargetIso === null ||
      isCountryId(quiz.hintTargetIso)) &&
    (quiz.hintRevealLevels === undefined ||
      isCountryRecord(quiz.hintRevealLevels, isCount)) &&
    (quiz.customCountryIds === undefined ||
      isCountryList(quiz.customCountryIds)) &&
    (quiz.customLabel === undefined ||
      (typeof quiz.customLabel === "string" && quiz.customLabel.length <= 100))
  );
};

const isSwitch = (raw: string) => raw === "true" || raw === "false";

const PREFERENCE_CHECKS: Record<string, (raw: string) => boolean> = {
  [AUTO_HIDE_CORRECT_CARD_KEY]: isSwitch,
  [SOUND_EFFECTS_ENABLED_KEY]: isSwitch,
  [TIMER_MULTIPLIER_KEY]: (raw) =>
    TIMER_MULTIPLIER_OPTIONS.map(String).includes(raw),
  [TIMER_MODE_KEY]: (raw) => raw === "timed" || raw === "untimed",
  [LAST_SETUP_KEY]: (raw) => {
    const setup = parseJson(raw);

    return isObject(setup) && isRegion(setup.region) && isMode(setup.mode);
  },
};

// --- Reading and writing a browser's saved data ----------------------------

const toTransfer = (read: (key: string) => string | null): Transfer => {
  const progress = read(PROGRESS_KEY);
  const daily = read(DAILY_KEY);
  const quiz = read(QUIZ_PROGRESS_KEY);
  const preferences: Record<string, string> = {};

  for (const [key, isValid] of Object.entries(PREFERENCE_CHECKS)) {
    const raw = read(key);

    if (raw !== null && isValid(raw)) {
      preferences[key] = raw;
    }
  }

  return {
    progress: progress === null ? null : parseProgress(progress),
    daily: daily === null ? null : parseDaily(daily),
    quiz: quiz !== null && isUsableQuiz(quiz) ? quiz : null,
    preferences,
  };
};

const toEntries = (transfer: Transfer): Record<string, string> => ({
  ...transfer.preferences,
  ...(transfer.progress
    ? { [PROGRESS_KEY]: JSON.stringify(transfer.progress) }
    : {}),
  ...(transfer.daily ? { [DAILY_KEY]: JSON.stringify(transfer.daily) } : {}),
  ...(transfer.quiz ? { [QUIZ_PROGRESS_KEY]: transfer.quiz } : {}),
});

export const readTransfer = (storage: Storage) =>
  toTransfer((key) => storage.getItem(key));

/** Null when the browser blocks saved data. */
export const readBrowserProgress = () => {
  try {
    return readTransfer(window.localStorage);
  } catch {
    return null;
  }
};

// A home-screen app keeps its own storage, so a link opened from it would put
// the progress in the browser instead of in the new app.
export const isHomeScreenApp = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/** Settings alone are not worth asking someone to move. */
export const hasProgress = (transfer: Transfer) =>
  Boolean(transfer.progress || transfer.daily || transfer.quiz);

export const summarize = ({ progress, daily, quiz }: Transfer) => ({
  played: Object.keys(progress?.countries ?? {}).length,
  mastered: getMasteredCount(progress?.countries ?? {}),
  quizzes: progress?.runsCompleted ?? 0,
  streak: daily?.streak ?? 0,
  bestStreak: daily?.bestStreak ?? 0,
  unfinishedQuiz: quiz !== null,
});

// --- Combining -------------------------------------------------------------
// Counters take the higher side rather than the sum, so bringing the same
// progress in twice changes nothing.

const mergeCountry = (
  a: CountryProgress,
  b: CountryProgress,
): CountryProgress => {
  const aIsLatest =
    a.lastSeenAt !== b.lastSeenAt
      ? a.lastSeenAt > b.lastSeenAt
      : a.lastResult <= b.lastResult;

  return {
    correct: Math.max(a.correct, b.correct),
    assisted: Math.max(a.assisted, b.assisted),
    missed: Math.max(a.missed, b.missed),
    lastSeenAt: Math.max(a.lastSeenAt, b.lastSeenAt),
    lastResult: (aIsLatest ? a : b).lastResult,
  };
};

const mergeProgress = (
  a: StoredProgress | null,
  b: StoredProgress | null,
): StoredProgress | null => {
  if (!a || !b) {
    return a ?? b;
  }

  const countries = { ...a.countries };

  for (const [iso, entry] of Object.entries(b.countries)) {
    countries[iso] = countries[iso]
      ? mergeCountry(countries[iso], entry)
      : entry;
  }

  return {
    v: PROGRESS_VERSION,
    countries,
    lastPlayedAt: Math.max(a.lastPlayedAt, b.lastPlayedAt),
    runsCompleted: Math.max(a.runsCompleted, b.runsCompleted),
  };
};

const mergeDaily = (
  a: DailyRecord | null,
  b: DailyRecord | null,
): DailyRecord | null => {
  if (!a?.lastPlayedDay || !b?.lastPlayedDay) {
    return a?.lastPlayedDay ? a : b;
  }

  const [earlier, later] =
    a.lastPlayedDay <= b.lastPlayedDay ? [a, b] : [b, a];
  const earlierEnd = dayNumber(earlier.lastPlayedDay!);
  const laterEnd = dayNumber(later.lastPlayedDay!);
  const earlierStart = earlierEnd - earlier.streak + 1;
  const laterStart = laterEnd - later.streak + 1;
  // Someone who played today at the new address before moving yesterday's
  // streak across has not broken it: the two runs of days join up.
  const streak =
    laterStart <= earlierEnd + 1
      ? laterEnd - Math.min(earlierStart, laterStart) + 1
      : later.streak;

  return {
    lastPlayedDay: later.lastPlayedDay,
    streak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak, streak),
  };
};

/** The quiz and settings already in this browser win over incoming ones. */
export const mergeTransfers = (
  current: Transfer,
  incoming: Transfer,
): Transfer => ({
  progress: mergeProgress(current.progress, incoming.progress),
  daily: mergeDaily(current.daily, incoming.daily),
  quiz: current.quiz ?? incoming.quiz,
  preferences: { ...incoming.preferences, ...current.preferences },
});

/**
 * Merges into storage and returns a function that puts everything back. Writes
 * go straight to storage, not through browserStorage, because that hides
 * failures and a failed move must never be reported as a success.
 */
export const applyTransfer = (storage: Storage, incoming: Transfer) => {
  const next = Object.entries(
    toEntries(mergeTransfers(readTransfer(storage), incoming)),
  );
  const previous = next.map(
    ([key]) => [key, storage.getItem(key)] as const,
  );
  const undo = () => {
    // Free the space first, so putting the old values back cannot run out.
    previous.forEach(([key]) => storage.removeItem(key));
    previous.forEach(([key, value]) => {
      if (value !== null) {
        storage.setItem(key, value);
      }
    });
  };

  try {
    for (const [key, value] of next) {
      storage.setItem(key, value);

      if (storage.getItem(key) !== value) {
        throw new Error("not saved");
      }
    }
  } catch {
    undo();
    throw new TransferError(
      "This browser would not save your progress, so nothing was changed. Turn off private browsing or free up some space, then try again.",
    );
  }

  return undo;
};

// --- Packing ---------------------------------------------------------------

const toBase64Url = (bytes: Uint8Array) => {
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

const fromBase64Url = (text: string) =>
  Uint8Array.from(
    atob(text.replace(/-/g, "+").replace(/_/g, "/")),
    (character) => character.charCodeAt(0),
  );

/** Reads a stream, giving up once it passes MAX_LENGTH. */
const readStream = async (stream: ReadableStream<Uint8Array>) => {
  const reader = stream.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;

  for (;;) {
    const { done, value } = await reader.read();

    if (done) {
      return new Uint8Array(await new Blob(chunks).arrayBuffer());
    }

    length += value.length;

    if (length > MAX_LENGTH) {
      await reader.cancel();
      throw new Error("too large");
    }

    chunks.push(new Uint8Array(value));
  }
};

/** The backup file's contents. */
export const toBackup = (transfer: Transfer) =>
  JSON.stringify({ app: APP, v: PACKAGE_VERSION, data: toEntries(transfer) });

/** A code short enough to paste, or to ride along in a link. */
export const toCode = async (transfer: Transfer) => {
  const bytes = new TextEncoder().encode(toBackup(transfer));

  // Missing before Safari 16.4. The longer code still works.
  if (typeof CompressionStream === "undefined") {
    return PLAIN_PREFIX + toBase64Url(bytes);
  }

  // Gzip carries its own checksum, so a cut-off or altered code is rejected.
  const packed = await readStream(
    new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
  );

  return GZIP_PREFIX + toBase64Url(packed);
};

const unpack = async (text: string) => {
  if (text.startsWith("{")) {
    return text;
  }

  const bytes = fromBase64Url(text.slice(GZIP_PREFIX.length));

  if (text.startsWith(PLAIN_PREFIX)) {
    return new TextDecoder().decode(bytes);
  }

  if (typeof DecompressionStream === "undefined") {
    throw new TransferError(
      "This browser is too old to read a transfer code. Use a backup file instead.",
    );
  }

  return new TextDecoder().decode(
    await readStream(
      new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
    ),
  );
};

/** Reads a code, a whole transfer link, or a backup file's contents. */
export const fromText = async (input: string): Promise<Transfer> => {
  const trimmed = input.trim();
  // Messaging apps can wrap a long code across lines.
  const text = trimmed.startsWith("{")
    ? trimmed
    : trimmed.replace(/\s+/g, "").replace(/^https?:[^#]*#/, "");

  if (!text) {
    throw new TransferError("Paste your transfer code first.");
  }

  if (
    text.length > MAX_LENGTH ||
    !["{", GZIP_PREFIX, PLAIN_PREFIX].some((prefix) => text.startsWith(prefix))
  ) {
    throw new TransferError("That is not a GeoMaster transfer code or backup.");
  }

  let content: unknown;

  try {
    content = JSON.parse(await unpack(text));
  } catch (error) {
    throw error instanceof TransferError
      ? error
      : new TransferError(UNREADABLE);
  }

  if (!isObject(content) || content.app !== APP || !isObject(content.data)) {
    throw new TransferError("That is not a GeoMaster transfer code or backup.");
  }

  if (content.v !== PACKAGE_VERSION) {
    throw new TransferError(
      "That came from a different version of GeoMaster. Reload this page and try again.",
    );
  }

  const { data } = content;
  const transfer = toTransfer((key) => {
    const value = Object.hasOwn(data, key) ? data[key] : null;

    return typeof value === "string" ? value : null;
  });

  if (!hasProgress(transfer)) {
    throw new TransferError("There is no saved progress in that.");
  }

  return transfer;
};
