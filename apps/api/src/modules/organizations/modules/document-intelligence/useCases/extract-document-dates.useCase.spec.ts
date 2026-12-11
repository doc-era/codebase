import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createDocumentContent } from '../../../../../../tests/factories/documentContent.factory';
import { createOcrScenario } from '../../../../../../tests/helpers/document-intelligence';
import SuggestedDocumentDate from '../../../../../database/models/suggested-document-date.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import { SuggestedDateStatus } from '../../../../../shared/enums/suggested-date-status.enum';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentSuggestedDateCreatedPublisher } from '../events/documentSuggestedDateCreated.publisher';
import { ExtractDocumentDatesUseCase } from './extract-document-dates.useCase';
import { ParseTextDatesUseCase } from './parse-text-dates.useCase';

/**
 * Dates in the fixtures are in 2099 so "only future dates" holds whatever
 * the wall clock says; parsing itself is covered with a pinned clock in
 * parse-text-dates.useCase.spec.ts.
 */
describe('ExtractDocumentDatesUseCase', () => {
  let module: TestingModule;
  let useCase: ExtractDocumentDatesUseCase;
  let sequelize: Sequelize;
  let amqp: jest.Mocked<AmqpConnection>;

  const CONTRACT_TEXT = [
    'CONTRATO DE PRESTAÇÃO DE SERVIÇOS',
    'Contratante: ACME Ltda, CNPJ 12.345.678/0001-90.',
    'Vigência: 01/02/2099 - 31/01/2100.',
    'O pagamento da primeira parcela vence em 10/02/2099.',
    'Assinado em São Paulo, 05/01/2020.',
  ].join('\n');

  const scenarioWithText = async (extractedText: string | null) => {
    const scenario = await createOcrScenario();
    await createDocumentContent({
      data: {
        documentVersionId: scenario.version.id,
        extractedText,
        ocrStatus: OcrStatus.COMPLETED,
      },
    });
    return scenario;
  };

  const extract = (scenario: Awaited<ReturnType<typeof scenarioWithText>>) =>
    sequelize.transaction((transaction) =>
      useCase.execute(
        {
          documentVersionId: scenario.version.id,
          organizationId: scenario.organization.id,
        },
        transaction,
      ),
    );

  const suggestionsOf = (documentVersionId: string) =>
    SuggestedDocumentDate.findAll({
      where: { documentVersionId },
      order: [['suggested_date', 'ASC']],
    });

  const suggestedCreatedPublishes = (documentVersionId: string) =>
    amqp.publish.mock.calls
      .filter(
        ([, routingKey, message]) =>
          routingKey === 'document.date.suggested.created' &&
          (message as { documentVersionId: string }).documentVersionId ===
            documentVersionId,
      )
      // Exchange, routing key and body (not the AMQP properties)
      .map(([exchange, routingKey, message]) => [
        exchange,
        routingKey,
        message,
      ]);

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ExtractDocumentDatesUseCase,
        ParseTextDatesUseCase,
        DocumentSuggestedDateCreatedPublisher,
      ],
    }).compile();

    useCase = module.get(ExtractDocumentDatesUseCase);
    sequelize = module.get(Sequelize);
    amqp = module.get(AmqpConnection);
  });

  afterAll(async () => {
    await module.close();
  });

  it('saves the future dates of the text as pending suggestions of the document', async () => {
    const scenario = await scenarioWithText(CONTRACT_TEXT);

    const result = await extract(scenario);

    expect(result).toEqual({ datesFound: 3, datesSaved: 3 });
    const suggestions = await suggestionsOf(scenario.version.id);
    expect(suggestions.map((s) => s.suggestedDate)).toEqual([
      '2099-02-01',
      '2099-02-10',
      '2100-01-31',
    ]);
    // (Labels of the vigência dates are not asserted: the label comes from
    // ±50 characters of context, which here reaches the next line's
    // "vence" — see the PR's "Bugs found, not fixed".)
    expect(suggestions[1].labelSuggestion).toBe('Vencimento');
    for (const suggestion of suggestions) {
      expect(suggestion.documentId).toBe(scenario.document.id);
      expect(suggestion.status).toBe(SuggestedDateStatus.PENDING);
      expect(Number(suggestion.confidenceScore)).toBeGreaterThan(0.5);
      expect(suggestion.contextText).toContain(
        suggestion.suggestedDate === '2099-02-10' ? '10/02/2099' : 'Vigência',
      );
    }

    expect(suggestedCreatedPublishes(scenario.version.id)).toEqual([
      [
        DOCUMENT_EXCHANGE,
        'document.date.suggested.created',
        {
          organizationId: scenario.organization.id,
          documentId: scenario.document.id,
          documentVersionId: scenario.version.id,
          datesCount: 3,
        },
      ],
    ]);
  });

  it('stores the label in the default language of the organization', async () => {
    const scenario = await scenarioWithText(CONTRACT_TEXT);
    await scenario.organization.update({ defaultLanguage: 'en' });

    await extract(scenario);

    const suggestions = await suggestionsOf(scenario.version.id);
    expect(suggestions[1].labelSuggestion).toBe('Due date');
  });

  it('does not duplicate suggestions when the event is delivered again', async () => {
    const scenario = await scenarioWithText(CONTRACT_TEXT);

    await extract(scenario);
    const second = await extract(scenario);

    expect(second.datesSaved).toBe(0);
    expect(await suggestionsOf(scenario.version.id)).toHaveLength(3);
    expect(suggestedCreatedPublishes(scenario.version.id)).toHaveLength(1);
  });

  it('saves nothing and announces nothing when the text has no future dates', async () => {
    const scenario = await scenarioWithText(
      'Recibo emitido em 05/01/2020. CPF 123.456.789-10.',
    );

    expect(await extract(scenario)).toEqual({ datesFound: 0, datesSaved: 0 });
    expect(await suggestionsOf(scenario.version.id)).toHaveLength(0);
    expect(suggestedCreatedPublishes(scenario.version.id)).toHaveLength(0);
  });

  it('skips content without extracted text', async () => {
    const scenario = await scenarioWithText(null);

    expect(await extract(scenario)).toEqual({ datesFound: 0, datesSaved: 0 });
    expect(await suggestionsOf(scenario.version.id)).toHaveLength(0);
  });

  it('fails when the version has no extracted content', async () => {
    const scenario = await createOcrScenario();

    await expect(extract(scenario)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not announce anything when the transaction rolls back', async () => {
    const scenario = await scenarioWithText(CONTRACT_TEXT);

    await expect(
      sequelize.transaction(async (transaction) => {
        await useCase.execute(
          {
            documentVersionId: scenario.version.id,
            organizationId: scenario.organization.id,
          },
          transaction,
        );
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');

    expect(await suggestionsOf(scenario.version.id)).toHaveLength(0);
    expect(suggestedCreatedPublishes(scenario.version.id)).toHaveLength(0);
  });
});
