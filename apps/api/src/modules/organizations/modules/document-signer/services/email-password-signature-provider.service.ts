import { Injectable } from '@nestjs/common';
import {
  ISignatureProvider,
  SignatureInfo,
} from './signature-provider.interface';

/**
 * Signature provider for email/password authentication
 * Renders simple visual signature information
 */
@Injectable()
export class EmailPasswordSignatureProvider implements ISignatureProvider {
  public renderSignatureInfo(signature: SignatureInfo): string[] {
    const formattedDate = signature.signedAt.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'America/Sao_Paulo',
    });

    return [
      `Assinado por: ${signature.name} (${signature.email})`,
      `Data/Hora: ${formattedDate}`,
      `Autenticação: ${this.getAuthMethodLabel()}`,
    ];
  }

  public getSignatureMetadata(
    signature: SignatureInfo,
  ): Record<string, unknown> {
    return {
      name: signature.name,
      email: signature.email,
      signedAt: signature.signedAt.toISOString(),
      authenticationMethod: signature.authenticationMethod,
      ...(signature.additionalInfo && { ...signature.additionalInfo }),
    };
  }

  public getAuthMethodLabel(): string {
    return 'Email e Senha';
  }
}
