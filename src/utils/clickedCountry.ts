/**
 * Which country a tap on the quiz map means. Very small countries are drawn
 * with a guide circle that is much bigger than their territory.
 *
 * The circle counts for the country being asked for. For any other country the
 * land under the finger wins, so tapping Italy inside the Vatican's circle is
 * still Italy; a circle over open water counts for its own country.
 */
export const resolveClickedCountry = ({
  targetIso,
  landIso,
  circleIsos,
}: {
  targetIso: string | null;
  landIso: string | null;
  circleIsos: string[];
}) => {
  if (targetIso && circleIsos.includes(targetIso)) {
    return targetIso;
  }

  return landIso ?? circleIsos[0] ?? null;
};
