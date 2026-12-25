import { summarizeWeekSteps } from '../health';

describe('summarizeWeekSteps', () => {
  it('returns zeroed summary for an empty array', () => {
    expect(summarizeWeekSteps([])).toEqual({
      days: [],
      total: 0,
      average: 0,
    });
  });

  it('computes total and rounded daily average without mutating input', () => {
    const input = [
      { date: '2026-12-19', steps: 6000 },
      { date: '2026-12-20', steps: 8000 },
      { date: '2026-12-21', steps: 10000 },
      { date: '2026-12-22', steps: 7500 },
      { date: '2026-12-23', steps: 9200 },
      { date: '2026-12-24', steps: 4300 },
      { date: '2026-12-25', steps: 5000 },
    ];

    const summary = summarizeWeekSteps(input);
    expect(summary.total).toBe(50000);
    expect(summary.average).toBe(Math.round(50000 / 7));
    expect(summary.days).toEqual(input);
    expect(summary.days).not.toBe(input);
  });

  it('clamps negative or non-finite step counts to 0', () => {
    const summary = summarizeWeekSteps([
      { date: '2026-12-24', steps: -500 },
      { date: '2026-12-25', steps: Number.NaN },
      { date: '2026-12-26', steps: 9000 },
    ]);

    expect(summary).toEqual({
      days: [
        { date: '2026-12-24', steps: 0 },
        { date: '2026-12-25', steps: 0 },
        { date: '2026-12-26', steps: 9000 },
      ],
      total: 9000,
      average: 3000,
    });
  });
});
