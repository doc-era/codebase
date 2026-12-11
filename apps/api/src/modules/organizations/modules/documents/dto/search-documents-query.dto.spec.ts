import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { SearchDocumentsQueryDto } from './search-documents-query.dto';

const parse = async (query: Record<string, unknown>) => {
  const dto = plainToInstance(SearchDocumentsQueryDto, query);
  return { dto, errors: await validate(dto) };
};

describe('SearchDocumentsQueryDto', () => {
  it('turns a single departmentIds value into an array', async () => {
    const id = randomUUID();
    const { dto, errors } = await parse({ query: 'x', departmentIds: id });
    expect(errors).toHaveLength(0);
    expect(dto.departmentIds).toEqual([id]);
  });

  it('keeps repeated departmentIds as an array', async () => {
    const ids = [randomUUID(), randomUUID()];
    const { dto, errors } = await parse({ query: 'x', departmentIds: ids });
    expect(errors).toHaveLength(0);
    expect(dto.departmentIds).toEqual(ids);
  });

  it('leaves departmentIds undefined when absent', async () => {
    const { dto, errors } = await parse({ query: 'x' });
    expect(errors).toHaveLength(0);
    expect(dto.departmentIds).toBeUndefined();
  });

  it('rejects values that are not UUIDs', async () => {
    const { errors } = await parse({
      query: 'x',
      departmentIds: ["x') OR 1=1 --"],
    });
    expect(errors.map((e) => e.property)).toContain('departmentIds');
  });

  it('reports catalog keys as validation messages', async () => {
    const { errors } = await parse({ query: 'x', page: 0, limit: 500 });
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    expect(messages).toEqual(
      expect.arrayContaining([
        'validation.documents.pageMin',
        'validation.documents.limitMax',
      ]),
    );
  });
});
