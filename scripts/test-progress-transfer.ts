// Moving progress between addresses: nothing lost, nothing doubled, and
// nothing written from a package that is damaged or crafted.
import {
  assert,
  assertEqual,
  installMemoryStorage,
  runTests,
  test,
} from "./test-harness.ts";

const storage = installMemoryStorage() as unknown as Storage;

const {
  applyTransfer,
  fromText,
  hasProgress,
  mergeTransfers,
  readTransfer,
  summarize,
  toBackup,
  toCode,
  TransferError,
} = await import("../src/utils/progressTransfer.ts");
const { countries } = await import("../src/data/countries.ts");
const { useProgressStore } = await import("../src/store/progressStore.ts");
const { useGameStore } = await import("../src/store/gameStore.ts");

const PROGRESS = "geomaster-progress-v1";
const DAILY = "geomaster-daily-v1";
const QUIZ = "geomaster-quiz-progress";

type Entry = {
  correct: number;
  assisted: number;
  missed: number;
  lastSeenAt: number;
  lastResult: string;
};

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  correct: 2,
  assisted: 0,
  missed: 1,
  lastSeenAt: 1000,
  lastResult: "correct",
  ...overrides,
});
const progress = (map: Record<string, Entry>, runsCompleted = 3) =>
  JSON.stringify({ v: 1, countries: map, lastPlayedAt: 1000, runsCompleted });
const daily = (lastPlayedDay: string, streak: number, bestStreak = streak) =>
  JSON.stringify({ lastPlayedDay, streak, bestStreak });

/** Reads a set of saved values as if they came from another browser. */
const from = (values: Record<string, string>) => {
  storage.clear();
  Object.entries(values).forEach(([key, value]) => storage.setItem(key, value));

  const transfer = readTransfer(storage);

  storage.clear();

  return transfer;
};
const contents = () =>
  Object.fromEntries(
    Array.from({ length: storage.length }, (_, index) => storage.key(index)!)
      .sort()
      .map((key) => [key, storage.getItem(key)]),
  );
const rejects = async (input: string, label: string) => {
  try {
    await fromText(input);
  } catch (error) {
    assert(error instanceof TransferError, `${label}: message is for players`);

    return;
  }

  throw new Error(`${label} should be refused`);
};

const everyCountry = Object.fromEntries(
  countries.map((country, index) => [
    country.iso_a3,
    entry({ correct: index % 7, missed: index % 5, lastSeenAt: 1.7e12 + index * 7919 }),
  ]),
);

useGameStore.getState().startQuiz();
await new Promise((resolve) => setTimeout(resolve, 0));
const realQuiz = storage.getItem(QUIZ);
useGameStore.getState().backToRegionSelect();

const full: Record<string, string> = {
  [PROGRESS]: progress(everyCountry, 41),
  [DAILY]: daily("2026-12-22", 9, 14),
  [QUIZ]: realQuiz ?? "",
  "geomaster-auto-hide-correct-card": "false",
  "geomaster-last-setup": JSON.stringify({ region: "africa", mode: "click-country" }),
  "geomaster-sound-effects-enabled": "true",
  "geomaster-timer-mode": "untimed",
  "geomaster-timer-multiplier": "1.5",
};

test("everything saved arrives exactly as it was, by code and by file", async () => {
  assert(realQuiz, "the game saved a quiz to move");

  const transfer = from(full);
  const code = await toCode(transfer);

  assert(code.length < 20_000, `a full record fits in a link (${code.length})`);

  for (const packed of [
    code,
    `https://geomaster.nhihadhassan.ca/move-progress#${code}`,
    ` ${code.slice(0, 80)}\n${code.slice(80)} `,
    toBackup(transfer),
  ]) {
    storage.clear();
    applyTransfer(storage, await fromText(packed));
    assertEqual(
      contents(),
      Object.fromEntries(Object.entries(full).sort(([a], [b]) => (a < b ? -1 : 1))),
      "every saved value matches",
    );
  }
});

