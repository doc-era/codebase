import { Controller, Get } from '@nestjs/common';
import { PdfDigitalSignatureService } from '../services/pdf-digital-signature.service';
import * as fs from 'node:fs';

@Controller()
export class TestController {
  constructor(
    private readonly pdfDigitalSignature: PdfDigitalSignatureService,
  ) {}

  @Get('test-pdf-signature')
  public async testPdfSignature() {
    const pdfBuffer = fs.readFileSync(
      '/Users/thiagoramireskairala/Documents/Pessoal/shopee/repo/pdfs/test.pdf',
    );
    const signedPdfBuffer = await this.pdfDigitalSignature.signPdf(pdfBuffer);

    fs.writeFileSync(
      '/Users/thiagoramireskairala/Documents/Pessoal/shopee/repo/pdfs/test-signed.pdf',
      signedPdfBuffer,
    );
    return {
      message: 'PDF signed successfully',
    };
  }
}
