import express from 'express';
import multer from 'multer';
import { AddressInfo } from 'node:net';
import { decodeUploadFilename } from './decode-upload-filename';

/** The name multer reports for a file uploaded the way a browser sends it. */
async function nameSeenByMulter(filename: string): Promise<string> {
  const app = express();
  app.post('/', multer().single('file'), (req, res) => {
    res.json({ name: req.file!.originalname });
  });
  const server = app.listen(0);
  try {
    const form = new FormData();
    form.append('file', new Blob(['x']), filename);
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      method: 'POST',
      body: form,
    });
    return ((await response.json()) as { name: string }).name;
  } finally {
    server.close();
  }
}

describe('decodeUploadFilename', () => {
  it('restores accents in a name uploaded through multer', async () => {
    const uploaded = await nameSeenByMulter('Procuração às 13h.png');
    expect(decodeUploadFilename(uploaded)).toBe('Procuração às 13h.png');
  });

  it('joins the separate accents of macOS file names', async () => {
    const decomposed = 'Captura de Tela às 13.png'.normalize('NFD');
    const uploaded = await nameSeenByMulter(decomposed);
    expect(decodeUploadFilename(uploaded)).toBe('Captura de Tela às 13.png');
  });

  it('leaves names that are already right alone', () => {
    expect(decodeUploadFilename('contrato.pdf')).toBe('contrato.pdf');
    expect(decodeUploadFilename('Relatório.pdf')).toBe('Relatório.pdf');
    expect(decodeUploadFilename('plano €.pdf')).toBe('plano €.pdf');
  });
});
