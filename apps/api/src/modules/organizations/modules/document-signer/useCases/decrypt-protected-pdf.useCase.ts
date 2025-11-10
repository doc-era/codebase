import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import StorageFile from '../../../../../database/models/storage-file.model';
import { SignatureRequestDecryptedFile } from '../../../../../database/models/signature-request-decrypted-file.model';

const execAsync = promisify(exec);

type Params = {
  signatureRequestId: string;
  originalVersionId: string;
  storageFileId: string;
  password: string;
  organizationId: string;
};

type Response = {
  decryptedFileId: string;
  storageFileId: string;
};

/**
 * Use case for decrypting password-protected PDF documents
 * Creates an unprotected version stored in signature_request_decrypted_files table
 */
@Injectable()
export class DecryptProtectedPdfUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DecryptProtectedPdfUseCase.name);

  constructor(
    private readonly getFileUseCase: GetFileUseCase,
    private readonly saveFileRecordUseCase: SaveFileRecordUseCase,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(SignatureRequestDecryptedFile)
    private readonly decryptedFileModel: typeof SignatureRequestDecryptedFile,
    @Inject('S3_CLIENT') private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      signatureRequestId,
      originalVersionId,
      storageFileId,
      password,
      organizationId,
    } = params;

    this.logger.log(
      `Decrypting protected PDF for signature request ${signatureRequestId}`,
    );

    let protectedPdfPath: string | null = null;
    let decryptedPdfPath: string | null = null;

    try {
      // 1. Check if decrypted file already exists for this request
      const existingDecrypted = await this.decryptedFileModel.findOne({
        where: { signatureRequestId },
        transaction,
      });

      if (existingDecrypted) {
        this.logger.debug(
          `Decrypted file already exists for request ${signatureRequestId}`,
        );
        return {
          decryptedFileId: existingDecrypted.id,
          storageFileId: existingDecrypted.storageFileId,
        };
      }

      // 2. Get storage file info
      const storageFile = await this.storageFileModel.findByPk(storageFileId, {
        transaction,
      });

      if (!storageFile) {
        throw new NotFoundException(`Storage file ${storageFileId} not found`);
      }

      // 3. Download protected PDF to temp directory
      const tempDir = os.tmpdir();
      protectedPdfPath = path.join(
        tempDir,
        `protected-${signatureRequestId}.pdf`,
      );
      decryptedPdfPath = path.join(
        tempDir,
        `decrypted-${signatureRequestId}.pdf`,
      );

      this.logger.debug(`Downloading protected PDF to: ${protectedPdfPath}`);
      const fileBuffer = await this.getFileUseCase.execute({
        key: storageFile.key,
      });
      fs.writeFileSync(protectedPdfPath, fileBuffer);

      // 4. Decrypt PDF using qpdf or pdf-lib
      this.logger.debug('Attempting to decrypt PDF...');
      const decryptedBuffer = await this.decryptPdf(
        protectedPdfPath,
        decryptedPdfPath,
        password,
      );

      // 5. Upload decrypted PDF to storage
      const bucketName =
        this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');
      const fileName = `${randomUUID()}.pdf`;
      const key = `decrypted-pdfs/${organizationId}/${fileName}`;

      const putCommand = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: decryptedBuffer,
        ContentType: 'application/pdf',
        ContentLength: decryptedBuffer.length,
      });

      await this.s3Client.send(putCommand);

      // 6. Save file record to database
      const decryptedFileName = `decrypted-${storageFile.originalFilename}`;
      const uploadedFile = await this.saveFileRecordUseCase.execute({
        key,
        originalFilename: decryptedFileName,
        mimeType: 'application/pdf',
        size: decryptedBuffer.length,
        folder: 'decrypted-pdfs',
        organizationId,
        uploadedBy: null, // System-generated file
        transaction,
      });

      // 7. Create decrypted file record
      const decryptedFile = await this.decryptedFileModel.create(
        {
          signatureRequestId,
          originalVersionId,
          storageFileId: uploadedFile.id,
        },
        { transaction },
      );

      this.logger.debug(
        `Successfully decrypted PDF and created record ${decryptedFile.id}`,
      );

      return {
        decryptedFileId: decryptedFile.id,
        storageFileId: uploadedFile.id,
      };
    } catch (error) {
      // Check if error is related to incorrect password
      const errorMessage = error.message?.toLowerCase() || '';
      if (
        errorMessage.includes('password') ||
        errorMessage.includes('incorrect') ||
        errorMessage.includes('invalid password')
      ) {
        throw new BadRequestException(
          'Senha incorreta. Verifique e tente novamente.',
        );
      }

      this.logger.error(
        `Error decrypting PDF for request ${signatureRequestId}: ${error.message}`,
        error.stack,
      );
      throw new BadRequestException(
        'Não foi possível descriptografar o PDF. Verifique se a senha está correta.',
      );
    } finally {
      // Clean up temp files
      if (protectedPdfPath && fs.existsSync(protectedPdfPath)) {
        try {
          fs.unlinkSync(protectedPdfPath);
          this.logger.debug(`Cleaned up temp file: ${protectedPdfPath}`);
        } catch (cleanupError) {
          this.logger.error(
            `Failed to clean up temp file: ${cleanupError.message}`,
          );
        }
      }

      if (decryptedPdfPath && fs.existsSync(decryptedPdfPath)) {
        try {
          fs.unlinkSync(decryptedPdfPath);
          this.logger.debug(`Cleaned up temp file: ${decryptedPdfPath}`);
        } catch (cleanupError) {
          this.logger.error(
            `Failed to clean up temp file: ${cleanupError.message}`,
          );
        }
      }
    }
  }

  /**
   * Decrypt a password-protected PDF
   * Uses qpdf (required for proper decryption)
   */
  private async decryptPdf(
    inputPath: string,
    outputPath: string,
    password: string,
  ): Promise<Buffer> {
    // Check if qpdf is installed first
    try {
      await execAsync('which qpdf');
    } catch (error) {
      this.logger.error('qpdf is not installed on this system');
      throw new BadRequestException(
        'O sistema não está configurado para processar PDFs protegidos por senha. ' +
          'Entre em contato com o suporte técnico. (Erro: qpdf não instalado)',
      );
    }

    // Try using qpdf to decrypt
    try {
      await this.decryptWithQpdf(inputPath, outputPath, password);
      const decryptedBuffer = fs.readFileSync(outputPath);
      this.logger.debug('Successfully decrypted PDF using qpdf');
      return decryptedBuffer;
    } catch (qpdfError) {
      this.logger.error(`qpdf decryption failed: ${qpdfError.message}`);

      // Check if it's a password error
      const errorMessage = qpdfError.message?.toLowerCase() || '';
      if (
        errorMessage.includes('password') ||
        errorMessage.includes('invalid')
      ) {
        throw new BadRequestException(
          'Senha incorreta para o PDF. Por favor, verifique e tente novamente.',
        );
      }

      throw new BadRequestException(
        'Não foi possível descriptografar o PDF. Verifique se o arquivo não está corrompido.',
      );
    }
  }

  /**
   * Decrypt PDF using qpdf command-line tool
   */
  private async decryptWithQpdf(
    inputPath: string,
    outputPath: string,
    password: string,
  ): Promise<void> {
    // Escape password for shell command
    const escapedPassword = password.replace(/'/g, "'\\''");

    const command = `qpdf --password='${escapedPassword}' --decrypt '${inputPath}' '${outputPath}'`;

    try {
      const { stdout, stderr } = await execAsync(command);
      if (stderr && !stderr.includes('warning')) {
        this.logger.warn(`qpdf stderr: ${stderr}`);
      }
      if (stdout) {
        this.logger.debug(`qpdf stdout: ${stdout}`);
      }
    } catch (error) {
      throw new Error(`qpdf execution failed: ${error.message}`);
    }
  }
}
