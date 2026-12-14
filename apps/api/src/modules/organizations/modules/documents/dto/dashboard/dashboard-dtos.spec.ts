import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetImportantDatesQueryDto } from './get-important-dates-query.dto';
import { GetRecentActivitiesQueryDto } from './get-recent-activities-query.dto';

const messages = async (cls: any, query: Record<string, unknown>) => {
  const errors = await validate(plainToInstance(cls, query));
  return errors.flatMap((e) => Object.values(e.constraints ?? {}));
};

describe('dashboard query DTOs', () => {
  it('reports catalog keys for important dates', async () => {
    expect(
      await messages(GetImportantDatesQueryDto, {
        type: 'x',
        limit: 0,
        startDate: 'a',
        endDate: 'b',
      }),
    ).toEqual(
      expect.arrayContaining([
        'validation.dashboard.typeEnum',
        'validation.dashboard.limitMin',
        'validation.dashboard.startDateFormat',
        'validation.dashboard.endDateFormat',
      ]),
    );
    expect(await messages(GetImportantDatesQueryDto, { limit: 1.5 })).toContain(
      'validation.dashboard.limitInt',
    );
    expect(await messages(GetImportantDatesQueryDto, { limit: 500 })).toContain(
      'validation.dashboard.limitMax',
    );
  });

  it('reports catalog keys for recent activities', async () => {
    expect(
      await messages(GetRecentActivitiesQueryDto, { limit: 0, days: 0 }),
    ).toEqual(
      expect.arrayContaining([
        'validation.dashboard.limitMin',
        'validation.dashboard.daysMin',
      ]),
    );
    expect(
      await messages(GetRecentActivitiesQueryDto, { limit: 1.5, days: 1.5 }),
    ).toEqual(
      expect.arrayContaining([
        'validation.dashboard.limitInt',
        'validation.dashboard.daysInt',
      ]),
    );
    expect(
      await messages(GetRecentActivitiesQueryDto, { limit: 500, days: 500 }),
    ).toEqual(
      expect.arrayContaining([
        'validation.dashboard.limitMax',
        'validation.dashboard.daysMax',
      ]),
    );
  });
});
