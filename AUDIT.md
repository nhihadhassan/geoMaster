# GeoMaster audit, December 22, 2026

Audited at commit `38364ef`. The text describes that commit; **Status** says what happened since.

## Status

- **Findings 1 and 2:** fixed and merged in pull request 32.
- **Findings 3 to 7:** fixed in a follow-up change.
- **Security:** a test workflow, response headers and dependency updates were added. Requiring the
  check on `main` and restricting the Mapbox token are dashboard settings and are still to do. The
  workflow does not run the Playwright tests, which need a Mapbox token.
- **Maintenance:** `fuse.js` and the Supabase variables were removed. Splitting `MapContainer.tsx`,
  merging the three submit functions and upgrading `mapbox-gl` were not done.
- **Product:** unchanged. Israel's exclusion and the iPhone and VoiceOver pass need the owner.

## Health check

| Check | Result |
| --- | --- |
| Lint, TypeScript | Clean |
| `npm test` (data validation and unit suites) | Passed |
| Production build | Passed |
| Playwright (desktop and mobile emulation) | 57 passed, 3 skipped |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm audit` (including dev tools) | 9 (1 critical, 8 moderate) |
| Committed secrets (pattern scan of git history) | None found |

## Findings, most important first

"Reproduced" means I ran it. "From code" means I read it and did not trigger it.

### 1. Countries never asked are recorded as missed (High, reproduced, **fixed**)

In the Identify, Find on the map and Capital modes, giving up or running out of time records every
unasked country as missed. Giving up right after starting a World quiz records 196 of 196 as missed.
This skews "weak spots" and the "often missed" markers.

- Where: `src/hooks/useRecordQuizProgress.ts`, `buildRunOutcome`
- Fix: record only countries in `countryResults`, plus the one on screen if it was attempted.

### 2. Typing mode accepts a different country mid-word (High, reproduced with the matcher, **fixed**)

| Typing | Accepted on the way |
| --- | --- |
| Mongolia | Congo, at "Mongo" (fuzzy) |
| Australia | Austria, at "Austra" (fuzzy) |
| Nigeria | Niger |
| Guinea-Bissau | Guinea |
| Dominican Republic | Dominica |
| Ukraine | United Kingdom, at "Uk" |

The input clears, so the intended name has to be typed again, and the player gets credit (and
mastery) for a country they did not name.

- Where: `src/components/game/TypeToFillInput.tsx`, `handleChange`; `src/utils/countryMatcher.ts`
- Fix: do not auto-accept fuzzy matches while typing. When the text could still become another
  remaining name, wait for Enter or a short pause.

### 3. Map error box never goes away (Medium, from code)

Any Mapbox error, including one failed tile, shows a red box with the raw message. It is cleared
only by the Retry button of the separate fatal-error screen.

- Where: `src/components/map/MapContainer.tsx`, `createdMap.on("error")`

### 4. Tiny countries cannot be tapped inside their guide circle (Medium, from code)

Small countries get a circle guide, but Find on the map only hit-tests the country polygon.

- Where: `MapContainer.tsx`, `handleClick`

### 5. Photo credits are incomplete (Medium, legal; partly checked)

Every featured photo is credited only as "Wikimedia Commons", and the stored `sourceUrl` is never
shown. Many Commons licenses require the author and license. I did not check each file's license.

- Where: `src/data/featuredCountryImages.ts`, `src/components/game/CountryEducationCard.tsx`

### 6. Setup button sits under the answer box (Medium-low, reproduced)

At 1024x768 the "Regions / Mode" button overlaps the answer box by 20px and part of its label is
hidden.

### 7. Smaller items

- Three featured photos return 404: El Salvador, Kyrgyzstan and Palau (checked: the other 193
  photos and all 196 flags resolve). The card hides a photo that fails to load.
- The answer box is not focused after Start on desktop, so the first keystrokes are lost (reproduced).
- In focused-practice runs, fuzzy matching can accept a different real country that is not in the
  set: with only Ireland in the pool, "Iceland" matches it (reproduced with the matcher).
- The "Initializing terrain engine..." overlay only turns transparent, so screen readers can still
  read it after the map loads (from code).
- There is no `error.tsx`; a render error outside the map has no branded fallback (from code).

## Security and operations

- **No CI.** There are no workflow files and `main` requires no status checks, so pull requests can
  merge without tests running.
- **Dev-dependency alerts.** Production dependencies are clean. PRs #30 and #31 are open for
  `cross-spawn` and `minimatch`; `semver` still needs `npm audit fix`. The critical `cross-spawn`
  advisories are Windows-only.
- **Response headers.** The live site sends HSTS but no Content-Security-Policy, frame protection,
  `X-Content-Type-Options` or `Referrer-Policy`. Add them in `next.config.ts`.
- **Mapbox token.** It is public by design. Check in the Mapbox dashboard that it is URL-restricted
  (I could not check).

## Maintenance

- `fuse.js` is listed as a dependency but never imported.
- `.env.local.example` lists Supabase variables that no code reads.
- `MapContainer.tsx` is about 3,000 lines. The three answer-submission functions in `gameStore.ts`
  are near copies of each other.
- `mapbox-gl` is at 3.23.1; 3.37.1 is available.

## Product notes

- Israel is deliberately excluded from the quiz (the validator enforces it), so typing it says
  "No country found". The README and UI do not mention the choice.
- The iPhone Safari and VoiceOver acceptance pass is still marked pending.

## Not covered

A physical iPhone or VoiceOver, Lighthouse scores, fact-checking of country stories and hints, and
the marketing documents.
