import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';
import { CreateSignatureImageDto } from './create-signature-image.dto';

/**
 * Reads and checks a signature image request body (JSON, or multipart where
 * `textData` arrives as a JSON string and the upload as `imageFile`). Shared
 * by every route that creates a signature image (member, public token link,
 * client portal) so they all accept exactly the same input.
 */
export function parseSignatureImageInput(
  body: any,
  imageFile?: Express.Multer.File,
): CreateSignatureImageDto {
  // Parse JSON body if it's a string (multipart/form-data sends JSON as string)
  let dto: CreateSignatureImageDto;
  if (typeof body?.type === 'string') {
    dto = {
      type: body.type as SignatureImageType,
      textData:
        typeof body.textData === 'string'
          ? parseTextData(body.textData)
          : body.textData,
      drawData: body.drawData,
    };
  } else {
    dto = body as CreateSignatureImageDto;
  }

  // Validate based on type
  if (dto.type === SignatureImageType.UPLOAD && !imageFile) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.signatureImage.imageFileRequired',
    );
  }

  if (dto.type === SignatureImageType.TEXT && !dto.textData) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.signatureImage.textDataRequired',
    );
  }

  if (dto.type === SignatureImageType.DRAW && !dto.drawData) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.signatureImage.drawDataRequired',
    );
  }

  return dto;
}

function parseTextData(raw: string): CreateSignatureImageDto['textData'] {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.signatureImage.textDataInvalid',
    );
  }
}
