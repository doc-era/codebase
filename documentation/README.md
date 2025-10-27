# Documentação do Projeto

Este diretório contém a documentação técnica do projeto, organizada por módulos e tópicos.

## Estrutura

### API (Backend)

- **[Use Cases](./api/useCases.md)**: Guia completo sobre como criar e testar Use Cases no backend
  - Filosofia e arquitetura
  - Padrões de implementação
  - Transaction handling
  - Event publishing
  - Testing patterns
  - Exemplos completos

### Frontend

- **[Components and Structure](./frontend/components-and-structure.md)**: Guia completo sobre estrutura e desenvolvimento frontend
  - Estrutura de diretórios
  - Next.js App Router
  - React Query e hooks de API
  - Componentes e Shadcn UI
  - Contextos e Guards
  - Padrões de código

## Como Usar Esta Documentação

### Para Desenvolvedores Novos no Projeto

1. Comece lendo o [README.md](../README.md) principal do projeto
2. Leia o [SYSTEM_OVERVIEW.md](../SYSTEM_OVERVIEW.md) para entender o sistema completo
3. Consulte o [ROADMAP.md](../ROADMAP.md) para ver o estado atual e futuro do projeto
4. Use esta documentação técnica como referência durante o desenvolvimento

### Para Desenvolvimento de Features

1. Consulte o [ROADMAP.md](../ROADMAP.md) para entender a feature
2. Leia o [Use Cases Guide](./api/useCases.md) para implementar a lógica de negócio
3. Siga os padrões estabelecidos no código existente

### Para Revisão de Código

Use esta documentação como checklist para garantir que:

- Padrões de arquitetura estão sendo seguidos
- Testes foram implementados corretamente
- Transações estão sendo gerenciadas adequadamente
- Eventos estão sendo publicados quando necessário

## Documentos Principais do Projeto

| Documento                                                | Descrição                                       | Público-Alvo        |
| -------------------------------------------------------- | ----------------------------------------------- | ------------------- |
| [README.md](../README.md)                                | Visão geral e setup do projeto                  | Todos               |
| [SYSTEM_OVERVIEW.md](../SYSTEM_OVERVIEW.md)              | Descrição completa do sistema e funcionalidades | Business & Tech     |
| [ROADMAP.md](../ROADMAP.md)                              | Planejamento e status de features               | Product & Tech      |
| [CLAUDE.md](../CLAUDE.md)                                | Regras e contexto para IA                       | AI Assistant        |
| [Use Cases Guide](./api/useCases.md)                     | Guia técnico de implementação backend           | Backend Developers  |
| [Frontend Guide](./frontend/components-and-structure.md) | Guia técnico de desenvolvimento frontend        | Frontend Developers |

## Contribuindo

Ao adicionar nova documentação:

1. Mantenha a estrutura organizada por módulo (api/, frontend/, etc.)
2. Use Markdown para formatação
3. Inclua exemplos práticos sempre que possível
4. Mantenha este README atualizado com novos documentos

## Próximas Documentações Planejadas

- [x] Backend Use Cases Guide
- [x] Frontend Components Guide
- [ ] API Endpoints Documentation
- [ ] Database Schema Documentation
- [ ] Event System Documentation (RabbitMQ)
- [ ] Testing Strategy Guide
- [ ] Deployment Guide
- [ ] Environment Variables Reference
- [ ] Performance Optimization Guide
- [ ] Security Best Practices

## Estrutura da Documentação

```
documentation/
├── README.md                                    # Este arquivo
├── api/
│   └── useCases.md                             # Guia de Use Cases (Backend)
└── frontend/
    └── components-and-structure.md             # Guia de Componentes e Estrutura (Frontend)
```

---

**Última Atualização**: 27/10/2025
