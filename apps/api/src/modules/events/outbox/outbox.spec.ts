import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { TestingModule } from '@nestjs/testing';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { buildOrganization } from '../../../../tests/factories/organization.factory';
import Organization from '../../../database/models/organization.model';
import OutboxEvent from '../../../database/models/outbox-event.model';
import { DocumentCreatedPublisher } from '../../organizations/modules/documents/events/documentCreated.publisher';
import { DOCUMENT_EXCHANGE } from '../exchanges';
import { OutboxRelayService, outboxBackoffMs } from './outbox-relay.service';
import { OutboxRelayScheduler } from './outbox-relay.scheduler';
import { ConfigService } from '@nestjs/config';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';

/**
 * The broker is mocked at the AmqpConnection boundary; everything else (the
 * outbox table, row locks, transactions) is the real test Postgres.
 */
describe('Transactional outbox', () => {
  let module: TestingModule;
  let sequelize: Sequelize;
  let relay: OutboxRelayService;
  let publisher: DocumentCreatedPublisher;
  /** messageId of every message the "broker" confirmed */
  let confirmed: { messageId: string; routingKey: string; message: any }[];
  let brokerDown: boolean;
  let brokerDelayMs: number;

  const amqp = {
    publish: jest.fn(
      async (
        exchange: string,
        routingKey: string,
        message: unknown,
        options: { messageId: string },
      ) => {
        if (brokerDelayMs)
          await new Promise((r) => setTimeout(r, brokerDelayMs));
        if (brokerDown) throw new Error('connect ECONNREFUSED 127.0.0.1:5672');
        confirmed.push({
          messageId: options.messageId,
          routingKey,
          message: JSON.parse(JSON.stringify(message)),
        });
        return true;
      },
    ),
  };

  const event = (n = 1) => ({
    documentId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    organizationId: '00000000-0000-4000-8000-000000000000',
    createdByUserId: '00000000-0000-4000-8000-0000000000ff',
  });

  /** Rows written by this spec (other spec files share the table). */
  const ours = () =>
    OutboxEvent.findAll({
      where: { 'payload.organizationId': event().organizationId } as any,
      order: [['createdAt', 'ASC']],
    });

  /** Makes this spec's unpublished rows due for the relay now. */
  const makeDue = () =>
    OutboxEvent.update(
      { availableAt: new Date(Date.now() - 1000) },
      {
        where: {
          publishedAt: null,
          'payload.organizationId': event().organizationId,
        } as any,
      },
    );

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DocumentCreatedPublisher, OutboxRelayScheduler],
    })
      .overrideProvider(AmqpConnection)
      .useValue(amqp)
      .compile();
    sequelize = module.get(Sequelize);
    relay = module.get(OutboxRelayService);
    publisher = module.get(DocumentCreatedPublisher);
  });

  beforeEach(async () => {
    confirmed = [];
    brokerDown = false;
    brokerDelayMs = 0;
    amqp.publish.mockClear();
    await OutboxEvent.destroy({
      where: { 'payload.organizationId': event().organizationId } as any,
    });
  });

  afterAll(async () => {
    await module.close();
  });

  it('business rollback: no outbox row, nothing published', async () => {
    const org = buildOrganization({ data: { name: 'Outbox rollback' } });

    await expect(
      sequelize.transaction(async (transaction) => {
        await org.save({ transaction });
        await publisher.execute(event(), transaction);
        throw new Error('business rule failed');
      }),
    ).rejects.toThrow('business rule failed');

    expect(await ours()).toEqual([]);
    expect(await Organization.findByPk(org.id)).toBeNull();
    expect(amqp.publish).not.toHaveBeenCalled();
  });

  it('nothing is published before commit; after commit it is published once, unchanged', async () => {
    await sequelize.transaction(async (transaction) => {
      await buildOrganization().save({ transaction });
      await publisher.execute(event(), transaction);

      // Stored in the same transaction, not published yet
      expect(amqp.publish).not.toHaveBeenCalled();
    });

    const [row] = await ours();
    expect(row.publishedAt).toBeInstanceOf(Date);
    expect(row.attempts).toBe(1);
    // Same exchange, routing key and body as before the outbox
    expect(amqp.publish).toHaveBeenCalledTimes(1);
    expect(amqp.publish).toHaveBeenCalledWith(
      DOCUMENT_EXCHANGE,
      'document.created',
      event(),
      expect.objectContaining({ messageId: row.id, persistent: true }),
    );

    // The relay has nothing left to do
    await makeDue();
    await relay.relayBatch();
    expect(amqp.publish).toHaveBeenCalledTimes(1);
  });

  it('broker down at commit: the business change still commits, the relay publishes it later, once', async () => {
    brokerDown = true;
    const org = buildOrganization({ data: { name: 'Outbox broker down' } });

    await sequelize.transaction(async (transaction) => {
      await org.save({ transaction });
      await publisher.execute(event(), transaction);
    });

    expect(await Organization.findByPk(org.id)).not.toBeNull();
    const [failed] = await ours();
    expect(failed.publishedAt).toBeNull();
    expect(failed.attempts).toBe(1);
    expect(failed.lastError).toContain('ECONNREFUSED');
    expect(failed.availableAt.getTime()).toBeGreaterThan(Date.now());

    // Backing off: not due yet
    brokerDown = false;
    await relay.relayBatch();
    expect(confirmed).toEqual([]);

    await makeDue();
    expect(await relay.relayBatch()).toBe(1);
    await relay.relayBatch();

    expect(confirmed).toEqual([
      {
        messageId: failed.id,
        routingKey: 'document.created',
        message: event(),
      },
    ]);
    const [published] = await ours();
    expect(published.publishedAt).toBeInstanceOf(Date);
    expect(published.attempts).toBe(2);
    expect(published.lastError).toBeNull();
  });

  it('backs off exponentially while the broker stays down', async () => {
    brokerDown = true;
    await publisher.execute(event());

    for (const attempt of [2, 3]) {
      await makeDue();
      const before = Date.now();
      await relay.relayBatch();
      const [row] = await ours();
      expect(row.attempts).toBe(attempt);
      expect(row.availableAt.getTime()).toBeGreaterThanOrEqual(
        before + outboxBackoffMs(attempt) - 50,
      );
    }
    expect(outboxBackoffMs(30)).toBe(10 * 60_000);
  });

  it('without a transaction: stored and published right away; a broker failure does not throw', async () => {
    await publisher.execute(event(1));
    expect(confirmed.map((c) => c.message)).toEqual([event(1)]);

    brokerDown = true;
    await expect(publisher.execute(event(2))).resolves.toBeUndefined();
    const rows = await ours();
    expect(rows.map((r) => [r.payload, !!r.publishedAt])).toEqual([
      [event(1), true],
      [event(2), false],
    ]);
  });

  it('two relays (and a late immediate publish) running at once publish each row exactly once', async () => {
    brokerDown = true;
    for (let n = 1; n <= 12; n++) await publisher.execute(event(n));
    const rows = await ours();
    await makeDue();
    brokerDown = false;
    brokerDelayMs = 15;

    const published = await Promise.all([
      relay.relayBatch(5),
      relay.relayBatch(5),
      relay.publishOne(rows[11].id),
      relay.relayBatch(5),
    ]);
    // Whatever the interleaving, drain the rest
    while ((await relay.relayBatch(5)) > 0);

    // The concurrent batches claimed disjoint rows (SKIP LOCKED), so more
    // than one of them published something
    const [a, b, , c] = published as number[];
    expect(a + b + c).toBeGreaterThan(5);
    const ids = confirmed.map((c) => c.messageId);
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
    expect(
      await OutboxEvent.count({
        where: {
          id: { [Op.in]: rows.map((r) => r.id) },
          publishedAt: null,
        },
      }),
    ).toBe(0);
  });

  it('publishes due rows oldest first and stops the batch at the first broker failure', async () => {
    brokerDown = true;
    for (let n = 1; n <= 3; n++) await publisher.execute(event(n));
    await makeDue();
    brokerDown = false;

    let calls = 0;
    amqp.publish.mockImplementationOnce(async () => {
      calls++;
      return true;
    });
    amqp.publish.mockImplementationOnce(async () => {
      calls++;
      throw new Error('channel closed');
    });

    expect(await relay.relayBatch()).toBe(1);
    expect(calls).toBe(2); // third row not attempted in this pass

    await makeDue();
    await relay.relayBatch();
    const rows = await ours();
    expect(rows.every((r) => r.publishedAt)).toBe(true);
    expect(confirmed.map((c) => c.message.documentId)).toEqual([
      event(2).documentId,
      event(3).documentId,
    ]);
  });

  it('cleanup deletes published rows past retention only', async () => {
    await publisher.execute(event(1)); // published now
    brokerDown = true;
    await publisher.execute(event(2)); // unpublished
    const [recent, pending] = await ours();
    const old = await OutboxEvent.create({
      exchange: DOCUMENT_EXCHANGE,
      routingKey: 'document.created',
      payload: event(3),
    });
    await old.update({ publishedAt: new Date(Date.now() - 8 * 86_400_000) });

    await relay.cleanup(7 * 86_400_000);

    const left = (await ours()).map((r) => r.id).sort();
    expect(left).toEqual([recent.id, pending.id].sort());
  });

  it('the scheduler tick publishes due rows and never overlaps itself', async () => {
    brokerDown = true;
    await publisher.execute(event(1));
    await makeDue();
    brokerDown = false;
    brokerDelayMs = 20;

    const scheduler = module.get(OutboxRelayScheduler);
    const batch = jest.spyOn(relay, 'relayBatch');
    await Promise.all([scheduler.tick(), scheduler.tick()]);

    expect(confirmed.map((c) => c.message)).toEqual([event(1)]);
    // Second tick returned immediately: one pass of batches only
    expect(batch.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('the scheduler stays off without a broker', () => {
    const scheduler = new OutboxRelayScheduler(
      relay,
      new ConfigService({ SKIP_RABBIT_MQ_CONNECTION: 'true' }),
      module.get(AdvisoryLockService),
    );
    const setIntervalSpy = jest.spyOn(global, 'setInterval');
    scheduler.onApplicationBootstrap();
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });
});
