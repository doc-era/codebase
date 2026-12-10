import {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../database/models/customer-task.model';
import {
  APP_TIME_ZONE,
  calendarDate,
  daysBetween,
} from '../../../../../shared/utils/calendar-date';

const MONTHS_PER_RECURRENCE: Record<
  Exclude<CustomerTaskRecurrence, CustomerTaskRecurrence.NONE>,
  number
> = {
  [CustomerTaskRecurrence.MONTHLY]: 1,
  [CustomerTaskRecurrence.QUARTERLY]: 3,
  [CustomerTaskRecurrence.YEARLY]: 12,
};

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parseDay(day: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new Error(`Invalid calendar date: ${day}`);
  const [year, month, d] = [match[1], match[2], match[3]].map(Number);
  if (month < 1 || month > 12 || d < 1 || d > daysInMonth(year, month)) {
    throw new Error(`Invalid calendar date: ${day}`);
  }
  return { year, month, day: d };
}

const pad = (n: number, size = 2) => String(n).padStart(size, '0');

/**
 * The next due date of a repeating task: `dueDate` plus 1, 3 or 12 months.
 * When the target month is shorter the day is clamped to its last day;
 * `anchorDay` (the series' original day of month) restores the intended day
 * when `dueDate` is the last day of its month and the target month allows it (31/01 -> 28/02 -> 31/03). Without it the day of
 * `dueDate` is kept (28/02 -> 28/03).
 */
export function nextDueDate(
  dueDate: string,
  recurrence: Exclude<CustomerTaskRecurrence, CustomerTaskRecurrence.NONE>,
  anchorDay?: number,
): string {
  const months = MONTHS_PER_RECURRENCE[recurrence];
  if (!months) throw new Error(`Invalid recurrence: ${recurrence}`);
  if (
    anchorDay !== undefined &&
    (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31)
  ) {
    throw new Error(`Invalid anchor day: ${anchorDay}`);
  }
  const { year, month, day } = parseDay(dueDate);

  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  // The anchor only applies when the current day may have been clamped (last
  // day of its month); otherwise a member's edit of the day is respected.
  const wanted =
    anchorDay !== undefined && day === daysInMonth(year, month)
      ? Math.max(anchorDay, day)
      : day;
  const targetDay = Math.min(wanted, daysInMonth(targetYear, targetMonth));

  return `${pad(targetYear, 4)}-${pad(targetMonth)}-${pad(targetDay)}`;
}

/** Today's calendar day (YYYY-MM-DD) in São Paulo. */
export function todayForTasks(now: Date = new Date()): string {
  return calendarDate(now, APP_TIME_ZONE);
}

/** Whole days from `today` to `dueDate` (negative when past). */
export function daysUntil(dueDate: string, today: string): number {
  parseDay(dueDate);
  parseDay(today);
  return daysBetween(today, dueDate);
}

export function isOverdue(
  task: { status: CustomerTaskStatus | string; dueDate: string },
  today: string,
): boolean {
  return task.status === CustomerTaskStatus.OPEN && task.dueDate < today;
}
