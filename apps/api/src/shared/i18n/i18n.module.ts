import { Global, Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import User from '../../database/models/user.model';
import Organization from '../../database/models/organization.model';
import Customer from '../../database/models/customer.model';
import SignatureRequestSigner from '../../database/models/signature-request-signer.model';
import {
  defaultMessagesProvider,
  I18N_MESSAGES,
  I18nService,
} from './i18n.service';

@Global()
@Module({
  imports: [
    // localeFor* look up the recipient's language
    SequelizeModule.forFeature([
      User,
      Organization,
      Customer,
      SignatureRequestSigner,
    ]),
  ],
  providers: [
    { provide: I18N_MESSAGES, useValue: defaultMessagesProvider },
    I18nService,
  ],
  exports: [I18nService, I18N_MESSAGES],
})
export class I18nModule {}
