import {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../database/models/customer-task.model';
import { daysUntil, isOverdue, nextDueDate, todayForTasks } from './task-dates';

describe('task-dates', () => {
  describe('nextDueDate', () => {
    it.each([
      ['2027-01-31', CustomerTaskRecurrence.MONTHLY, 31, '2027-02-28'],
      ['2027-02-28', CustomerTaskRecurrence.MONTHLY, 31, '2027-03-31'],
      ['2028-01-31', CustomerTaskRecurrence.MONTHLY, 31, '2028-02-29'],
      ['2026-11-30', CustomerTaskRecurrence.QUARTERLY, 30, '2027-02-28'],
      ['2027-12-15', CustomerTaskRecurrence.YEARLY, 15, '2028-12-15'],
      ['2028-02-29', CustomerTaskRecurrence.YEARLY, 29, '2029-02-28'],
      ['2027-03-10', CustomerTaskRecurrence.MONTHLY, 31, '2027-04-10'],
      ['2027-03-20', CustomerTaskRecurrence.MONTHLY, 10, '2027-04-20'],
      ['2026-12-31', CustomerTaskRecurrence.QUARTERLY, 31, '2027-03-31'],
    ] as const)('%s %s anchor %s -> %s', (due, rec, anchor, expected) => {
      expect(nextDueDate(due, rec, anchor)).toBe(expected);
    });

    it('without anchorDay continues from the clamped day', () => {
      expect(nextDueDate('2027-02-28', CustomerTaskRecurrence.MONTHLY)).toBe(
        '2027-03-28',
      );
    });

    it.each([NaN, 0, 32, 1.5])('throws on invalid anchorDay %s', (anchor) => {
      expect(() =>
        nextDueDate('2027-01-31', CustomerTaskRecurrence.MONTHLY, anchor),
      ).toThrow();
    });

    it('rolls over the year', () => {
      expect(nextDueDate('2026-12-10', CustomerTaskRecurrence.MONTHLY)).toBe(
        '2027-01-10',
      );
    });

    it('throws on a malformed or impossible date', () => {
      expect(() =>
        nextDueDate('2027-13-01', CustomerTaskRecurrence.MONTHLY),
      ).toThrow();
      expect(() =>
        nextDueDate('2027-02-30', CustomerTaskRecurrence.MONTHLY),
      ).toThrow();
      expect(() =>
        nextDueDate('27-1-1', CustomerTaskRecurrence.MONTHLY),
      ).toThrow();
    });
  });

  it('todayForTasks uses the São Paulo day', () => {
    expect(todayForTasks(new Date('2026-12-11T02:30:00Z'))).toBe('2026-12-10');
  });

  it('daysUntil counts calendar days', () => {
    expect(daysUntil('2026-12-13', '2026-12-10')).toBe(3);
    expect(daysUntil('2026-12-09', '2026-12-10')).toBe(-1);
  });

  describe('isOverdue', () => {
    it('is true only for open tasks past due', () => {
      const today = '2026-12-10';
      expect(
        isOverdue(
          { status: CustomerTaskStatus.OPEN, dueDate: '2026-12-09' },
          today,
        ),
      ).toBe(true);
      expect(
        isOverdue(
          { status: CustomerTaskStatus.OPEN, dueDate: '2026-12-10' },
          today,
        ),
      ).toBe(false);
      expect(
        isOverdue(
          { status: CustomerTaskStatus.DONE, dueDate: '2026-12-09' },
          today,
        ),
      ).toBe(false);
    });
  });
});
