import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import StorageFile from '../../../database/models/storage-file.model';

export type SaveFileRecordUseCaseParams = {
  key: string;
  originalFilename?: string;
  mimeType: string;
  size: number;
  folder: string;
  organizationId?: string;
  uploadedBy?: string;
  transaction?: Transaction;
};

export type SaveFileRecordUseCaseResponse = {
  id: string;
  key: string;
  originalFilename?: string;
  mimeType: string;
  size: number;
};

@Injectable()
export class SaveFileRecordUseCase
  implements
    IUseCase<SaveFileRecordUseCaseParams, SaveFileRecordUseCaseResponse>
{
  constructor(
    @InjectModel(StorageFile)
    private storageFileModel: typeof StorageFile,
  ) {}

  async execute({
    key,
    originalFilename,
    mimeType,
    size,
    folder,
    organizationId,
    uploadedBy,
    transaction,
  }: SaveFileRecordUseCaseParams): Promise<SaveFileRecordUseCaseResponse> {
    const storageFile = await this.storageFileModel.create(
      {
        key,
        originalFilename,
        mimeType,
        size,
        folder,
        organizationId,
        uploadedBy,
      },
      { transaction },
    );

    return {
      id: storageFile.id,
      key: storageFile.key,
      originalFilename: storageFile.originalFilename,
      mimeType: storageFile.mimeType,
      size: storageFile.size,
    };
  }
}
