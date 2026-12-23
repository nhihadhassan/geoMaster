"use client";

import { useEffect, useId, useState } from "react";
import { NEW_SITE_URL, OLD_SITE_URL } from "@/config/site";
import {
  applyTransfer,
  fromText,
  hasProgress,
  isHomeScreenApp,
  mergeTransfers,
  readBrowserProgress,
  readTransfer,
  summarize,
  toBackup,
  toCode,
  TransferError,
  type Transfer,
} from "@/utils/progressTransfer";

const NEW_HOST = new URL(NEW_SITE_URL).host;
// Longer links are cut off by some messaging apps and browsers.
const MAX_LINK_LENGTH = 30_000;

const focusClass =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05080c]";
// "!" because PolicyPage styles every link inside it as underlined text.
const primaryClass = `inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-300 px-6 py-3 text-center font-semibold leading-5 text-slate-950! no-underline! transition hover:bg-emerald-200 disabled:opacity-60 ${focusClass}`;
const secondaryClass = `inline-flex min-h-11 items-center justify-center rounded-full border border-cyan-100/24 bg-[#071018] px-6 py-3 text-center font-semibold leading-5 text-cyan-50 transition hover:border-cyan-100/40 disabled:opacity-60 ${focusClass}`;
const buttonRowClass = "mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap";

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

