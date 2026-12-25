/** Pure health & step summary helpers — no React or Expo imports. */

/** Summarizes a sequence of daily step records into normalized days, total steps, and daily average. */
export function summarizeWeekSteps(
  days: readonly { date: string; steps: number }[],
): { days: { date: string; steps: number }[]; total: number; average: number } {
  const normalizedDays = days.map((day) => ({
    date: day.date,
    steps: Number.isFinite(day.steps) && day.steps > 0 ? Math.round(day.steps) : 0,
  }));

  const total = normalizedDays.reduce((sum, day) => sum + day.steps, 0);
  const average = normalizedDays.length > 0 ? Math.round(total / normalizedDays.length) : 0;

  return {
    days: normalizedDays,
    total,
    average,
  };
}
