import { Module, Global } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuditService } from './audit.service';
import { AuditInterceptor } from './audit.interceptor';
import { GeolocationService } from './services/geolocation.service';
import { SecurityAlertService } from './services/security-alert.service';
import { DocumentCreatedAuditListener } from './listeners/document-created.listener';
import { DocumentVersionCreatedAuditListener } from './listeners/document-version-created.listener';
import { ApprovalStepCompletedAuditListener } from './listeners/approval-step-completed.listener';
import { ApprovalWorkflowCreatedAuditListener } from './listeners/approval-workflow-created.listener';
import { ListAuditLogsUseCase } from './useCases/list-audit-logs.useCase';
import { GetAuditLogDetailsUseCase } from './useCases/get-audit-log-details.useCase';
import { ExportAuditLogsUseCase } from './useCases/export-audit-logs.useCase';
import { ListSecurityAlertsUseCase } from './useCases/list-security-alerts.useCase';
import { ResolveSecurityAlertUseCase } from './useCases/resolve-security-alert.useCase';
import { GenerateComplianceReportUseCase } from './useCases/generate-compliance-report.useCase';
import { ListAuditLogsController } from './controllers/list-audit-logs.controller';
import { GetAuditLogDetailsController } from './controllers/get-audit-log-details.controller';
import { ExportAuditLogsController } from './controllers/export-audit-logs.controller';
import { ListSecurityAlertsController } from './controllers/list-security-alerts.controller';
import { ResolveSecurityAlertController } from './controllers/resolve-security-alert.controller';
import { GenerateComplianceReportController } from './controllers/generate-compliance-report.controller';
import AuditLog from '../../database/models/audit-log.model';
import SecurityAlert from '../../database/models/security-alert.model';
import OrganizationMember from '../../database/models/organization-member.model';

/**
 * Audit Module
 *
 * This module provides audit logging capabilities across the application.
 * It's marked as Global so the AuditService can be used anywhere without importing the module.
 */
@Global()
@Module({
  imports: [
    SequelizeModule.forFeature([AuditLog, SecurityAlert, OrganizationMember]),
  ],
  providers: [
    AuditService,
    AuditInterceptor,
    GeolocationService,
    SecurityAlertService,
    // Event listeners for automatic audit logging
    DocumentCreatedAuditListener,
    DocumentVersionCreatedAuditListener,
    ApprovalStepCompletedAuditListener,
    ApprovalWorkflowCreatedAuditListener,
    // Use cases
    ListAuditLogsUseCase,
    GetAuditLogDetailsUseCase,
    ExportAuditLogsUseCase,
    ListSecurityAlertsUseCase,
    ResolveSecurityAlertUseCase,
    GenerateComplianceReportUseCase,
  ],
  controllers: [
    ListAuditLogsController,
    GetAuditLogDetailsController,
    ExportAuditLogsController,
    ListSecurityAlertsController,
    ResolveSecurityAlertController,
    GenerateComplianceReportController,
  ],
  exports: [
    AuditService,
    AuditInterceptor,
    GeolocationService,
    SecurityAlertService,
  ],
})
export class AuditModule {}
