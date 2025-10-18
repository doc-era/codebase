import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Modules
import { StorageModule } from '../../../storage/storage.module';

// Models
import Document from '../../../../database/models/document.model';
import DocumentFolder from '../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import DocumentDate from '../../../../database/models/document-date.model';
import DocumentDepartment from '../../../../database/models/document-department.model';
import DocumentFolderDepartment from '../../../../database/models/document-folder-department.model';
import OrganizationDepartment from '../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import StorageFile from '../../../../database/models/storage-file.model';

// Use Cases - Folders
import { CreateFolderUseCase } from './useCases/folders/create-folder.useCase';
import { ListFoldersUseCase } from './useCases/folders/list-folders.useCase';
import { GetFolderTreeUseCase } from './useCases/folders/get-folder-tree.useCase';

// Use Cases - Documents
import { CreateDocumentUseCase } from './useCases/documents/create-document.useCase';
import { UploadVersionUseCase } from './useCases/documents/upload-version.useCase';
import { ListDocumentVersionsUseCase } from './useCases/documents/list-document-versions.useCase';
import { DeleteVersionUseCase } from './useCases/documents/delete-version.useCase';

// Use Cases - Dates
import { CreateDocumentDateUseCase } from './useCases/dates/create-document-date.useCase';
import { UpdateDocumentDateUseCase } from './useCases/dates/update-document-date.useCase';
import { DeleteDocumentDateUseCase } from './useCases/dates/delete-document-date.useCase';
import { ListDocumentDatesUseCase } from './useCases/dates/list-document-dates.useCase';
import { ResolveDocumentDateUseCase } from './useCases/dates/resolve-document-date.useCase';

// Use Cases - Access Control
import { CheckDocumentAccessUseCase } from './useCases/check-document-access.useCase';

// Controllers - Folders
import { CreateFolderController } from './controllers/folders/create-folder.controller';
import { ListFoldersController } from './controllers/folders/list-folders.controller';
import { GetFolderTreeController } from './controllers/folders/get-folder-tree.controller';

// Controllers - Documents
import { CreateDocumentController } from './controllers/documents/create-document.controller';
import { ListDocumentVersionsController } from './controllers/documents/list-document-versions.controller';
import { UploadVersionController } from './controllers/documents/upload-version.controller';
import { DeleteVersionController } from './controllers/documents/delete-version.controller';

// Controllers - Dates
import { CreateDocumentDateController } from './controllers/dates/create-document-date.controller';
import { UpdateDocumentDateController } from './controllers/dates/update-document-date.controller';
import { DeleteDocumentDateController } from './controllers/dates/delete-document-date.controller';
import { ListDocumentDatesController } from './controllers/dates/list-document-dates.controller';
import { ResolveDocumentDateController } from './controllers/dates/resolve-document-date.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Document,
      DocumentFolder,
      DocumentVersion,
      DocumentDate,
      DocumentDepartment,
      DocumentFolderDepartment,
      OrganizationDepartment,
      OrganizationMember,
      StorageFile,
    ]),
    StorageModule,
  ],
  controllers: [
    // Folder controllers
    CreateFolderController,
    ListFoldersController,
    GetFolderTreeController,

    // Document controllers
    CreateDocumentController,
    ListDocumentVersionsController,
    UploadVersionController,
    DeleteVersionController,

    // Date controllers
    CreateDocumentDateController,
    UpdateDocumentDateController,
    DeleteDocumentDateController,
    ListDocumentDatesController,
    ResolveDocumentDateController,
  ],
  providers: [
    // Folder use cases
    CreateFolderUseCase,
    ListFoldersUseCase,
    GetFolderTreeUseCase,

    // Document use cases
    CreateDocumentUseCase,
    UploadVersionUseCase,
    ListDocumentVersionsUseCase,
    DeleteVersionUseCase,

    // Date use cases
    CreateDocumentDateUseCase,
    UpdateDocumentDateUseCase,
    DeleteDocumentDateUseCase,
    ListDocumentDatesUseCase,
    ResolveDocumentDateUseCase,

    // Access control
    CheckDocumentAccessUseCase,
  ],
  exports: [
    CheckDocumentAccessUseCase,
    CreateFolderUseCase,
    ListFoldersUseCase,
    GetFolderTreeUseCase,
    CreateDocumentUseCase,
    UploadVersionUseCase,
    ListDocumentVersionsUseCase,
  ],
})
export class DocumentsModule {}
