import { createCanvas, loadImage } from 'canvas';
import { PDFDocument } from 'pdf-lib';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';
import { SignatureImageGeneratorService } from './signature-image-generator.service';

/**
 * Signature images end up embedded in the signed PDF (embedPng), so whatever
 * this service accepts must be a PNG that pdf-lib can embed.
 */
describe('SignatureImageGeneratorService', () => {
  const service = new SignatureImageGeneratorService();
  const PNG_MAGIC = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);

  const drawnPng = () => {
    const canvas = createCanvas(200, 80);
    canvas.getContext('2d').fillRect(10, 30, 180, 10);
    return canvas.toBuffer('image/png');
  };

  const file = (overrides: Partial<Express.Multer.File>) =>
    ({
      mimetype: 'image/png',
      size: 1024,
      buffer: drawnPng(),
      ...overrides,
    }) as Express.Multer.File;

  const embeddable = async (png: Buffer) => {
    const doc = await PDFDocument.create();
    return doc.embedPng(png);
  };

  it('renders a typed name (with accents) into an embeddable PNG', async () => {
    const png = await service.generateSignatureImage(SignatureImageType.TEXT, {
      textData: { name: 'José Conceição', font: 'Times New Roman' },
    });

    expect(png.subarray(0, 8)).toEqual(PNG_MAGIC);
    const image = await loadImage(png);
    expect([image.width, image.height]).toEqual([400, 150]);
    await expect(embeddable(png)).resolves.toBeDefined();
  });

  it('accepts an uploaded PNG as-is', async () => {
    const upload = file({});

    await expect(
      service.generateSignatureImage(SignatureImageType.UPLOAD, {
        imageFile: upload,
      }),
    ).resolves.toBe(upload.buffer);
  });

  it.each([
    [
      'a JPEG',
      { mimetype: 'image/jpeg' },
      'errors.signing.signatureImage.onlyPng',
    ],
    [
      'a file over 2MB',
      { size: 2 * 1024 * 1024 + 1 },
      'errors.signing.signatureImage.tooLarge',
    ],
  ])('rejects %s upload', async (_case, overrides, code) => {
    await expect(
      service.generateSignatureImage(SignatureImageType.UPLOAD, {
        imageFile: file(overrides),
      }),
    ).rejects.toMatchObject({ status: 400, code });
  });

  it('accepts a drawn signature sent as a data URL', async () => {
    const png = drawnPng();

    const result = await service.generateSignatureImage(
      SignatureImageType.DRAW,
      {
        drawData: `data:image/png;base64,${png.toString('base64')}`,
      },
    );

    expect(result).toEqual(png);
    await expect(embeddable(result)).resolves.toBeDefined();
  });

  it('rejects drawn data that is not a PNG', async () => {
    await expect(
      service.generateSignatureImage(SignatureImageType.DRAW, {
        drawData: `data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.signing.signatureImage.notPng',
    });
  });

  it.each([
    [SignatureImageType.TEXT, 'errors.signing.signatureImage.textDataRequired'],
    [
      SignatureImageType.UPLOAD,
      'errors.signing.signatureImage.imageFileRequired',
    ],
    [SignatureImageType.DRAW, 'errors.signing.signatureImage.drawDataRequired'],
    [
      'other' as SignatureImageType,
      'errors.signing.signatureImage.invalidType',
    ],
  ])('rejects %s without its data', async (type, code) => {
    await expect(
      service.generateSignatureImage(type, {}),
    ).rejects.toMatchObject({ status: 400, code });
  });
});
