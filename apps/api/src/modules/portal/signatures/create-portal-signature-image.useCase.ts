import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { SignerStatus } from '../../../database/models/signature-request-signer.model';
import { AuditService } from '../../audit/audit.service';
import { CreateSignatureImageUseCase } from '../../organizations/modules/document-signer/useCases/signature-images/create-signature-image.useCase';
import type { CreateSignatureImageDto } from '../../organizations/modules/document-signer/dto/create-signature-image.dto';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = {
  session: PortalSession;
  signerId: string;
  /** Already checked by parseSignatureImageInput (same as the public flow). */
  input: CreateSignatureImageDto;
  imageFile?: Express.Multer.File;
};
type Response = { id: string };

/**
 * Creates a signature image owned by the session client's signer (the owner
 * is checked again when it is used to sign).
 */
@Injectable()
export class CreatePortalSignatureImageUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly createSignatureImageUseCase: CreateSignatureImageUseCase,
    private readonly auditService: AuditService,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { session, signerId, input, imageFile } = params;
    const signer = await findPortalSignerOrFail(session, signerId);
    if (signer.status !== SignerStatus.PENDING) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.signatures.alreadySigned',
      );
    }

    // Uploads to storage: not inside a DB transaction
    const image = await this.createSignatureImageUseCase.execute({
      signerId: signer.id,
      type: input.type,
      textData: input.textData,
      drawData: input.drawData,
      imageFile,
    });

    await this.auditService.log({
      organizationId: session.organizationId,
      customerAccountId: session.accountId,
      actor: { type: 'external', id: session.accountId, name: signer.name },
      action: AuditAction.CREATE,
      resourceType: AuditResourceType.SIGNATURE_IMAGE,
      resourceId: image.id,
      metadata: { details: { signerId, type: input.type } },
    });

    return { id: image.id };
  }
}
