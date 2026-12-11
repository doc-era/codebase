import { createMock } from '@golevelup/ts-jest';
import { Global, Module, ModuleMetadata } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { Test, TestingModule, TestingModuleBuilder } from '@nestjs/testing';
import { SharedModule } from '../../src/shared/shared.module';
import { I18nModule } from '../../src/shared/i18n/i18n.module';
import { MockEventsModule } from '../mocks/events.mockModule';
import { loadAllModels } from './models';
import { testDatabaseOptions } from './testDatabase';

const models = loadAllModels();
const modelFeatures = SequelizeModule.forFeature(models);

/**
 * Global test database module: one connection with every model registered
 * (so factories work) and every model injectable via `@InjectModel`.
 * Closed automatically by `module.close()` (SequelizeModule shutdown hook).
 */
@Global()
@Module({
  imports: [
    SequelizeModule.forRoot({
      ...testDatabaseOptions(),
      models,
      autoLoadModels: false,
      synchronize: false,
    }),
    modelFeatures,
  ],
  exports: [modelFeatures],
})
export class TestDatabaseModule {}

/**
 * Global mocks for clients that talk to external services. They are bound to
 * the same string tokens the real modules use, so any provider injecting them
 * can be instantiated without AWS/Stripe credentials or network access.
 * Override them per spec with `.overrideProvider('S3_CLIENT')` when a test
 * needs to assert on calls.
 */
@Global()
@Module({
  providers: [
    { provide: 'S3_CLIENT', useValue: createMock() },
    { provide: 'S3_PRESIGN_CLIENT', useValue: createMock() },
    { provide: 'SES_CLIENT', useValue: createMock() },
    { provide: 'STRIPE_CLIENT', useValue: createMock() },
  ],
  exports: ['S3_CLIENT', 'S3_PRESIGN_CLIENT', 'SES_CLIENT', 'STRIPE_CLIENT'],
})
export class MockExternalClientsModule {}

/**
 * Base imports every lightweight test module gets: config, the test DB,
 * mocked RabbitMQ events, shared crypto helpers and mocked external clients.
 */
export const baseTestImports = () => [
  ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
  TestDatabaseModule,
  MockEventsModule,
  SharedModule,
  I18nModule,
  MockExternalClientsModule,
];

/**
 * Lightweight replacement for `Test.createTestingModule({ imports: [AppModule] })`.
 *
 * Instead of booting the whole application (canvas, tesseract, PDF libs, AWS
 * SDK, Stripe, every feature module), a spec lists only the providers it
 * exercises (and/or the feature modules it needs). Returns the builder so
 * specs can still chain `.overrideProvider()` before `.compile()`.
 *
 * Always pair with `afterAll(() => module.close())` so the connection pool is
 * released and jest workers don't accumulate open handles.
 *
 * @example
 *   module = await createTestModuleBuilder({
 *     providers: [ListAuditLogsUseCase],
 *   }).compile();
 */
export const createTestModuleBuilder = (
  metadata: ModuleMetadata = {},
): TestingModuleBuilder =>
  Test.createTestingModule({
    ...metadata,
    imports: [...baseTestImports(), ...(metadata.imports ?? [])],
  });

/** Same as `createTestModuleBuilder(metadata).compile()`. */
export const createTestModule = (
  metadata: ModuleMetadata = {},
): Promise<TestingModule> => createTestModuleBuilder(metadata).compile();
