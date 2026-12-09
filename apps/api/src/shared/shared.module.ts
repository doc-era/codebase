import { Global, Module } from '@nestjs/common';
import { EncryptTextUseCase } from './useCases/encryptText.useCase';
import { DecryptTextUseCase } from './useCases/decryptText.useCase';
import { GenerateRandomTokenUseCase } from './useCases/generate-random-token.useCase';
import { AdvisoryLockService } from './locks/advisory-lock.service';

@Global()
@Module({
  imports: [],
  providers: [
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
    AdvisoryLockService,
  ],
  exports: [
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
    AdvisoryLockService,
  ],
  controllers: [],
})
export class SharedModule {}