function SendProgress() {
  const [own, setOwn] = useState<Transfer | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [homeScreenApp, setHomeScreenApp] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let current = true;

    const load = async () => {
      const transfer = readBrowserProgress();
      const nextCode =
        transfer && hasProgress(transfer) ? await toCode(transfer) : null;

      if (current) {
        setOwn(transfer);
        setCode(nextCode);
        setHomeScreenApp(isHomeScreenApp());
        setReady(true);
      }
    };
    // Coming back from a quiz in another tab: offer the newest progress.
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    void load();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      current = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!ready) {
    return <p>Looking for saved progress…</p>;
  }

  if (!own || !code) {
    return (
      <p>
        There is no saved progress in this browser. If you play in another
        browser, or from an icon on your home screen, open this page there.
      </p>
    );
  }

  const stats = summarize(own);
  const link = `${NEW_SITE_URL}/move-progress#${code}`;
  const linkFits = !homeScreenApp && link.length <= MAX_LINK_LENGTH;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage(
        homeScreenApp
          ? "Code copied. Now follow steps 2 and 3."
          : `Code copied. Open ${NEW_HOST}/move-progress and paste it there.`,
      );
    } catch {
      setMessage(
        "This browser would not copy the code. Save a backup file instead.",
      );
    }
  };

  const saveBackup = () => {
    const url = URL.createObjectURL(
      new Blob([toBackup(own)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `geomaster-progress-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    // Safari needs the address to outlive the click.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage("Backup file saved to your downloads.");
  };

  return (
    <section aria-labelledby="send-heading">
      <h2 id="send-heading">Saved in this browser</h2>
      <p>
        <strong>{plural(stats.played, "country", "countries")}</strong> played,{" "}
        <strong>{stats.mastered}</strong> mastered,{" "}
        <strong>{plural(stats.quizzes, "quiz", "quizzes")}</strong> finished,
        and a best daily streak of{" "}
        <strong>{plural(stats.bestStreak, "day")}</strong>.
        {stats.unfinishedQuiz ? " You also have an unfinished quiz." : ""}
      </p>
      {homeScreenApp ? (
        <>
          <p>To carry it to a new GeoMaster icon on your home screen:</p>
          <ol className="mt-4 list-decimal pl-5">
            <li>Copy the transfer code below.</li>
            <li>
              Open {NEW_HOST} in your browser and add it to your home screen.
            </li>
            <li>
              Open the new icon, choose <strong>Move progress</strong> at the
              bottom, and paste the code.
            </li>
          </ol>
          <p>Nothing is deleted here. Keep this icon until you have checked.</p>
        </>
      ) : (
        <p>
          {linkFits
            ? `Open ${NEW_HOST} with your progress. You can check it there before anything is saved.`
            : `Copy the code, then paste it at ${NEW_HOST}/move-progress.`}{" "}
          Nothing is deleted here.
        </p>
      )}
      <div className={buttonRowClass}>
        {linkFits ? (
          <a href={link} className={primaryClass}>
            Move my progress
          </a>
        ) : null}
        <button
          type="button"
          onClick={copyCode}
          className={linkFits ? secondaryClass : primaryClass}
        >
          Copy transfer code
        </button>
        <button type="button" onClick={saveBackup} className={secondaryClass}>
          Save a backup file
        </button>
      </div>
      <p role="status" className="min-h-7">
        {message}
      </p>
    </section>
  );
}

function ReceiveProgress() {
  const fieldId = useId();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [incoming, setIncoming] = useState<Transfer | null>(null);
  const [current, setCurrent] = useState<Transfer | null>(null);
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [message, setMessage] = useState("");

  const review = async (input: string) => {
    setError("");
    setMessage("");
    setUndo(null);

    try {
      const transfer = await fromText(input);

      setCurrent(readBrowserProgress());
      setIncoming(transfer);
    } catch (problem) {
      setIncoming(null);
      setError(
        problem instanceof TransferError
          ? problem.message
          : "That could not be read. Try again, or use a backup file.",
      );
    }
  };

  useEffect(() => {
    const readLink = () => {
      const code = window.location.hash.slice(1);

      if (!code) {
        return;
      }

      // Keep the progress out of the address bar, history and bookmarks.
      window.history.replaceState(null, "", window.location.pathname);
      void review(code);
    };

    // After hydration, so clearing the address does not race the router.
    const timeoutId = window.setTimeout(readLink, 0);

    window.addEventListener("hashchange", readLink);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("hashchange", readLink);
    };
  }, []);

  const save = () => {
    if (!incoming) {
      return;
    }

    try {
      const putBack = applyTransfer(window.localStorage, incoming);
      const stats = summarize(readTransfer(window.localStorage));

      setUndo(() => putBack);
      setIncoming(null);
      setText("");
      setMessage(
        `Your progress is here: ${plural(stats.played, "country", "countries")} played, ${stats.mastered} mastered, best daily streak ${plural(stats.bestStreak, "day")}.`,
      );
    } catch (problem) {
      setError(
        problem instanceof TransferError
          ? problem.message
          : "This browser is blocking saved data, so nothing was changed.",
      );
    }
  };

  const putBack = () => {
    undo?.();
    setUndo(null);
    setMessage("Undone. This browser is back to how it was.");
  };

  const incomingStats = incoming ? summarize(incoming) : null;
  const currentStats = current ? summarize(current) : null;
  const afterStats = incoming
    ? summarize(current ? mergeTransfers(current, incoming) : incoming)
    : null;

  return (
    <section aria-labelledby="receive-heading">
      <h2 id="receive-heading">Bring progress here</h2>
      <div aria-live="polite">
        {error ? <p className="text-amber-200">{error}</p> : null}
        {message ? <p>{message}</p> : null}
        {incomingStats && afterStats ? (
          <>
            <p>
              Check this looks like yours. Nothing is saved until you add it,
              and progress already here is kept.
            </p>
            <table className="mt-5 w-full text-left tabular-nums">
              <thead className="text-sm text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    <span className="sr-only">Progress</span>
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">Here now</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Coming in</th>
                  <th scope="col" className="py-2 font-medium">After</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Countries played", "played"],
                    ["Countries mastered", "mastered"],
                    ["Quizzes finished", "quizzes"],
                    ["Daily streak", "streak"],
                    ["Best daily streak", "bestStreak"],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key} className="border-t border-cyan-100/12">
                    <th scope="row" className="py-2 pr-3 font-normal">{label}</th>
                    <td className="py-2 pr-3">{currentStats?.[key] ?? 0}</td>
                    <td className="py-2 pr-3">{incomingStats[key]}</td>
                    <td className="py-2 font-semibold text-slate-50">
                      {afterStats[key]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {incomingStats.unfinishedQuiz ? (
              <p>
                {currentStats?.unfinishedQuiz
                  ? "Both have an unfinished quiz. The one already here is kept."
                  : "Your unfinished quiz comes too."}
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      {incoming ? (
        <div className={buttonRowClass}>
          <button type="button" onClick={save} className={primaryClass}>
            Add this progress
          </button>
          <button
            type="button"
            onClick={() => {
              setIncoming(null);
              setError("");
            }}
            className={secondaryClass}
          >
            Cancel
          </button>
        </div>
      ) : undo ? (
        <div className={buttonRowClass}>
          {/* A full page load, so the game starts from what was just saved. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className={primaryClass}>
            Play GeoMaster
          </a>
          <button type="button" onClick={putBack} className={secondaryClass}>
            Undo
          </button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void review(text);
          }}
        >
          <p>
            <label htmlFor={`${fieldId}-code`}>Transfer code</label>
          </p>
          <textarea
            id={`${fieldId}-code`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={4}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={`mt-2 w-full rounded-2xl border border-cyan-100/24 bg-[#071018] p-4 font-mono text-base text-slate-50 ${focusClass}`}
          />
          <div className={buttonRowClass}>
            <button type="submit" className={primaryClass}>
              Check code
            </button>
          </div>
          <p>
            <label htmlFor={`${fieldId}-file`}>Or choose a backup file</label>
          </p>
          <input
            id={`${fieldId}-file`}
            type="file"
            accept=".json,application/json"
            onChange={async (event) => {
              const input = event.target;
              const file = input.files?.[0];

              if (!file) {
                return;
              }

              // Anything larger cannot be a backup, so do not read it.
              await review(file.size > 1_000_000 ? "too large" : await file.text());
              // Lets the same file be chosen again after an error.
              input.value = "";
            }}
            className={`mt-2 block min-h-11 w-full rounded-2xl text-sm file:mr-4 file:min-h-11 file:rounded-full file:border file:border-solid file:border-cyan-100/24 file:bg-[#071018] file:px-6 file:font-semibold file:text-cyan-50 ${focusClass}`}
          />
        </form>
      )}
    </section>
  );
}

/** Sends from the old address, receives at the new one, and does both on any
 *  other host (previews and local builds). */
export function MoveProgress() {
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    // Read after mount so the server and first client render agree.
    const timeoutId = window.setTimeout(
      () => setOrigin(window.location.origin),
      0,
    );

    return () => window.clearTimeout(timeoutId);
  }, []);

  if (!origin) {
    return null;
  }

  return (
    <>
      <p>
        GeoMaster saves your progress in your browser, not in an account, so it
        does not follow you to a new address by itself.
      </p>
      {origin === NEW_SITE_URL ? null : <SendProgress />}
      {origin === OLD_SITE_URL ? null : <ReceiveProgress />}
    </>
  );
}
