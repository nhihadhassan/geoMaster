"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-[#05080c] px-5 py-10 text-center text-white">
      <section className="flex max-w-md flex-col items-center">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-cyan-100/68">
          GeoMaster
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="mt-4 text-sm leading-6 text-slate-300">
          Your saved progress is still on this device. Try again, or reload the
          page.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="mt-7 min-h-11 rounded-full border border-cyan-100/30 bg-cyan-300/14 px-6 text-sm font-semibold text-cyan-50"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
