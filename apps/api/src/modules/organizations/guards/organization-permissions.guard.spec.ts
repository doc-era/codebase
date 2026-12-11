import { randomUUID } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../../../app.module';
import { EventsModule } from '../../events/events.module';
import { MockEventsModule } from '../../../../tests/mocks/events.mockModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { appendPermissionToPermissionSet } from '../../../../tests/factories/organizationPermissionSetPermissions.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import Organization from '../../../database/models/organization.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import {
  OrganizationPermissionsGuard,
  REQUIRED_ORG_PERMISSIONS_KEY,
} from './organization-permissions.guard';
import { PORTAL_ROUTE_KEY } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../../portal/auth/portal-auth.guard';
import { setupPortalOrg } from '../../../../tests/helpers/portal';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import {
  signPortalAccessToken,
  signUserAccessToken,
} from '../../../shared/auth/jwt-config';
import { WorkflowsProductGuard } from './workflows-product.guard';
import { OwnMemberGuard } from './own-member.guard';
import { CancelStripeSubscriptionUseCase } from '../modules/stripe/useCases/cancelStripeSubscription.useCase';
import { ListPaymentMethodsUseCase } from '../modules/stripe/useCases/listPaymentMethods.useCase';
import { AddPaymentMethodUseCase } from '../modules/stripe/useCases/addPaymentMethod.useCase';
import { SetDefaultPaymentMethodUseCase } from '../modules/stripe/useCases/setDefaultPaymentMethod.useCase';
import { RemovePaymentMethodUseCase } from '../modules/stripe/useCases/removePaymentMethod.useCase';
import { CreateStripeSubscriptionUseCase } from '../modules/stripe/useCases/createStripeSubscription.useCase';
import { UpdateStripeSubscriptionUseCase } from '../modules/stripe/useCases/updateStripeSubscription.useCase';
import { CreateDateNotificationUseCase } from '../modules/documents/useCases/date-notifications/create-date-notification.useCase';
import { ListDateNotificationsUseCase } from '../modules/documents/useCases/date-notifications/list-date-notifications.useCase';
import { UpdateDateNotificationUseCase } from '../modules/documents/useCases/date-notifications/update-date-notification.useCase';
import { DeleteDateNotificationUseCase } from '../modules/documents/useCases/date-notifications/delete-date-notification.useCase';
import { GetDashboardStatsUseCase } from '../modules/documents/useCases/dashboard/get-dashboard-stats.useCase';
import { GetDashboardChartsUseCase } from '../modules/documents/useCases/dashboard/get-dashboard-charts.useCase';
import { GetImportantDatesUseCase } from '../modules/documents/useCases/dashboard/get-important-dates.useCase';
import { GetRecentActivitiesUseCase } from '../modules/documents/useCases/dashboard/get-recent-activities.useCase';
import { CalculateOcrUsageUseCase } from '../modules/document-intelligence/useCases/calculate-ocr-usage.useCase';
import { CheckSubscriptionAccessUseCase } from '../modules/subscriptions/useCases/check-subscription-access.useCase';
import { CalculateStorageUseCase } from '../../storage/useCases/calculate-storage.useCase';
import { UploadFileUseCase } from '../../storage/useCases/uploadFile.useCase';
import { UpdateMemberBiometricVerificationUseCase } from '../useCases/update-member-biometric-verification.useCase';
import { ApproveStepUseCase } from '../modules/document-workflows/useCases/actions/approve-step.useCase';
import { RejectStepUseCase } from '../modules/document-workflows/useCases/actions/reject-step.useCase';
import { CancelApprovalWorkflowUseCase } from '../modules/document-workflows/useCases/workflows/cancel-approval-workflow.useCase';
import { ListSuggestedDatesUseCase } from '../modules/documents/useCases/suggested-dates/list-suggested-dates.useCase';
import { GetPendingDatesCountUseCase } from '../modules/documents/useCases/suggested-dates/get-pending-dates-count.useCase';
import { AcceptSuggestedDateUseCase } from '../modules/documents/useCases/suggested-dates/accept-suggested-date.useCase';
import { RejectSuggestedDateUseCase } from '../modules/documents/useCases/suggested-dates/reject-suggested-date.useCase';
import { CreateSignatureImageUseCase } from '../modules/document-signer/useCases/signature-images/create-signature-image.useCase';
import { ListMemberSignatureImagesUseCase } from '../modules/document-signer/useCases/signature-images/list-member-signature-images.useCase';
import { GetMemberSignatureImageUseCase } from '../modules/document-signer/useCases/signature-images/get-member-signature-image.useCase';
import { SetActiveSignatureImageUseCase } from '../modules/document-signer/useCases/signature-images/set-active-signature-image.useCase';
import { DeleteSignatureImageUseCase } from '../modules/document-signer/useCases/signature-images/delete-signature-image.useCase';
import { RequestApplyFolderTemplatesUseCase } from '../modules/customers/useCases/settings/request-apply-folder-templates.useCase';
import { CheckCustomerProductActiveUseCase } from '../modules/customers/useCases/check-customer-product-active.useCase';
import { DeclineSignatureByTokenUseCase } from '../modules/document-signer/useCases/decline-signature-by-token.useCase';
import { createSubscription } from '../../../../tests/factories/subscription.factory';
import { SubscriptionStatus } from '../../../database/enums/SubscriptionStatus';
import { ALLOW_WHEN_READ_ONLY_KEY } from '../decorators/allow-when-read-only.decorator';
import { readOnlyCode } from '../modules/subscriptions/subscription-access';

