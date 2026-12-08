import { PDFDocument } from 'pdf-lib';
import { checkPdfProtection } from './pdf-protection';

describe('checkPdfProtection', () => {
  it('reports a normal PDF as not protected', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const bytes = await doc.save();

    await expect(checkPdfProtection(bytes)).resolves.toEqual({
      isProtected: false,
    });
  });

  it('reports an encrypted PDF as protected', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    // pdf-lib refuses to load any file whose trailer has an /Encrypt entry
    doc.context.trailerInfo.Encrypt = doc.context.obj({ Filter: 'Standard' });
    const bytes = await doc.save();

    const result = await checkPdfProtection(bytes);

    expect(result.isProtected).toBe(true);
    expect(result.loadError).toBeInstanceOf(Error);
  });

  it('reports an unreadable file as not protected, with the load error', async () => {
    const result = await checkPdfProtection(Buffer.from('not a pdf'));

    expect(result.isProtected).toBe(false);
    expect(result.loadError).toBeInstanceOf(Error);
  });
});
