import { Injectable } from '@nestjs/common';
import {
  ISignatureProvider,
  SignatureInfo,
} from './signature-provider.interface';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';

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
      `Autenticação: ${this.getAuthMethodLabel(signature.authenticationMethod as SignatureAuthMethod)}`,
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

  public getAuthMethodLabel(authMethod: SignatureAuthMethod): string {
    switch (authMethod) {
      case SignatureAuthMethod.EMAIL_PASSWORD:
        return 'Email e Senha';
      case SignatureAuthMethod.CERTIFICATE:
        return 'Certificado Digital';
      case SignatureAuthMethod.EXTERNAL_EMAIL_CODE:
        return 'Código por Email';
      case SignatureAuthMethod.PORTAL_SESSION:
        return 'Sessão do portal do cliente';
      default:
        return 'Desconhecido';
    }
  }
}