test("a browser without compression still makes a working code", async () => {
  const globals = globalThis as Record<string, unknown>;
  const original = globals.CompressionStream;

  globals.CompressionStream = undefined;

  try {
    const transfer = from(full);
    const code = await toCode(transfer);

    assert(code.startsWith("gm1p."), "the plain form is used");
    assertEqual(await fromText(code), transfer, "and it reads back the same");
  } finally {
    globals.CompressionStream = original;
  }
});

test("merging keeps the higher counts and the newest result", () => {
  const here = from({
    [PROGRESS]: progress({ BRA: entry({ correct: 5, lastSeenAt: 10 }), PER: entry() }, 2),
  });
  const moved = from({
    [PROGRESS]: progress(
      { BRA: entry({ correct: 3, missed: 4, lastSeenAt: 20, lastResult: "missed" }), CHL: entry() },
      7,
    ),
  });
  const merged = mergeTransfers(here, moved);

  assertEqual(
    merged.progress!.countries.BRA as Entry,
    entry({ correct: 5, missed: 4, lastSeenAt: 20, lastResult: "missed" }),
    "Brazil combines both",
  );
  assertEqual(Object.keys(merged.progress!.countries).length, 3, "no country lost");
  assertEqual(merged.progress!.runsCompleted, 7, "the higher run count");
  assertEqual(mergeTransfers(merged, moved), merged, "a repeat changes nothing");
  assertEqual(
    summarize(mergeTransfers(moved, here)),
    summarize(merged),
    "the direction does not matter",
  );
});

test("daily streaks join up, and only when the days really touch", () => {
  const combine = (a: string, b: string) => {
    const [first, second] = [from({ [DAILY]: a }), from({ [DAILY]: b })];
    const forwards = mergeTransfers(first, second).daily;

    assertEqual(mergeTransfers(second, first).daily, forwards, "either order");

    return forwards;
  };

  assertEqual(
    combine(daily("2026-12-22", 9, 14), daily("2026-12-23", 1)),
    { lastPlayedDay: "2026-12-23", streak: 10, bestStreak: 14 },
    "playing at the new address first does not break a streak",
  );
  assertEqual(
    combine(daily("2026-12-20", 9), daily("2026-12-22", 1)),
    { lastPlayedDay: "2026-12-22", streak: 1, bestStreak: 9 },
    "a missed day still ends one",
  );
  assertEqual(
    combine(daily("2026-12-31", 5), daily("2027-01-02", 4)),
    { lastPlayedDay: "2027-01-02", streak: 7, bestStreak: 7 },
    "overlapping days count once, across a new year",
  );
});

test("the quiz and settings already here are kept", () => {
  const here = from({ [QUIZ]: realQuiz!, "geomaster-timer-mode": "timed" });
  const other = { ...JSON.parse(realQuiz!), score: 99 };
  const merged = mergeTransfers(
    here,
    from({
      [QUIZ]: JSON.stringify(other),
      "geomaster-timer-mode": "untimed",
      "geomaster-sound-effects-enabled": "true",
    }),
  );

  assertEqual(merged.quiz, realQuiz, "the current quiz stays");
  assertEqual(
    merged.preferences,
    { "geomaster-sound-effects-enabled": "true", "geomaster-timer-mode": "timed" },
    "only missing settings are filled in",
  );
});

test("undo puts back what was there, including nothing", () => {
  const incoming = from(full);

  storage.setItem(PROGRESS, progress({ PER: entry() }));
  storage.setItem("someone-elses-key", "untouched");

  const before = contents();
  const undo = applyTransfer(storage, incoming);

  assert(contents()[DAILY], "the move happened");
  undo();
  assertEqual(contents(), before, "exactly as before");
});

