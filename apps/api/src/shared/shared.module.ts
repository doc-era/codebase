import { Global, Module } from '@nestjs/common';
import { EncryptTextUseCase } from './useCases/encryptText.useCase';
import { DecryptTextUseCase } from './useCases/decryptText.useCase';
import { GenerateRandomTokenUseCase } from './useCases/generate-random-token.useCase';

@Global()
@Module({
  providers: [
    EncryptTextUseCase,
    DecryptTextUseCase,
    GenerateRandomTokenUseCase,
  ],
  exports: [EncryptTextUseCase, DecryptTextUseCase, GenerateRandomTokenUseCase],
  imports: [],
  controllers: [],
})
export class SharedModule {}