/**
 * Org write routes that still work while the organization is read-only
 * (trial over, subscription canceled/past due/paused), via
 * @AllowWhenReadOnly(). Everything else that writes is refused. Adding a
 * route here is a review decision: it must be needed to get out of the
 * read-only state, to finish signature requests already sent, the member's
 * own things, or a read sent as POST.
 */
const ORG_WRITES_ALLOWED_WHEN_READ_ONLY = [
  'PATCH organizations/:orgId',
  'POST organizations/:orgId/subscription/activate',
  'POST organizations/:orgId/subscription/cancel',
  'PATCH organizations/:orgId/subscription/products',
  'POST organizations/:orgId/subscription/products',
  'DELETE organizations/:orgId/subscription/products/:productId',
  'POST organizations/:orgId/subscription/payment-methods',
  'PUT organizations/:orgId/subscription/payment-methods/:pmId/set-default',
  'DELETE organizations/:orgId/subscription/payment-methods/:pmId',
  'PATCH organizations/:orgId/notifications/mark-read',
  'PATCH organizations/:orgId/notifications/mark-all-read',
  'PATCH organizations/:orgId/notifications/:id/read',
  'POST organizations/:orgId/signature-requests/:requestId/signers/:signerId/sign',
  'POST organizations/:orgId/members/:memberId/signature-images',
  'PATCH organizations/:orgId/members/:memberId/signature-images/:id/set-active',
  'DELETE organizations/:orgId/members/:memberId/signature-images/:id',
  'PATCH organizations/:orgId/members/:memberId/biometric-verification',
  'POST organizations/:orgId/audit/logs/export',
  'POST organizations/:orgId/audit/compliance/reports',
  'POST organizations/:orgId/approval-policies/:policyId/validate',
].sort();

type DiscoveredRoute = {
  key: string;
  method: string;
  path: string;
  controller: string;
  guarded: boolean;
  guards: unknown[];
  portalRoute: boolean;
  allowedWhenReadOnly: boolean;
};

const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'ALL',
  'OPTIONS',
  'HEAD',
];

/** Every route of every controller in the app, with its guards. */
const discoverRoutes = (discovery: DiscoveryService): DiscoveredRoute[] => {
  const routes: DiscoveredRoute[] = [];
  for (const wrapper of discovery.getControllers()) {
    const controller = wrapper.metatype as any;
    if (!controller?.prototype) continue;

    const classPaths: string[] = [].concat(
      Reflect.getMetadata(PATH_METADATA, controller) ?? '',
    );
    const classGuards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];

    for (const name of Object.getOwnPropertyNames(controller.prototype)) {
      const handler = controller.prototype[name];
      if (name === 'constructor' || typeof handler !== 'function') continue;
      const methodPath = Reflect.getMetadata(PATH_METADATA, handler);
      if (methodPath === undefined) continue;

      const methodGuards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      const method = HTTP_METHODS[Reflect.getMetadata('method', handler) ?? 0];
      const allowedWhenReadOnly = Boolean(
        Reflect.getMetadata(ALLOW_WHEN_READ_ONLY_KEY, handler) ??
          Reflect.getMetadata(ALLOW_WHEN_READ_ONLY_KEY, controller),
      );

      for (const classPath of classPaths) {
        const path = [classPath, ...[].concat(methodPath)]
          .filter((p) => p && p !== '/')
          .join('/');
        routes.push({
          key: `${method} ${path}`,
          method,
          path,
          controller: controller.name,
          guarded: [...classGuards, ...methodGuards].includes(
            OrganizationPermissionsGuard,
          ),
          guards: [...classGuards, ...methodGuards],
          portalRoute: Boolean(
            Reflect.getMetadata(PORTAL_ROUTE_KEY, handler) ??
              Reflect.getMetadata(PORTAL_ROUTE_KEY, controller),
          ),
          allowedWhenReadOnly,
        });
      }
    }
  }
  return routes;
};

/**
 * Routes under `:orgId` that intentionally do not use
 * OrganizationPermissionsGuard. Each entry must say why.
 */
const ORG_ROUTES_WITHOUT_ORG_GUARD: Record<string, string> = {
  // The use case already scopes the lookup to (userId, orgId) and must also
  // answer for inactive members, which the guard rejects.
  'GET organizations/:orgId/members/me': 'membership checked by use case',
};

/**
 * Routes under `:orgId` (behind OrganizationPermissionsGuard) that any active
 * member may call, without @RequireOrgPermission. Each entry must say why;
 * a route that returns organization data belongs here only if the use case
 * scopes it to the member. Routes on `:memberId` guarded by OwnMemberGuard
 * don't need an entry.
 */
