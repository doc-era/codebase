import { Global, Module } from '@nestjs/common';
import { ConfigService } from './config/config.service';
import { EncryptTextUseCase } from './useCases/encryptText.useCase';
import { DecryptTextUseCase } from './useCases/decryptText.useCase';
import { GenerateRandomTokenUseCase } from './useCases/generate-random-token.useCase';

@Global()
@Module({
  providers: [
    ConfigService,
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
  ],
  exports: [
    ConfigService,
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
  ],
  imports: [],
  controllers: [],
})
export class SharedModule {}
