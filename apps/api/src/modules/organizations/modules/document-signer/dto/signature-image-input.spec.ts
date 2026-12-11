import { SignatureImageType } from '../../../../../database/models/signature-image.model';
import { parseSignatureImageInput } from './signature-image-input';

describe('parseSignatureImageInput', () => {
  it.each([
    [{ type: SignatureImageType.UPLOAD }, 'imageFileRequired'],
    [{ type: SignatureImageType.TEXT }, 'textDataRequired'],
    [{ type: SignatureImageType.DRAW }, 'drawDataRequired'],
    [{ type: SignatureImageType.TEXT, textData: '{bad' }, 'textDataInvalid'],
  ])('rejects %j with a code', (body, key) => {
    expect(() => parseSignatureImageInput(body)).toThrow(
      expect.objectContaining({
        status: 400,
        code: `errors.signing.signatureImage.${key}`,
      }),
    );
  });

  it('parses multipart text data sent as a JSON string', () => {
    const dto = parseSignatureImageInput({
      type: SignatureImageType.TEXT,
      textData: JSON.stringify({ name: 'Ana', font: 'Arial' }),
    });
    expect(dto.textData).toEqual({ name: 'Ana', font: 'Arial' });
  });
});