const ORG_ROUTES_WITHOUT_PERMISSION: Record<string, string> = {
  // The caller's own data, scoped to the member by the use case
  'GET organizations/:orgId/members/me/departments': 'own membership',
  'GET organizations/:orgId/notifications': 'own notifications',
  'GET organizations/:orgId/notifications/unread-count': 'own notifications',
  'GET organizations/:orgId/notifications/:id': 'own notifications',
  'PATCH organizations/:orgId/notifications/:id/read': 'own notifications',
  'PATCH organizations/:orgId/notifications/mark-read': 'own notifications',
  'PATCH organizations/:orgId/notifications/mark-all-read': 'own notifications',
  'POST organizations/:orgId/approval-workflows/:workflowId/steps/:stepId/approve':
    "use case checks the member holds the step's approver role",
  'POST organizations/:orgId/approval-workflows/:workflowId/steps/:stepId/reject':
    "use case checks the member holds the step's approver role",
  'POST organizations/:orgId/approval-workflows/:workflowId/cancel':
    'use case checks the member started the workflow (or may manage it)',

  // Needed by every member to render the app (plan gating, permission UI)
  'GET organizations/:orgId/subscription/access': 'plan gating for the UI',
  'GET organizations/:orgId/products': 'plan gating for the UI',
  'GET organizations/:orgId/stripe/products': 'product catalog',
  'GET organizations/:orgId/permissions': 'static permission catalog',
  'GET organizations/:orgId/permission-sets': 'permission set names for the UI',
  'GET organizations/:orgId/storage/usage': 'usage totals, no documents',
  'GET organizations/:orgId/ocr/usage': 'usage totals, no documents',
  'POST storage/:orgId/upload': 'generic upload used by several flows',
};

// Fake auth: the test authenticates by sending the user id in a header, so
// these specs don't depend on how JWTs are signed or validated.
const TEST_USER_HEADER = 'x-test-user-id';
const fakeAuthGuard: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest();
    const userId = req.headers[TEST_USER_HEADER];
    if (!userId) return false;
    req.user = { id: userId };
    return true;
  },
};

type UseCaseClass = { prototype: { execute: (...args: any[]) => any } };

