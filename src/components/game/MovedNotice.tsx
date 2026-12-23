"use client";

import { useSyncExternalStore } from "react";
import { emeraldCtaClass } from "@/components/game/QuizCta";
import { NEW_SITE_URL, OLD_SITE_URL } from "@/config/site";
import {
  hasProgress,
  isHomeScreenApp,
  readBrowserProgress,
} from "@/utils/progressTransfer";

const NEW_HOST = new URL(NEW_SITE_URL).host;

type Situation = "elsewhere" | "nothing-saved" | "browser" | "home-screen-app";

const readSituation = (): Situation => {
  if (window.location.origin !== OLD_SITE_URL) {
    return "elsewhere";
  }

  const own = readBrowserProgress();

  if (!own || !hasProgress(own)) {
    return "nothing-saved";
  }

  return isHomeScreenApp() ? "home-screen-app" : "browser";
};

const subscribe = () => () => {};

/** Tells players at the old address about the new one. The old address is
 *  never redirected, because their progress is only readable from there. */
export function MovedNotice() {
  const situation = useSyncExternalStore<Situation>(
    subscribe,
    readSituation,
    () => "elsewhere",
  );

  if (situation === "elsewhere") {
    return null;
  }

  const saved = situation !== "nothing-saved";

  return (
    <aside
      aria-labelledby="moved-heading"
      data-globe-keep-clear
      className="relative z-20 mb-4 mt-5 flex w-full max-w-md flex-col items-center gap-3 rounded-3xl border border-cyan-100/20 bg-[#071018]/92 p-4 [@media(max-height:500px)]:mb-0 [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:max-w-2xl [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:text-left"
    >
      <div className="flex-1">
        <h2 id="moved-heading" className="text-base font-semibold text-slate-50">
          GeoMaster has moved
        </h2>
        <p className="mt-1 text-sm leading-5 text-slate-300">
          Play at{" "}
          {situation === "browser" ? (
            <a
              href={NEW_SITE_URL}
              className="text-cyan-200 underline underline-offset-4"
            >
              {NEW_HOST}
            </a>
          ) : (
            NEW_HOST
          )}{" "}
          from now on.
          {saved ? " Bring your progress with you. It stays here too." : ""}
        </p>
      </div>
      <a
        href={saved ? "/move-progress" : NEW_SITE_URL}
        className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-200/80 focus:ring-offset-2 focus:ring-offset-[#05080c] ${emeraldCtaClass}`}
      >
        {saved ? "Move my progress" : "Go to the new address"}
      </a>
    </aside>
  );
}
