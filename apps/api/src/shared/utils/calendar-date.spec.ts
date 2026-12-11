import {
  addDays,
  calendarDate,
  daysBetween,
  formatCalendarDay,
  lastMonths,
} from './calendar-date';

describe('calendar-date', () => {
  it('reads the day in São Paulo, not in the server time zone', () => {
    // 23:30 on Dec 8 in São Paulo is already Dec 9 in UTC
    expect(calendarDate(new Date('2026-12-09T02:30:00Z'))).toBe('2026-12-08');
    expect(calendarDate(new Date('2026-12-09T03:00:00Z'))).toBe('2026-12-09');
    expect(calendarDate(new Date('2026-12-09T02:30:00Z'), 'UTC')).toBe(
      '2026-12-09',
    );
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-08', 30)).toBe('2027-01-07');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole days between calendar dates', () => {
    expect(daysBetween('2026-12-08', '2026-12-08')).toBe(0);
    expect(daysBetween('2026-12-08', '2026-12-07')).toBe(-1);
    expect(daysBetween('2026-12-08', '2027-01-08')).toBe(31);
  });

  it('lists the last months without skipping short ones (31st, leap years)', () => {
    expect(lastMonths('2026-12-31', 6)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(lastMonths('2027-03-31', 3)).toEqual([
      '2027-01',
      '2027-02',
      '2027-03',
    ]);
  });

  it('formats a calendar day in the reader locale without shifting it', () => {
    expect(formatCalendarDay('2026-03-01', 'pt-BR')).toBe('01/03/2026');
    expect(formatCalendarDay('2026-03-01', 'en')).toBe('03/01/2026');
    // Not moved to the previous day by a negative UTC offset
    const tz = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    try {
      expect(formatCalendarDay('2026-01-01', 'en')).toBe('01/01/2026');
    } finally {
      process.env.TZ = tz;
    }
  });
});
