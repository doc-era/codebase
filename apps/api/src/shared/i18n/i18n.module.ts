import { Global, Module } from '@nestjs/common';
import {
  defaultMessagesProvider,
  I18N_MESSAGES,
  I18nService,
} from './i18n.service';

@Global()
@Module({
  providers: [
    { provide: I18N_MESSAGES, useValue: defaultMessagesProvider },
    I18nService,
  ],
  exports: [I18nService, I18N_MESSAGES],
})
export class I18nModule {}