describe('OrganizationPermissionsGuard (org-scoped routes)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule, DiscoveryModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .overrideGuard(AuthGuard('jwt'))
      .useValue(fakeAuthGuard)
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeAuthGuard)
      .overrideGuard(WorkflowsProductGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const spyUseCase = (useCase: UseCaseClass) =>
    jest.spyOn(useCase.prototype, 'execute').mockResolvedValue({} as never);

  const createMember = async (
    organization: Organization,
    permissions: string[] = [],
  ): Promise<{ user: User; member: OrganizationMember }> => {
    const user = await createUser();
    const member = await createOrganizationMember({
      data: {
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });

    if (permissions.length) {
      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: { name: `Set ${randomUUID()}` },
      });
      for (const name of permissions) {
        const [resource, action] = name.split('.');
        const permission = await createOrganizationPermission({
          data: { name, resource, action },
        });
        await appendPermissionToPermissionSet({ permissionSet, permission });
      }
      await appendMemberToPermissionSet({ member, permissionSet });
    }

    return { user, member };
  };

  type OrgRoute = {
    key: string;
    controller: string;
    guarded: boolean;
    ownMember: boolean;
    permissions: string[];
  };

  /** Every route whose path contains `:orgId`. */
  const orgRoutes = (): OrgRoute[] => {
    const discovery = module.get(DiscoveryService);
    const routes: OrgRoute[] = [];

    for (const wrapper of discovery.getControllers()) {
      const controller = wrapper.metatype as any;
      if (!controller?.prototype) continue;

      const classPaths: string[] = [].concat(
        Reflect.getMetadata(PATH_METADATA, controller) ?? '',
      );
      const classGuards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
      const classPermissions: string[] | undefined = Reflect.getMetadata(
        REQUIRED_ORG_PERMISSIONS_KEY,
        controller,
      );

      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = controller.prototype[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const methodPath = Reflect.getMetadata(PATH_METADATA, handler);
        if (methodPath === undefined) continue;

        const methodGuards: unknown[] =
          Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
        const guards = [...classGuards, ...methodGuards];
        const guarded = guards.includes(OrganizationPermissionsGuard);
        const ownMember = guards.includes(OwnMemberGuard);
        // Same precedence as the guard (getAllAndOverride: handler, class)
        const permissions: string[] =
          Reflect.getMetadata(REQUIRED_ORG_PERMISSIONS_KEY, handler) ??
          classPermissions ??
          [];
        const requestMethod = [
          'GET',
          'POST',
          'PUT',
          'DELETE',
          'PATCH',
          'ALL',
          'OPTIONS',
          'HEAD',
        ][Reflect.getMetadata('method', handler) ?? 0];

        for (const classPath of classPaths) {
          const fullPath = [classPath, ...[].concat(methodPath)]
            .filter((p) => p && p !== '/')
            .join('/');
          if (!fullPath.includes(':orgId')) continue;
          routes.push({
            key: `${requestMethod} ${fullPath}`,
            controller: controller.name,
            guarded,
            ownMember,
            permissions,
          });
        }
      }
    }

    return routes;
  };

  describe('route coverage', () => {
    it('protects every route under :orgId with OrganizationPermissionsGuard', () => {
      const unprotected = orgRoutes()
        .filter((r) => !r.guarded && !ORG_ROUTES_WITHOUT_ORG_GUARD[r.key])
        .map((r) => `${r.key} (${r.controller})`);

      expect(unprotected).toEqual([]);
    });

    it('requires an org permission on every guarded route under :orgId, unless listed with a reason', () => {
      const routes = orgRoutes().filter((r) => r.guarded);
      const missing = routes
        .filter(
          (r) =>
            r.permissions.length === 0 &&
            !r.ownMember &&
            !ORG_ROUTES_WITHOUT_PERMISSION[r.key],
        )
        .map((r) => `${r.key} (${r.controller})`);
      // Keep the list honest: entries for routes that now have a permission
      // (or no longer exist) must be removed.
      const keys = new Set(
        routes
          .filter((r) => r.permissions.length === 0 && !r.ownMember)
          .map((r) => r.key),
      );
      const stale = Object.keys(ORG_ROUTES_WITHOUT_PERMISSION).filter(
        (key) => !keys.has(key),
      );

      expect(missing).toEqual([]);
      expect(stale).toEqual([]);
    });
  });

  describe('read-only organizations (trial over, subscription not active)', () => {
    const DAY = 24 * 3600 * 1000;
    let orgWrites: DiscoveredRoute[];

    beforeAll(() => {
      orgWrites = discoverRoutes(module.get(DiscoveryService)).filter(
        (route) =>
          route.path.includes(':orgId') &&
          !['GET', 'HEAD', 'OPTIONS'].includes(route.method),
      );
    });

    const orgWith = async (
      subscription: Parameters<typeof createSubscription>[0]['data'],
    ) => {
      const org = await createOrganization();
      await createSubscription({
        data: { organizationId: org.id, ...subscription },
      });
      const { user } = await createMember(org);
      return { org, user };
    };

    const expiredTrialOrg = () =>
      orgWith({
        status: SubscriptionStatus.TRIAL,
        paymentProvider: null,
        trialStartsAt: new Date(Date.now() - 31 * DAY),
        trialEndsAt: new Date(Date.now() - DAY),
      });

    /** Sends the route with every path param filled in. */
    const call = (route: DiscoveredRoute, orgId: string, userId: string) => {
      const url =
        '/' +
        route.path.replace(/:(\w+)/g, (_, param: string) =>
          param === 'orgId' ? orgId : randomUUID(),
        );
      const method = route.method.toLowerCase() as
        | 'post'
        | 'put'
        | 'patch'
        | 'delete';
      return request(app.getHttpServer())
        [method](url)
        .set(TEST_USER_HEADER, userId)
        .send({});
    };

    const EXPIRED = readOnlyCode('expired');

    it('the routes allowed while read-only are exactly the reviewed list', () => {
      expect(
        orgWrites
          .filter((route) => route.allowedWhenReadOnly)
          .map((route) => route.key)
          .sort(),
      ).toEqual(ORG_WRITES_ALLOWED_WHEN_READ_ONLY);
    });

    it('refuses every other org write with 403 and the pt-BR message (new routes included automatically)', async () => {
      const { org, user } = await expiredTrialOrg();
      const blocked = orgWrites.filter(
        (route) => route.guarded && !route.allowedWhenReadOnly,
      );
      expect(blocked.length).toBeGreaterThan(60);

      const notRefused: string[] = [];
      for (const route of blocked) {
        const res = await call(route, org.id, user.id);
        if (res.status !== 403 || res.body?.code !== EXPIRED) {
          notRefused.push(`${route.key} → ${res.status}`);
        }
      }

      expect(notRefused).toEqual([]);
    });

    it('does not refuse the allowed routes as read-only', async () => {
      const { org, user } = await expiredTrialOrg();
      const allowed = orgWrites.filter((route) => route.allowedWhenReadOnly);

      for (const route of allowed) {
        const res = await call(route, org.id, user.id);
        expect({ route: route.key, code: res.body?.code }).not.toEqual({
          route: route.key,
          code: EXPIRED,
        });
      }
    });

    it('answers the read-only refusal in the request language, still 403', async () => {
      const { org, user } = await expiredTrialOrg();
      const route = orgWrites.find(
        (r) => r.key === 'POST organizations/:orgId/folders',
      )!;

      const en = await call(route, org.id, user.id).set(
        'Accept-Language',
        'en',
      );
      expect(en.status).toBe(403);
      expect(en.body.code).toBe('errors.organizations.readOnly.expired');
      expect(en.body.message).toBe(
        'Your trial has ended. Activate your subscription to keep editing.',
      );

      const pt = await call(route, org.id, user.id);
      expect(pt.status).toBe(403);
      expect(pt.body.message).toBe(
        'Seu período de teste terminou. Ative sua assinatura para continuar editando.',
      );
    });

    it('reads still work and report the expired trial', async () => {
      const { org, user } = await expiredTrialOrg();

      const res = await request(app.getHttpServer())
        .get(`/organizations/${org.id}/subscription/access`)
        .set(TEST_USER_HEADER, user.id)
        .expect(200);

      expect(res.body).toMatchObject({ hasAccess: false, reason: 'expired' });
    });

    it('a trial still running, an active or a Stripe-trialing subscription can write', async () => {
      const route = orgWrites.find(
        (r) => r.key === 'POST organizations/:orgId/folders',
      )!;
      for (const subscription of [
        {
          status: SubscriptionStatus.TRIAL,
          trialEndsAt: new Date(Date.now() + DAY),
        },
        { status: SubscriptionStatus.ACTIVE },
      ]) {
        const { org, user } = await orgWith(subscription);
        const res = await call(route, org.id, user.id);
        expect(res.body?.code).not.toBe(EXPIRED);
        // no folder permission: refused by permissions, not by read-only
        expect(res.body?.message).toBe('Permissão insuficiente para esta ação');
      }
    });

    it.each([
      [SubscriptionStatus.CANCELED, 'canceled'],
      [SubscriptionStatus.PAST_DUE, 'past_due'],
      [SubscriptionStatus.PAUSED, 'paused'],
    ] as const)(
      'a %s subscription is read-only too',
      async (status, reason) => {
        const { org, user } = await orgWith({ status });
        const route = orgWrites.find(
          (r) => r.key === 'POST organizations/:orgId/folders',
        )!;

        const res = await call(route, org.id, user.id).expect(403);

        expect(res.body.code).toBe(readOnlyCode(reason));
      },
    );
  });

  describe('cross-org and permission enforcement', () => {
    const docId = randomUUID();
    const dateId = randomUUID();
    const notificationId = randomUUID();

    const cases: {
      name: string;
      method: 'get' | 'post' | 'put' | 'patch' | 'delete';
      path: (orgId: string) => string;
      permission?: string;
      useCase: UseCaseClass;
    }[] = [
      {
        name: 'cancel subscription',
        method: 'post',
        path: (o) => `/organizations/${o}/subscription/cancel`,
        permission: 'billing.manage',
        useCase: CancelStripeSubscriptionUseCase,
      },
      {
        name: 'activate subscription',
        method: 'post',
        path: (o) => `/organizations/${o}/subscription/activate`,
        permission: 'billing.manage',
        useCase: CreateStripeSubscriptionUseCase,
      },
      {
        name: 'update subscription products',
        method: 'patch',
        path: (o) => `/organizations/${o}/subscription/products`,
        permission: 'billing.manage',
        useCase: UpdateStripeSubscriptionUseCase,
      },
      {
        name: 'list payment methods',
        method: 'get',
        path: (o) => `/organizations/${o}/subscription/payment-methods`,
        permission: 'billing.view',
        useCase: ListPaymentMethodsUseCase,
      },
      {
        name: 'add payment method',
        method: 'post',
        path: (o) => `/organizations/${o}/subscription/payment-methods`,
        permission: 'billing.manage',
        useCase: AddPaymentMethodUseCase,
      },
      {
        name: 'set default payment method',
        method: 'put',
        path: (o) =>
          `/organizations/${o}/subscription/payment-methods/pm_1/set-default`,
        permission: 'billing.manage',
        useCase: SetDefaultPaymentMethodUseCase,
      },
      {
        name: 'remove payment method',
        method: 'delete',
        path: (o) => `/organizations/${o}/subscription/payment-methods/pm_1`,
        permission: 'billing.manage',
        useCase: RemovePaymentMethodUseCase,
      },
      {
        name: 'list date notifications',
        method: 'get',
        path: (o) =>
          `/organizations/${o}/documents/${docId}/dates/${dateId}/notifications`,
        permission: 'dates.view',
        useCase: ListDateNotificationsUseCase,
      },
      {
        name: 'create date notification',
        method: 'post',
        path: (o) =>
          `/organizations/${o}/documents/${docId}/dates/${dateId}/notifications`,
        permission: 'dates.edit',
        useCase: CreateDateNotificationUseCase,
      },
      {
        name: 'update date notification',
        method: 'patch',
        path: (o) =>
          `/organizations/${o}/documents/${docId}/dates/${dateId}/notifications/${notificationId}`,
        permission: 'dates.edit',
        useCase: UpdateDateNotificationUseCase,
      },
      {
        name: 'delete date notification',
        method: 'delete',
        path: (o) =>
          `/organizations/${o}/documents/${docId}/dates/${dateId}/notifications/${notificationId}`,
        permission: 'dates.edit',
        useCase: DeleteDateNotificationUseCase,
      },
      {
        name: 'storage usage',
        method: 'get',
        path: (o) => `/organizations/${o}/storage/usage`,
        useCase: CalculateStorageUseCase,
      },
      {
        name: 'ocr usage',
        method: 'get',
        path: (o) => `/organizations/${o}/ocr/usage`,
        useCase: CalculateOcrUsageUseCase,
      },
      {
        name: 'upload file',
        method: 'post',
        path: (o) => `/storage/${o}/upload`,
        useCase: UploadFileUseCase,
      },
      {
        name: 'subscription access',
        method: 'get',
        path: (o) => `/organizations/${o}/subscription/access`,
        useCase: CheckSubscriptionAccessUseCase,
      },
      {
        name: 'dashboard stats',
        method: 'get',
        path: (o) => `/organizations/${o}/documents/dashboard/stats`,
        permission: 'documents.view',
        useCase: GetDashboardStatsUseCase,
      },
      {
        name: 'dashboard charts',
        method: 'get',
        path: (o) => `/organizations/${o}/documents/dashboard/charts`,
        permission: 'documents.view',
        useCase: GetDashboardChartsUseCase,
      },
      {
        name: 'dashboard recent activities',
        method: 'get',
        path: (o) => `/organizations/${o}/documents/dashboard/activities`,
        permission: 'documents.view',
        useCase: GetRecentActivitiesUseCase,
      },
      {
        name: 'dashboard important dates',
        method: 'get',
        path: (o) => `/organizations/${o}/documents/dashboard/dates`,
        permission: 'dates.view',
        useCase: GetImportantDatesUseCase,
      },
      {
        name: 'list suggested dates',
        method: 'get',
        path: (o) => `/organizations/${o}/documents/${docId}/suggested-dates`,
        permission: 'dates.view',
        useCase: ListSuggestedDatesUseCase,
      },
      {
        name: 'suggested dates pending count',
        method: 'get',
        path: (o) =>
          `/organizations/${o}/documents/${docId}/suggested-dates/pending-count`,
        permission: 'dates.view',
        useCase: GetPendingDatesCountUseCase,
      },
      {
        name: 'accept suggested date',
        method: 'patch',
        path: (o) => `/organizations/${o}/suggested-dates/${dateId}/accept`,
        permission: 'dates.create',
        useCase: AcceptSuggestedDateUseCase,
      },
      {
        name: 'reject suggested date',
        method: 'patch',
        path: (o) => `/organizations/${o}/suggested-dates/${dateId}/reject`,
        permission: 'dates.edit',
        useCase: RejectSuggestedDateUseCase,
      },
    ];

    it.each(cases)(
      '$name: rejects a user from another organization',
      async ({ method, path, permission, useCase }) => {
        const victimOrg = await createOrganization();
        const attackerOrg = await createOrganization();
        const { user: attacker } = await createMember(
          attackerOrg,
          permission ? [permission] : [],
        );
        const spy = spyUseCase(useCase);

        await request(app.getHttpServer())
          [method](path(victimOrg.id))
          .set(TEST_USER_HEADER, attacker.id)
          .send({})
          .expect(404);

        expect(spy).not.toHaveBeenCalled();
      },
    );

    it.each(cases.filter((c) => c.permission))(
      '$name: rejects a member without $permission',
      async ({ method, path, useCase }) => {
        const org = await createOrganization();
        const { user } = await createMember(org, ['members.view']);
        const spy = spyUseCase(useCase);

        await request(app.getHttpServer())
          [method](path(org.id))
          .set(TEST_USER_HEADER, user.id)
          .send({})
          .expect(403);

        expect(spy).not.toHaveBeenCalled();
      },
    );

    it.each(cases)(
      '$name: allows a member with the required permission',
      async ({ method, path, permission, useCase }) => {
        const org = await createOrganization();
        const { user } = await createMember(
          org,
          permission ? [permission] : [],
        );
        const spy = spyUseCase(useCase);

        const res = await request(app.getHttpServer())
          [method](path(org.id))
          .set(TEST_USER_HEADER, user.id)
          .send({});

        expect(res.status).toBeLessThan(300);
        expect(spy).toHaveBeenCalledWith(
          expect.objectContaining({ organizationId: org.id }),
        );
      },
    );
  });

  describe('apply folder templates (customer settings)', () => {
    const path = (orgId: string) =>
      `/organizations/${orgId}/customer-settings/apply-folder-templates`;

    // The product guard runs after the permission guard; open it so a 403
    // can only come from the missing permission.
    beforeEach(() => {
      jest
        .spyOn(CheckCustomerProductActiveUseCase.prototype, 'execute')
        .mockResolvedValue(true as never);
    });

    it('rejects a member without settings.edit with 403', async () => {
      const org = await createOrganization();
      const { user } = await createMember(org, ['settings.view']);
      const spy = spyUseCase(RequestApplyFolderTemplatesUseCase);

      await request(app.getHttpServer())
        .post(path(org.id))
        .set(TEST_USER_HEADER, user.id)
        .send({})
        .expect(403);

      expect(spy).not.toHaveBeenCalled();
    });

    it('accepts a member with settings.edit with 202', async () => {
      const org = await createOrganization();
      const { user } = await createMember(org, ['settings.edit']);
      const spy = spyUseCase(RequestApplyFolderTemplatesUseCase);

      await request(app.getHttpServer())
        .post(path(org.id))
        .set(TEST_USER_HEADER, user.id)
        .send({})
        .expect(202);

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: org.id, userId: user.id }),
      );
    });
  });

  describe('own-member routes (signature images)', () => {
    const imageId = randomUUID();
    const cases: {
      name: string;
      method: 'get' | 'post' | 'patch' | 'delete';
      path: string;
      body?: object;
      useCase: UseCaseClass;
    }[] = [
      {
        name: 'create signature image',
        method: 'post',
        path: 'signature-images',
        body: {
          type: 'text',
          textData: JSON.stringify({ name: 'Ana', font: 'Arial' }),
        },
        useCase: CreateSignatureImageUseCase,
      },
      {
        name: 'list signature images',
        method: 'get',
        path: 'signature-images',
        useCase: ListMemberSignatureImagesUseCase,
      },
      {
        name: 'get active signature image',
        method: 'get',
        path: 'signature-images/active',
        useCase: GetMemberSignatureImageUseCase,
      },
      {
        name: 'set active signature image',
        method: 'patch',
        path: `signature-images/${imageId}/set-active`,
        useCase: SetActiveSignatureImageUseCase,
      },
      {
        name: 'delete signature image',
        method: 'delete',
        path: `signature-images/${imageId}`,
        useCase: DeleteSignatureImageUseCase,
      },
    ];

    it.each(cases)(
      "$name: rejects another member's :memberId",
      async ({ method, path, body, useCase }) => {
        const org = await createOrganization();
        // Even a member with every relevant permission
        const { user: actor } = await createMember(org, [
          'members.edit',
          'document_signer.create_request',
        ]);
        const { member: victim } = await createMember(org);
        const spy = spyUseCase(useCase);

        await request(app.getHttpServer())
          [method](`/organizations/${org.id}/members/${victim.id}/${path}`)
          .set(TEST_USER_HEADER, actor.id)
          .send(body ?? {})
          .expect(403);

        expect(spy).not.toHaveBeenCalled();
      },
    );

    it.each(cases)(
      "$name: rejects a member of another organization's :memberId",
      async ({ method, path, body, useCase }) => {
        const org = await createOrganization();
        const { member: victim } = await createMember(org);
        const { user: outsider } = await createMember(
          await createOrganization(),
        );
        const spy = spyUseCase(useCase);

        await request(app.getHttpServer())
          [method](`/organizations/${org.id}/members/${victim.id}/${path}`)
          .set(TEST_USER_HEADER, outsider.id)
          .send(body ?? {})
          .expect(404);

        expect(spy).not.toHaveBeenCalled();
      },
    );

    it.each(cases)(
      '$name: allows the member on their own :memberId',
      async ({ method, path, body, useCase }) => {
        const org = await createOrganization();
        const { user, member } = await createMember(org);
        const spy = spyUseCase(useCase);

        const res = await request(app.getHttpServer())
          [method](`/organizations/${org.id}/members/${member.id}/${path}`)
          .set(TEST_USER_HEADER, user.id)
          .send(body ?? {});

        expect(res.status).toBeLessThan(300);
        expect(spy).toHaveBeenCalledWith(
          expect.objectContaining({
            organizationId: org.id,
            memberId: member.id,
          }),
        );
      },
    );
  });

  describe('member biometric verification', () => {
    it('rejects updating another member of the same organization', async () => {
      const org = await createOrganization();
      const { user: actor } = await createMember(org);
      const { member: other } = await createMember(org);
      const spy = spyUseCase(UpdateMemberBiometricVerificationUseCase);

      await request(app.getHttpServer())
        .patch(
          `/organizations/${org.id}/members/${other.id}/biometric-verification`,
        )
        .set(TEST_USER_HEADER, actor.id)
        .send({ biometricVerificationId: randomUUID() })
        .expect(403);

      expect(spy).not.toHaveBeenCalled();
    });

    it('rejects a user from another organization', async () => {
      const org = await createOrganization();
      const { member } = await createMember(org);
      const { user: outsider } = await createMember(await createOrganization());
      const spy = spyUseCase(UpdateMemberBiometricVerificationUseCase);

      await request(app.getHttpServer())
        .patch(
          `/organizations/${org.id}/members/${member.id}/biometric-verification`,
        )
        .set(TEST_USER_HEADER, outsider.id)
        .send({ biometricVerificationId: randomUUID() })
        .expect(404);

      expect(spy).not.toHaveBeenCalled();
    });

    it('allows the member to update their own verification', async () => {
      const org = await createOrganization();
      const { user, member } = await createMember(org);
      const spy = spyUseCase(UpdateMemberBiometricVerificationUseCase);

      await request(app.getHttpServer())
        .patch(
          `/organizations/${org.id}/members/${member.id}/biometric-verification`,
        )
        .set(TEST_USER_HEADER, user.id)
        .send({ biometricVerificationId: randomUUID() })
        .expect(200);

      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ memberId: member.id }),
      );
    });
  });

  describe('@CurrentMember()', () => {
    it.each([
      {
        name: 'approve step',
        path: 'steps/s1/approve',
        useCase: ApproveStepUseCase as UseCaseClass,
      },
      {
        name: 'reject step',
        path: 'steps/s1/reject',
        useCase: RejectStepUseCase as UseCaseClass,
      },
      {
        name: 'cancel workflow',
        path: 'cancel',
        useCase: CancelApprovalWorkflowUseCase as UseCaseClass,
      },
    ])(
      '$name receives the member loaded by the guard',
      async ({ path, useCase }) => {
        const org = await createOrganization();
        const { user, member } = await createMember(org);
        const spy = spyUseCase(useCase);

        await request(app.getHttpServer())
          .post(`/organizations/${org.id}/approval-workflows/wf1/${path}`)
          .set(TEST_USER_HEADER, user.id)
          .send({})
          .expect(200);

        expect(spy).toHaveBeenCalledWith(
          expect.objectContaining({
            memberId: member.id,
            organizationId: org.id,
          }),
        );
      },
    );
  });

  describe('decline signature', () => {
    it('no longer exposes the unauthenticated id-based route', async () => {
      await request(app.getHttpServer())
        .post(
          `/signature-requests/${randomUUID()}/signers/${randomUUID()}/decline`,
        )
        .send({ reason: 'x' })
        .expect(404);
    });

    it('declines through the signer access token route', async () => {
      const spy = spyUseCase(DeclineSignatureByTokenUseCase);

      await request(app.getHttpServer())
        .post('/public/sign/some-token/decline')
        .send({ reason: 'x' })
        .expect(201);

      expect(spy).toHaveBeenCalledWith({ token: 'some-token', reason: 'x' });
    });
  });
});

