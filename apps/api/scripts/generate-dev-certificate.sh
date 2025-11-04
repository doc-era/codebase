#!/bin/bash

################################################################################
# Script para gerar certificado digital de desenvolvimento
# Para uso com o sistema de assinatura digital de PDFs
################################################################################

set -e  # Exit on error

# Cores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configurações padrão
DEFAULT_CERT_DIR="$HOME/.doc-era/certificates"
DEFAULT_PASSWORD="dev123"
VALIDITY_DAYS=365

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  Gerador de Certificado Digital para Desenvolvimento      ║${NC}"
echo -e "${BLUE}║  Sistema de Assinatura Digital - Doc Era                  ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Verificar se OpenSSL está instalado
if ! command -v openssl &> /dev/null; then
    echo -e "${RED}❌ Erro: OpenSSL não está instalado!${NC}"
    echo ""
    echo "Por favor, instale o OpenSSL primeiro:"
    echo "  macOS:   brew install openssl"
    echo "  Ubuntu:  sudo apt-get install openssl"
    echo ""
    exit 1
fi

echo -e "${GREEN}✓${NC} OpenSSL encontrado: $(openssl version)"
echo ""

# Perguntar sobre o diretório de saída
echo -e "${YELLOW}📁 Onde deseja salvar o certificado?${NC}"
echo -e "   Padrão: ${DEFAULT_CERT_DIR}"
read -p "   Pressione Enter para usar o padrão ou digite um caminho: " CERT_DIR
CERT_DIR=${CERT_DIR:-$DEFAULT_CERT_DIR}

# Criar diretório se não existir
if [ ! -d "$CERT_DIR" ]; then
    echo -e "${BLUE}📂 Criando diretório: ${CERT_DIR}${NC}"
    mkdir -p "$CERT_DIR"
fi

# Perguntar sobre a senha
echo ""
echo -e "${YELLOW}🔐 Senha do certificado${NC}"
echo -e "   Padrão: ${DEFAULT_PASSWORD} (para desenvolvimento)"
read -sp "   Digite uma senha ou pressione Enter para usar a padrão: " CERT_PASSWORD
echo ""
CERT_PASSWORD=${CERT_PASSWORD:-$DEFAULT_PASSWORD}

# Perguntar sobre informações do certificado
echo ""
echo -e "${YELLOW}ℹ️  Informações do certificado${NC}"
echo -e "   (Pressione Enter para usar os valores padrão)"
echo ""

read -p "   País (BR): " COUNTRY
COUNTRY=${COUNTRY:-BR}

read -p "   Estado (SP): " STATE
STATE=${STATE:-SP}

read -p "   Cidade (São Paulo): " CITY
CITY=${CITY:-São Paulo}

read -p "   Organização (Doc Era): " ORGANIZATION
ORGANIZATION=${ORGANIZATION:-Doc Era}

read -p "   Nome (Sistema de Assinatura Digital): " COMMON_NAME
COMMON_NAME=${COMMON_NAME:-Sistema de Assinatura Digital}

