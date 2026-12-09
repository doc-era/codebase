import { ParseTextDatesUseCase } from './parse-text-dates.useCase';

/**
 * Pure date extraction from Portuguese document text. "Today" is pinned with
 * fake timers (only future dates are suggested, and dates without a year
 * resolve against it): 8 Dec 2026, midday in São Paulo.
 */
describe('ParseTextDatesUseCase', () => {
  const TODAY = new Date('2026-12-08T12:00:00-03:00');
  let useCase: ParseTextDatesUseCase;

  const parse = (text: string) => useCase.execute({ text });
  const dates = async (text: string) =>
    (await parse(text)).map((d) => d.dateString);

  beforeEach(() => {
    jest.useFakeTimers({ now: TODAY });
    useCase = new ParseTextDatesUseCase();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('formats', () => {
    it.each([
      ['dd/mm/aaaa', 'Vencimento: 15/03/2027', '2027-03-15'],
      [
        'dd/mm/aaaa with day ≤ 12 (not read as mm/dd)',
        'vence em 10/01/2027',
        '2027-01-10',
      ],
      ['dd.mm.aa', 'Emitido para pagamento em 10.03.27', '2027-03-10'],
      ['dd/mm/aa (two-digit year)', 'Validade 05/06/27', '2027-06-05'],
      ['ISO date', 'due 2027-03-15', '2027-03-15'],
      [
        '"15 de março de 2027"',
        'Prazo final: 15 de março de 2027.',
        '2027-03-15',
      ],
      ['upper case month', 'VENCIMENTO EM 15 DE MARÇO DE 2027', '2027-03-15'],
      [
        '"1º de janeiro de 2027"',
        'A partir de 1º de janeiro de 2027',
        '2027-01-01',
      ],
      ['abbreviated month', 'Entrega: 15 mar 2027', '2027-03-15'],
      [
        'abbreviated month with dot',
        'Entrega: 15 de mar. de 2027',
        '2027-03-15',
      ],
      ['abbreviated month, this year', 'Pagar até 20 dez. 2026', '2026-12-20'],
      ['leap day', 'Renovação em 29/02/2028', '2028-02-29'],
    ])('reads %s', async (_format, text, expected) => {
      expect(await dates(text)).toEqual([expected]);
    });

    it('resolves a day and month without a year to its next occurrence', async () => {
      // 8 Dec 2026 → "15 de janeiro" is next January
      expect(await dates('Entrega até 15 de janeiro')).toEqual(['2027-01-15']);
      expect(await dates('Entrega até 1 de janeiro')).toEqual(['2027-01-01']);
    });

    it('reads both ends of a range', async () => {
      expect(
        await dates('Vigência de 01/02/2027 a 31/01/2028, renovável.'),
      ).toEqual(['2027-02-01', '2028-01-31']);
      expect(await dates('Vigência: 01/02/2027 - 31/01/2028')).toEqual([
        '2027-02-01',
        '2028-01-31',
      ]);
      expect(await dates('Férias de 10 a 20 de março de 2027')).toEqual([
        '2027-03-10',
        '2027-03-20',
      ]);
    });
  });

  describe('what is not a suggested date', () => {
    it.each([
      ['31 February', 'Vencimento: 31/02/2027'],
      ['29 February of a non-leap year', 'Vencimento: 29/02/2027'],
      ['day 32', 'Vencimento: 32/01/2027'],
      ['month 13', 'Vencimento: 15/13/2027'],
    ])('ignores an impossible date (%s)', async (_case, text) => {
      expect(await parse(text)).toEqual([]);
    });

    it.each([
      ['CPF', 'CPF: 123.456.789-10'],
      ['CNPJ', 'CNPJ 12.345.678/0001-90'],
      ['RG', 'RG 12.345.678-9 SSP/SP'],
      ['phone', 'Telefone: (11) 3456-7890, ramal 12'],
      ['CEP', 'CEP 01310-100, São Paulo'],
      ['money', 'Valor: R$ 1.234,56'],
      ['law number', 'nos termos da Lei nº 14.133/2021 e da Lei 8.666/93'],
      ['CNJ process number', 'Processo nº 0001234-56.2027.8.26.0100'],
    ])('does not take a %s for a date', async (_case, text) => {
      expect(await parse(text)).toEqual([]);
    });

    it('drops past dates and today', async () => {
      expect(
        await dates(
          'Assinado em 01/12/2026, publicado em 08/12/2026, vence em 09/12/2026.',
        ),
      ).toEqual(['2026-12-09']);
    });

    it('drops two-digit years that resolve to the past century', async () => {
      expect(await parse('Emitido em 10.03.99')).toEqual([]);
    });

    it('returns nothing for empty or blank text', async () => {
      expect(await parse('')).toEqual([]);
      expect(await parse('   \n\t ')).toEqual([]);
      expect(await parse(undefined as unknown as string)).toEqual([]);
    });
  });

  describe('labels', () => {
    it.each([
      ['Data de vencimento: 15/03/2027', 'Vencimento'],
      ['O pagamento deverá ser feito em 15/03/2027', 'Vencimento'],
      ['Prazo para defesa: 15/03/2027', 'Prazo'],
      ['Data limite 15/03/2027', 'Prazo'],
      ['Validade: 15/03/2027', 'Validade'],
      ['Documento válido até 15/03/2027', 'Validade'],
      ['A licença expira em 15/03/2027', 'Validade'],
      ['Entrega prevista para 15/03/2027', 'Entrega'],
      ['Renovação automática em 15/03/2027', 'Renovação'],
      ['Término do contrato: 15/03/2027', 'Término'],
      ['Reunião marcada para 15/03/2027', 'Data Importante'],
    ])('labels "%s" as %s', async (text, label) => {
      const [result] = await parse(text);
      expect(result.labelSuggestion).toBe(label);
    });
  });

  describe('confidence', () => {
    it('is highest for a full date next to a keyword', async () => {
      const [result] = await parse('Vencimento: 15/03/2027');
      expect(result.confidenceScore).toBeCloseTo(0.9);
    });

    it('is lower without a year', async () => {
      // keyword (month name) + day/month certain, year inferred
      const [result] = await parse('Reunião em 15 de março');
      expect(result.dateString).toBe('2027-03-15');
      expect(result.confidenceScore).toBeCloseTo(0.8);
    });

    it('is lower without any keyword nearby', async () => {
      const [result] = await parse('Reunião marcada para 15/03/2027');
      expect(result.confidenceScore).toBeCloseTo(0.8);
    });

    it('never exceeds 1', async () => {
      const results = await parse(
        'Vencimento, prazo, validade e vigência: 15 de março de 2027',
      );
      expect(results.every((r) => r.confidenceScore <= 1)).toBe(true);
    });
  });

  describe('result shape', () => {
    it('returns one entry per date, earliest first, keeping the most confident', async () => {
      const results = await parse(
        [
          'Reunião marcada para 10/05/2027.',
          'x'.repeat(120),
          'Entrega do relatório em 01/04/2027.',
          'x'.repeat(120),
          'Vencimento da fatura: 10/05/2027.',
        ].join(' '),
      );

      expect(results.map((r) => r.dateString)).toEqual([
        '2027-04-01',
        '2027-05-10',
      ]);
      const may = results[1];
      expect(may.labelSuggestion).toBe('Vencimento');
      expect(may.confidenceScore).toBeCloseTo(0.9);
    });

    it('returns the date as a Date and as YYYY-MM-DD', async () => {
      const [result] = await parse('Vencimento: 15/03/2027');
      expect(result.dateString).toBe('2027-03-15');
      expect(result.date).toBeInstanceOf(Date);
      expect(result.date.getTime()).toBeGreaterThan(TODAY.getTime());
    });

    it('keeps ~50 characters of collapsed context around the date', async () => {
      const before = 'a'.repeat(80);
      const after = 'b'.repeat(80);
      const [result] = await parse(
        `${before}\n\n  Vencimento:\t15/03/2027  \n${after}`,
      );

      expect(result.contextText.startsWith('...')).toBe(true);
      expect(result.contextText.endsWith('...')).toBe(true);
      expect(result.contextText).toContain('Vencimento: 15/03/2027 b');
      expect(result.contextText).not.toMatch(/\s{2,}|\n|\t/);
      expect(result.contextText.length).toBeLessThanOrEqual(
        3 + 50 + 10 + 50 + 3,
      );
    });

    it('does not add ellipses when the whole text fits', async () => {
      const [result] = await parse('Vencimento: 15/03/2027');
      expect(result.contextText).toBe('Vencimento: 15/03/2027');
    });
  });

  it('handles a long document quickly', async () => {
    const paragraph =
      'Cláusula 5ª. O CONTRATANTE pagará R$ 1.234,56 mediante boleto, CPF 123.456.789-10, ' +
      'conforme o processo nº 0001234-56.2027.8.26.0100 e a Lei 8.666/93. ';
    const text = `${paragraph.repeat(5000)} Vencimento: 15/03/2027 ${paragraph.repeat(5000)}`;

    const started = performance.now();
    const results = await parse(text);
    const elapsed = performance.now() - started;

    expect(text.length).toBeGreaterThan(1_000_000);
    expect(results.map((r) => r.dateString)).toEqual(['2027-03-15']);
    expect(elapsed).toBeLessThan(5000);
  });
});
