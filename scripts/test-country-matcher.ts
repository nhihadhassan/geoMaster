import { countries } from "../src/data/countries.ts";
import { findCountryMatch, matchWhileTyping } from "../src/utils/countryMatcher.ts";

const cases: Array<[string, string | null]> = [
  ["Brazil", "BRA"],
  ["Brasil", "BRA"],
  ["Brazl", "BRA"],
  ["Brazi", null],
  ["Canada", "CAN"],
  ["Canad", null],
  ["Mexico", "MEX"],
  ["Mexcio", "MEX"],
  ["Mexic", null],
  ["United States", "USA"],
  ["USA", "USA"],
  ["US", "USA"],
  ["America", null],
  ["St Lucia", "LCA"],
  ["Trinidad", "TTO"],
  ["Antigua", "ATG"],
  ["St Kitts", "KNA"],
  ["St Vincent", "VCT"],
  ["Vatican", "VAT"],
  ["Czech Republic", "CZE"],
  ["Bosnia", "BIH"],
  ["Macedonia", "MKD"],
  ["Central African Republic", "CAF"],
  ["CAR", "CAF"],
  ["CARS", null],
  ["UK", "GBR"],
  ["Sao Tome", "STP"],
  ["Ivory Coast", "CIV"],
  ["DRC", "COD"],
  ["Congo Brazzaville", "COG"],
  ["Cape Verde", "CPV"],
  ["Swaziland", "SWZ"],
  ["UAE", "ARE"],
  ["DPRK", "PRK"],
  ["Burma", "MMR"],
  ["East Timor", "TLS"],
  ["PNG", "PNG"],
  ["NZ", "NZL"],
  ["Liechtenstien", "LIE"],
  ["Kyrgystan", "KGZ"],
  ["Turkmenstan", "TKM"],
  ["Tajikstan", "TJK"],
];

const failures = cases
  .map(([input, expected]) => {
    const actual = findCountryMatch(input, countries)?.country.iso_a3 ?? null;

    return actual === expected ? null : { input, expected, actual };
  })
  .filter(Boolean);

if (failures.length > 0) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}

// A real country outside the quiz is not a typo for one inside it.
const onlyIreland = countries.filter((country) => country.iso_a3 === "IRL");

if (findCountryMatch("Iceland", onlyIreland, countries)) {
  console.error("Iceland was read as a typo for Ireland");
  process.exit(1);
}

// Typing any country's name out in full must never take a different country
// before the player finishes it, unless they stop or press Enter.
const stolen = countries.flatMap((country) =>
  Array.from({ length: country.name.length }, (_, index) =>
    country.name.slice(0, index + 1),
  ).flatMap((typed) => {
    const match = matchWhileTyping(typed, countries, countries);

    return match?.accept === "now" && match.country.iso_a3 !== country.iso_a3
      ? [`${country.name}: "${typed}" takes ${match.country.name}`]
      : [];
  }),
);

const typingCases: Array<[string, string, "now" | "pause" | "enter"]> = [
  ["Niger", "NER", "pause"],
  ["Nigeria", "NGA", "now"],
  ["Guinea", "GIN", "pause"],
  ["Dominica", "DMA", "pause"],
  ["UK", "GBR", "pause"],
  ["Mongo", "COG", "enter"],
  ["Austra", "AUT", "enter"],
  ["Brazil", "BRA", "now"],
  ["Brazl", "BRA", "now"],
];

const typingFailures = typingCases.filter(([input, iso, accept]) => {
  const match = matchWhileTyping(input, countries, countries);

  return match?.country.iso_a3 !== iso || match.accept !== accept;
});

if (stolen.length > 0 || typingFailures.length > 0) {
  console.error(JSON.stringify({ stolen, typingFailures }, null, 2));
  process.exit(1);
}

console.log(
  `Matcher checks passed (${cases.length + typingCases.length} cases, ${countries.length} names typed out).`,
);