test("a browser that will not save is left as it was", () => {
  const incoming = from(full);

  storage.setItem(PROGRESS, progress({ PER: entry() }));

  const before = contents();

  for (const failure of ["throws", "ignores"] as const) {
    const broken = {
      getItem: storage.getItem,
      removeItem: storage.removeItem,
      setItem: (key: string, value: string) => {
        if (key === DAILY) {
          if (failure === "throws") {
            throw new Error("QuotaExceededError");
          }

          return;
        }

        storage.setItem(key, value);
      },
    } as unknown as Storage;
    let refused = false;

    try {
      applyTransfer(broken, incoming);
    } catch (error) {
      refused = error instanceof TransferError;
    }

    assert(refused, `a write that ${failure} is reported`);
    assertEqual(contents(), before, `nothing changes when a write ${failure}`);
  }
});

test("damaged and foreign packages are refused", async () => {
  const code = await toCode(from(full));
  const middle = Math.floor(code.length / 2);
  const swapped = code[middle] === "A" ? "B" : "A";
  const wrap = (content: unknown) => JSON.stringify(content);
  const data = { [PROGRESS]: progress({ PER: entry() }) };
  const bomb = new Uint8Array(
    await new Response(
      new Blob(["0".repeat(20_000_000)])
        .stream()
        .pipeThrough(new CompressionStream("gzip")),
    ).arrayBuffer(),
  );

  await rejects("", "nothing");
  await rejects("hello", "ordinary text");
  await rejects(code.slice(0, -20), "a cut-off code");
  await rejects(code.slice(0, middle) + swapped + code.slice(middle + 1), "an altered code");
  await rejects("gm1g.!!!!", "a code with invalid characters");
  await rejects(`gm1g.${Buffer.from(bomb).toString("base64url")}`, "a decompression bomb");
  await rejects("{".repeat(2_000_000), "an oversized file");
  await rejects(wrap({ app: "bhalo", v: 1, data }), "another app's file");
  await rejects(wrap({ app: "geomaster", v: 2, data }), "a later format");
  await rejects(wrap({ app: "geomaster", v: 1, data: {} }), "an empty package");
  await fromText(wrap({ app: "geomaster", v: 1, data }));
});

test("crafted values never reach storage", async () => {
  const moved = await fromText(
    `{"app":"geomaster","v":1,"data":${JSON.stringify({
      [PROGRESS]: `{"v":1,"countries":{"__proto__":${JSON.stringify(entry())},"PER":${JSON.stringify(entry())},"CHL":{"correct":"<b>","assisted":0,"missed":0,"lastSeenAt":0,"lastResult":"correct"},"BRA":{"correct":-5,"assisted":0,"missed":0,"lastSeenAt":0,"lastResult":"correct"}}}`,
      [DAILY]: daily("2026-99-99", 3),
      [QUIZ]: JSON.stringify({ ...JSON.parse(realQuiz!), targetQueue: "nope" }),
      "geomaster-timer-multiplier": "9000",
      "unrelated-key": "x",
    })}}`,
  );

  storage.clear();
  applyTransfer(storage, moved);
  assertEqual(Object.keys(contents()), [PROGRESS], "only valid data is written");
  assertEqual(
    Object.keys(JSON.parse(storage.getItem(PROGRESS)!).countries),
    ["PER"],
    "only the valid country survives",
  );
});

test("settings alone do not count as progress", () => {
  assert(
    !hasProgress(from({ "geomaster-timer-mode": "untimed" })),
    "nothing worth moving",
  );
});

test("a tab opened before the move does not overwrite it", () => {
  const incoming = from(full);

  useProgressStore.setState({ hydrated: false });
  useProgressStore.getState().hydrate();
  applyTransfer(storage, incoming);
  useProgressStore.getState().recordRun([{ iso: "PER", status: "correct" }]);

  const saved = JSON.parse(storage.getItem(PROGRESS)!);

  assertEqual(
    Object.keys(saved.countries).length,
    countries.length,
    "the moved countries are still there",
  );
  assertEqual(saved.runsCompleted, 42, "and the new run is added to them");
});

await runTests("Progress transfer checks");
