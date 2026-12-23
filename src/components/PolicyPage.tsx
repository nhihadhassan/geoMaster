import Link from "next/link";
import type { ReactNode } from "react";

// The body never scrolls (the map is full-bleed), so this page scrolls itself.
export function PolicyPage({ children }: { children: ReactNode }) {
  return (
    <div className="h-dvh overflow-y-auto bg-[#05080c] text-slate-300">
      <div className="mx-auto max-w-2xl px-5 pb-20 pt-6 leading-7 [&_a]:text-cyan-200 [&_a]:underline [&_a]:underline-offset-4 [&_h1]:mt-4 [&_h1]:text-4xl [&_h1]:font-semibold [&_h1]:text-slate-50 [&_h2]:mt-9 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-50 [&_li]:mt-2 [&_p]:mt-4 [&_strong]:text-slate-50 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
        <Link href="/" className="inline-flex min-h-11 items-center">
          Back to GeoMaster
        </Link>
        <main>{children}</main>
      </div>
    </div>
  );
}
