import Link from "next/link";

/** Names only, to keep the landing on one screen. This site has no link. */
const PROJECTS: { href?: string; label: string }[] = [
  { href: "https://reeltalk.nhihadhassan.ca", label: "Reel Talk" },
  { label: "GeoMaster" },
  { href: "https://bhalo.nhihadhassan.ca", label: "Bhalo" },
  { href: "https://encore.nhihadhassan.ca", label: "Encore" },
  { href: "https://fairshare.nhihadhassan.ca", label: "FairShare" },
  { href: "https://budgetbuddy.nhihadhassan.ca", label: "BudgetBuddy" },
];

const linkClass =
  "inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:text-[#bae6fd] focus-visible:outline-2 focus-visible:outline-[#bae6fd]";
const pageLinkClass = `${linkClass} px-3 hover:underline`;

/** Links at the end of the landing screen, never over the map. The negative
 *  margins let the backing reach the screen edges, so the globe stays quiet
 *  behind the text. */
export function LandingFooter() {
  return (
    <footer data-globe-keep-clear className="-mx-4 -mb-6 -mt-4 self-stretch bg-[linear-gradient(rgba(5,8,12,0),rgba(5,8,12,0.92)_1.25rem)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 text-[13px] text-slate-300 sm:-mx-6 sm:-mb-8 sm:px-6">
      <nav aria-label="Progress and policies" className="flex justify-center text-sm">
        {/* Home-screen apps open here with no address bar, so this is
            their only way to paste a transfer code. */}
        <Link href="/move-progress" className={pageLinkClass}>
          Move progress
        </Link>
        <Link href="/privacy" className={pageLinkClass}>
          Privacy
        </Link>
        <Link href="/terms" className={pageLinkClass}>
          Terms
        </Link>
      </nav>
      <div className="flex flex-col items-center justify-center lg:flex-row lg:gap-x-8">
        <a
          href="https://www.nhihadhassan.ca"
          className={`${linkClass} font-medium text-slate-50 underline decoration-current/45 hover:decoration-current`}
        >
          Made by Nhihad Hassan, Toronto photographer
        </a>
        <div className="flex items-center gap-x-5">
          <p id="projects" className="font-semibold max-sm:hidden">
            Projects
          </p>
          <ul
            aria-labelledby="projects"
            className="grid grid-cols-3 justify-items-center gap-x-5 sm:flex"
          >
            {PROJECTS.map(({ href, label }) => (
              <li key={label}>
                {href ? (
                  <a href={href} className={linkClass}>
                    {label}
                  </a>
                ) : (
                  <span
                    aria-current="true"
                    className="inline-flex min-h-11 items-center font-medium text-slate-50"
                  >
                    {label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
