/**
 * ICP-Brasil Signature Policies (Políticas de Assinatura)
 * Conforme DOC-ICP-15.03 - Visão Geral das Políticas de Assinatura Digital
 */

/**
 * Tipos de Políticas de Assinatura ICP-Brasil
 */
export enum SignaturePolicyType {
  /**
   * PA_AD_RB - Política de Assinatura Digital com Referências Básicas
   * - Mínimo obrigatório para ICP-Brasil
   * - Inclui certificado do signatário
   * - Não requer timestamp ou validação de revogação no momento da assinatura
   * - Adequada para documentos de curto prazo
   */
  PA_AD_RB = 'PA_AD_RB',

  /**
   * PA_AD_RT - Política de Assinatura Digital com Referências de Tempo
   * - Inclui PA_AD_RB + Carimbo de Tempo (Timestamp)
   * - Prova quando o documento foi assinado
   * - Requer TSA (Time Stamp Authority)
   * - Adequada para documentos de médio prazo
   */
  PA_AD_RT = 'PA_AD_RT',

  /**
   * PA_AD_RC - Política de Assinatura Digital com Referências Completas
   * - Inclui PA_AD_RT + Validação de Revogação (OCSP/CRL)
   * - Referências completas de certificados
   * - Validação no momento da assinatura
   * - Adequada para documentos importantes
   */
  PA_AD_RC = 'PA_AD_RC',

  /**
   * PA_AD_RA - Política de Assinatura Digital com Referências para Arquivamento
   * - Inclui PA_AD_RC + Validação de Longo Prazo (LTV)
   * - Informações para validação futura embedadas
   * - Adequada para documentos de longo prazo (anos/décadas)
   * - Equivalente a PAdES-LTV
   */
  PA_AD_RA = 'PA_AD_RA',
}

/**
 * OIDs (Object Identifiers) das Políticas ICP-Brasil
 * Conforme DOC-ICP-15.03
 */
export const SIGNATURE_POLICY_OIDS: Record<SignaturePolicyType, string> = {
  [SignaturePolicyType.PA_AD_RB]: '2.16.76.1.7.1.1.1',
  [SignaturePolicyType.PA_AD_RT]: '2.16.76.1.7.1.1.2',
  [SignaturePolicyType.PA_AD_RC]: '2.16.76.1.7.1.1.3',
  [SignaturePolicyType.PA_AD_RA]: '2.16.76.1.7.1.1.4',
};

/**
 * Descrições detalhadas das políticas
 */
export const SIGNATURE_POLICY_DESCRIPTIONS: Record<
  SignaturePolicyType,
  string
> = {
  [SignaturePolicyType.PA_AD_RB]:
    'Política de Assinatura Digital com Referências Básicas - Mínimo obrigatório ICP-Brasil',
  [SignaturePolicyType.PA_AD_RT]:
    'Política de Assinatura Digital com Referências de Tempo - Inclui Timestamp',
  [SignaturePolicyType.PA_AD_RC]:
    'Política de Assinatura Digital com Referências Completas - Inclui validação de revogação',
  [SignaturePolicyType.PA_AD_RA]:
    'Política de Assinatura Digital com Referências para Arquivamento - Validação de longo prazo',
};

/**
 * Requisitos de cada política
 */
export interface SignaturePolicyRequirements {
  certificate: boolean; // Certificado digital obrigatório
  revocationCheck: boolean; // Verificação de revogação obrigatória
  timestamp: boolean; // Timestamp obrigatório (TSA)
  ltv: boolean; // Long Term Validation obrigatório
  minValidityYears: number; // Validade mínima esperada em anos
}

/**
 * Requisitos de cada política ICP-Brasil
 */
export const POLICY_REQUIREMENTS: Record<
  SignaturePolicyType,
  SignaturePolicyRequirements
> = {
  [SignaturePolicyType.PA_AD_RB]: {
    certificate: true,
    revocationCheck: false,
    timestamp: false,
    ltv: false,
    minValidityYears: 1,
  },
  [SignaturePolicyType.PA_AD_RT]: {
    certificate: true,
    revocationCheck: false,
    timestamp: true, // TSA necessário
    ltv: false,
    minValidityYears: 5,
  },
  [SignaturePolicyType.PA_AD_RC]: {
    certificate: true,
    revocationCheck: true, // OCSP/CRL obrigatório
    timestamp: true,
    ltv: false,
    minValidityYears: 10,
  },
  [SignaturePolicyType.PA_AD_RA]: {
    certificate: true,
    revocationCheck: true,
    timestamp: true,
    ltv: true, // PAdES-LTV obrigatório
    minValidityYears: 30,
  },
};

/**
 * Informações sobre a política usada em uma assinatura
 */
export interface SignaturePolicyInfo {
  type: SignaturePolicyType;
  oid: string;
  description: string;
  appliedAt: Date;
  requirements: SignaturePolicyRequirements;
}

/**
 * Helper para obter informações completas de uma política
 */
export function getSignaturePolicyInfo(
  policyType: SignaturePolicyType,
): SignaturePolicyInfo {
  return {
    type: policyType,
    oid: SIGNATURE_POLICY_OIDS[policyType],
    description: SIGNATURE_POLICY_DESCRIPTIONS[policyType],
    appliedAt: new Date(),
    requirements: POLICY_REQUIREMENTS[policyType],
  };
}

/**
 * Determina automaticamente a política baseada nas features habilitadas
 */
export function determineSignaturePolicy(options: {
  hasRevocationCheck: boolean;
  hasTimestamp: boolean;
  hasLTV: boolean;
}): SignaturePolicyType {
  const { hasRevocationCheck, hasTimestamp, hasLTV } = options;

  // PA_AD_RA: Tudo habilitado
  if (hasRevocationCheck && hasTimestamp && hasLTV) {
    return SignaturePolicyType.PA_AD_RA;
  }

  // PA_AD_RC: Revogação + Timestamp
  if (hasRevocationCheck && hasTimestamp) {
    return SignaturePolicyType.PA_AD_RC;
  }

  // PA_AD_RT: Apenas Timestamp
  if (hasTimestamp) {
    return SignaturePolicyType.PA_AD_RT;
  }

  // PA_AD_RB: Básico (padrão)
  return SignaturePolicyType.PA_AD_RB;
}
