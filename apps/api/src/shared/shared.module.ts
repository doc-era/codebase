import { Global, Module } from '@nestjs/common';
import { EncryptTextUseCase } from './useCases/encryptText.useCase';
import { DecryptTextUseCase } from './useCases/decryptText.useCase';
import { GenerateRandomTokenUseCase } from './useCases/generate-random-token.useCase';

@Global()
@Module({
  imports: [],
  providers: [
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
  ],
  exports: [EncryptTextUseCase, DecryptTextUseCase, GenerateRandomTokenUseCase],
  controllers: [],
})
export class SharedModule {}