/**
 * Portal routes are served to customer accounts (cookie de_portal_at), org
 * routes to members (cookie de_at). Real guards here (no fake auth) so the two
 * sessions are proven not to cross.
 */
describe('portal routes', () => {
  let module: TestingModule;
  let app: INestApplication;
  let routes: DiscoveredRoute[];

  const PUBLIC_PORTAL_ROUTES = [
    'GET portal/context',
    'POST portal/auth/login',
    'POST portal/auth/activate',
    'POST portal/auth/logout',
    'POST portal/auth/forgot-password',
    'POST portal/auth/reset-password',
  ].sort();

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule, DiscoveryModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();
    app = module.createNestApplication();
    // As in main.ts: the session guards read req.cookies
    app.use(cookieParser());
    await app.init();
    routes = discoverRoutes(module.get(DiscoveryService)).filter((r) =>
      r.path.startsWith('portal/'),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  const portalSetup = async () => {
    const s = await setupPortalOrg();
    const account = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    const cookie = `de_portal_at=${signPortalAccessToken({
      sub: account.id,
      org: s.organization.id,
      cust: s.customer.id,
    })}`;
    return { ...s, account, cookie };
  };

  it('discovers the portal routes', () => {
    expect(routes.length).toBeGreaterThan(0);
  });

  it('guards every portal route with PortalAuthGuard, except the reviewed public list', () => {
    const unguarded = routes
      .filter((r) => !r.guards.includes(PortalAuthGuard))
      .map((r) => r.key)
      .sort();
    expect(unguarded).toEqual(PUBLIC_PORTAL_ROUTES);
  });

  it('guards the document request routes (list, upload-url, submit) with the portal session', async () => {
    const requestRoutes = [
      'GET portal/requests',
      'POST portal/requests/:requestId/upload-url',
      'POST portal/requests/:requestId/submit',
    ];
    const found = routes.filter((r) => requestRoutes.includes(r.key));
    expect(found.map((r) => r.key).sort()).toEqual([...requestRoutes].sort());
    for (const r of found) {
      expect(r.guards).toContain(PortalAuthGuard);
      expect(r.portalRoute).toBe(true);
    }

    // A member session is refused on them, like on every portal route
    const s = await setupPortalOrg();
    const token = signUserAccessToken({
      sub: s.user.id,
      email: 'm@example.com',
    });
    await request(app.getHttpServer())
      .get('/portal/requests')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', `de_at=${token}`)
      .expect(401);
  });

  it('guards the task routes (list, complete) with the portal session', async () => {
    const taskRoutes = [
      'GET portal/tasks',
      'POST portal/tasks/:taskId/complete',
    ];
    const found = routes.filter((r) => taskRoutes.includes(r.key));
    expect(found.map((r) => r.key).sort()).toEqual([...taskRoutes].sort());
    for (const r of found) {
      expect(r.guards).toContain(PortalAuthGuard);
      expect(r.portalRoute).toBe(true);
    }

    // A member session is refused on them, like on every portal route
    const s = await setupPortalOrg();
    const token = signUserAccessToken({
      sub: s.user.id,
      email: 'm@example.com',
    });
    await request(app.getHttpServer())
      .get('/portal/tasks')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', `de_at=${token}`)
      .expect(401);
    await request(app.getHttpServer())
      .post('/portal/tasks/3b241101-e2bb-4255-8caf-4136c566a962/complete')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', `de_at=${token}`)
      .expect(401);
  });

  it('guards the signature routes (list, view, file, decline, biometric, signature image, sign) with the portal session', async () => {
    const signatureRoutes = [
      'GET portal/signatures',
      'GET portal/signatures/:signerId',
      'GET portal/signatures/:signerId/file',
      'POST portal/signatures/:signerId/decline',
      'POST portal/signatures/:signerId/biometric',
      'GET portal/signatures/:signerId/biometric',
      'POST portal/signatures/:signerId/signature-image',
      'POST portal/signatures/:signerId/sign',
    ];
    const found = routes.filter((r) => signatureRoutes.includes(r.key));
    expect(found.map((r) => r.key).sort()).toEqual([...signatureRoutes].sort());
    for (const r of found) {
      expect(r.guards).toContain(PortalAuthGuard);
      expect(r.portalRoute).toBe(true);
    }

    const s = await setupPortalOrg();
    const token = signUserAccessToken({
      sub: s.user.id,
      email: 'm@example.com',
    });
    await request(app.getHttpServer())
      .get('/portal/signatures')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', `de_at=${token}`)
      .expect(401);
  });

  it('never uses the member JwtAuthGuard on a portal route', () => {
    const offenders = routes
      .filter((r) => r.guards.includes(JwtAuthGuard))
      .map((r) => r.key);
    expect(offenders).toEqual([]);
  });

  it('marks every portal route with @PortalRoute()', () => {
    const missing = routes.filter((r) => !r.portalRoute).map((r) => r.key);
    expect(missing).toEqual([]);
  });

  it('rejects a member session (de_at) on a portal route', async () => {
    const s = await setupPortalOrg();
    const token = signUserAccessToken({
      sub: s.user.id,
      email: 'm@example.com',
    });
    await request(app.getHttpServer())
      .get('/portal/documents')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', `de_at=${token}`)
      .expect(401);
  });

  it('rejects a portal session on a member route', async () => {
    const s = await portalSetup();
    await request(app.getHttpServer())
      .get(`/organizations/${s.organization.id}/customers`)
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', s.cookie)
      .expect(401);
  });

  it('accepts the portal session on its own organization portal (control)', async () => {
    const s = await portalSetup();
    await request(app.getHttpServer())
      .get('/portal/documents')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', s.cookie)
      .expect(200);
  });

  it('rejects a portal session of organization A on the portal of organization B', async () => {
    const a = await portalSetup();
    const b = await setupPortalOrg();
    await request(app.getHttpServer())
      .get('/portal/documents')
      .set('X-Portal-Slug', b.organization.slug)
      .set('Cookie', a.cookie)
      .expect(401);
  });
});