# Caminhos dos arquivos
TEMP_DIR=$(mktemp -d)
PRIVATE_KEY="$TEMP_DIR/private.key"
CERTIFICATE="$TEMP_DIR/certificate.crt"
P12_FILE="$CERT_DIR/development.p12"

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}🔧 Gerando certificado...${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# 1. Gerar chave privada RSA 2048 bits
echo -e "${BLUE}→${NC} Gerando chave privada RSA (2048 bits)..."
openssl genrsa -out "$PRIVATE_KEY" 2048 2>/dev/null
echo -e "${GREEN}  ✓${NC} Chave privada gerada"

# 2. Gerar certificado auto-assinado
echo -e "${BLUE}→${NC} Gerando certificado auto-assinado (válido por $VALIDITY_DAYS dias)..."
openssl req -new -x509 \
    -key "$PRIVATE_KEY" \
    -out "$CERTIFICATE" \
    -days "$VALIDITY_DAYS" \
    -subj "/C=$COUNTRY/ST=$STATE/L=$CITY/O=$ORGANIZATION/CN=$COMMON_NAME" \
    2>/dev/null
echo -e "${GREEN}  ✓${NC} Certificado gerado"

# 3. Converter para formato P12/PFX
echo -e "${BLUE}→${NC} Convertendo para formato P12/PFX..."
openssl pkcs12 -export \
    -out "$P12_FILE" \
    -inkey "$PRIVATE_KEY" \
    -in "$CERTIFICATE" \
    -name "Doc Era Development Certificate" \
    -passout pass:"$CERT_PASSWORD" \
    2>/dev/null
echo -e "${GREEN}  ✓${NC} Arquivo P12 criado"

# 4. Definir permissões seguras
echo -e "${BLUE}→${NC} Configurando permissões de segurança..."
chmod 600 "$P12_FILE"
echo -e "${GREEN}  ✓${NC} Permissões configuradas (600)"

# Limpar arquivos temporários
rm -rf "$TEMP_DIR"

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ Certificado gerado com sucesso!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Exibir informações do certificado
echo -e "${YELLOW}📋 Informações do Certificado:${NC}"
echo ""
echo "   Arquivo:      $P12_FILE"
echo "   Senha:        $CERT_PASSWORD"
echo "   Validade:     $VALIDITY_DAYS dias"
echo "   Organização:  $ORGANIZATION"
echo "   Nome Comum:   $COMMON_NAME"
echo ""

# Verificar certificado
echo -e "${BLUE}→${NC} Verificando certificado..."
if openssl pkcs12 -in "$P12_FILE" -noout -passin pass:"$CERT_PASSWORD" 2>/dev/null; then
    echo -e "${GREEN}  ✓${NC} Certificado válido e acessível"
else
    echo -e "${RED}  ✗${NC} Erro ao verificar certificado"
    exit 1
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}🔧 Configuração do .env${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Adicione as seguintes linhas ao seu arquivo .env:"
echo ""
echo -e "${GREEN}# Assinatura Digital de PDF${NC}"
echo -e "${GREEN}PDF_SIGNATURE_CERTIFICATE_PATH=${P12_FILE}${NC}"
echo -e "${GREEN}PDF_SIGNATURE_CERTIFICATE_PASSWORD=${CERT_PASSWORD}${NC}"
echo -e "${GREEN}PLATFORM_NAME=Doc Era${NC}"
echo -e "${GREEN}PLATFORM_CONTACT_EMAIL=contato@docera.com.br${NC}"
echo ""

# Oferecer adicionar automaticamente ao .env
ENV_FILE="$(dirname "$0")/../.env"
if [ -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}📝 Deseja adicionar automaticamente ao .env?${NC}"
    read -p "   (s/N): " ADD_TO_ENV
    
    if [[ "$ADD_TO_ENV" =~ ^[Ss]$ ]]; then
        # Verificar se já existe configuração
        if grep -q "PDF_SIGNATURE_CERTIFICATE_PATH" "$ENV_FILE"; then
            echo -e "${YELLOW}   ⚠️  Configuração já existe no .env. Pulando...${NC}"
        else
            echo "" >> "$ENV_FILE"
            echo "# Assinatura Digital de PDF" >> "$ENV_FILE"
            echo "PDF_SIGNATURE_CERTIFICATE_PATH=$P12_FILE" >> "$ENV_FILE"
            echo "PDF_SIGNATURE_CERTIFICATE_PASSWORD=$CERT_PASSWORD" >> "$ENV_FILE"
            echo "PLATFORM_NAME=Doc Era" >> "$ENV_FILE"
            echo "PLATFORM_CONTACT_EMAIL=contato@docera.com.br" >> "$ENV_FILE"
            echo -e "${GREEN}   ✓${NC} Configuração adicionada ao .env"
        fi
    fi
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}📚 Próximos Passos${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "1. ✅ Certificado criado com sucesso"
echo ""
echo "2. 🔧 Configure o .env (se ainda não foi adicionado automaticamente)"
echo ""
echo "3. 📦 Instale as dependências (se ainda não instalou):"
echo "   cd apps/api"
echo "   pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain"
echo ""
echo "4. 🚀 Reinicie a aplicação"
echo "   pnpm run start:dev"
echo ""
echo "5. 🧪 Teste criando uma assinatura digital!"
echo ""

# Informações sobre produção
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${YELLOW}⚠️  ATENÇÃO - Ambiente de Desenvolvimento${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo "Este certificado é AUTO-ASSINADO e deve ser usado APENAS para desenvolvimento!"
echo ""
echo "Para PRODUÇÃO, você precisa de um certificado ICP-Brasil:"
echo "  • e-CNPJ A1 (recomendado)"
echo "  • Custo: ~R\$ 200-500/ano"
echo "  • Autoridades: Serpro, Certisign, Soluti, etc."
echo "  • Validade jurídica completa"
echo ""
echo "Consulte: apps/api/src/modules/organizations/modules/document-signer/DIGITAL_SIGNATURE_SETUP.md"
echo ""

echo -e "${GREEN}✨ Pronto! Seu certificado de desenvolvimento está configurado!${NC}"
echo ""

