# Frontend - Guia de Estrutura e Componentes

Este documento descreve como o frontend da aplicação está estruturado, incluindo componentes, hooks, roteamento e padrões de desenvolvimento.

## Índice

- [Visão Geral](#visão-geral)
- [Estrutura de Diretórios](#estrutura-de-diretórios)
- [Next.js App Router](#nextjs-app-router)
- [React Query e Hooks de API](#react-query-e-hooks-de-api)
- [Componentes](#componentes)
- [Shadcn UI](#shadcn-ui)
- [Contextos](#contextos)
- [Guards de Permissão](#guards-de-permissão)
- [Tipos TypeScript](#tipos-typescript)
- [Padrões de Código](#padrões-de-código)
- [Textos e i18n](#textos-e-i18n)
- [Checklist](#checklist)

---

## Visão Geral

### Stack Tecnológica

- **Framework**: Next.js 14+ com App Router
- **UI Library**: Shadcn UI + Tailwind CSS
- **State Management**: React Query (TanStack Query)
- **HTTP Client**: Axios
- **Forms**: React Hook Form + Zod
- **Icons**: Lucide React
- **Language**: TypeScript

### Filosofia

1. **Component-First**: Tudo é um componente reutilizável
2. **Server Components**: Use Server Components sempre que possível
3. **Client Components**: Use `"use client"` apenas quando necessário (state, effects, hooks)
4. **Type Safety**: TypeScript em tudo
5. **UI Consistency**: Shadcn UI para componentes base

---

## Estrutura de Diretórios

```
apps/web/src/
├── app/                        # Next.js App Router (rotas)
│   ├── dashboard/              # Dashboard do usuário
│   │   └── [orgId]/            # Rotas dinâmicas por organização
│   ├── admin/                  # Dashboard administrativo
│   ├── auth/                   # Autenticação (login, register, etc)
│   ├── invitations/            # Aceite de convites
│   ├── layout.tsx              # Layout raiz
│   └── page.tsx                # Página inicial
│
├── components/                 # Componentes React
│   ├── ui/                     # Componentes base Shadcn UI
│   ├── documents/              # Componentes relacionados a documentos
│   ├── dashboard/              # Componentes do dashboard
│   ├── settings/               # Componentes de configurações
│   ├── guards/                 # Guards de permissão
│   ├── layout/                 # Componentes de layout (sidebar, header)
│   └── providers.tsx           # Providers globais
│
├── hooks/                      # Custom Hooks
│   ├── api/                    # Hooks de API (React Query)
│   │   ├── auth/               # Autenticação
│   │   ├── documents/          # Documentos
│   │   ├── organizations/      # Organizações
│   │   └── useAxios.ts         # Cliente HTTP
│   └── use-*.ts                # Hooks utilitários
│
├── contexts/                   # React Contexts
│   ├── OrganizationContext.tsx # Contexto de organização
│   └── AdminPermissionsContext.tsx
│
├── types/                      # Tipos TypeScript
│   ├── comment.ts
│   ├── document.ts
│   └── ...
│
├── lib/                        # Utilitários
│   ├── utils.ts                # Utilitários gerais (cn, etc)
│   ├── dateUtils.ts            # Utilitários de data
│   └── ...
│
└── assets/                     # Assets estáticos (SVGs, etc)
```

### Organização de Componentes

```
components/
├── ui/                         # ← Componentes base do Shadcn UI
│   ├── button.tsx
│   ├── dialog.tsx
│   ├── input.tsx
│   └── ...
│
├── documents/                  # ← Componentes por feature
│   ├── DocumentTreeView.tsx   # Componentes principais
│   ├── CreateDocumentDialog.tsx
│   └── comments/              # Sub-feature
│       ├── CommentsSidebar.tsx
│       ├── CommentThread.tsx
│       └── CommentEditor.tsx
│
└── guards/                     # ← Componentes especiais
    └── OrganizationPermissionGuard.tsx
```

---

## Next.js App Router

### Estrutura de Rotas

O App Router do Next.js usa o sistema de arquivos para definir rotas:

```
app/
├── page.tsx                    # / (raiz)
├── layout.tsx                  # Layout global
│
├── auth/
│   ├── login/
│   │   └── page.tsx            # /auth/login
│   ├── register/
│   │   └── page.tsx            # /auth/register
│   └── layout.tsx              # Layout para auth
│
└── dashboard/
    ├── [orgId]/                # Rota dinâmica
    │   ├── page.tsx            # /dashboard/:orgId
    │   ├── documents/
    │   │   └── page.tsx        # /dashboard/:orgId/documents
    │   └── settings/
    │       └── page.tsx        # /dashboard/:orgId/settings
    └── layout.tsx
```

### Server vs Client Components

**Server Components (padrão)**:

```typescript
// Sem "use client" - é Server Component por padrão
export default function DashboardPage() {
  return (
    <div>
      <h1>Dashboard</h1>
      {/* Pode usar Client Components aqui */}
      <StatCard value={100} />
    </div>
  );
}
```

**Client Components**:

```typescript
"use client"; // ← Necessário para usar state, effects, etc

import { useState } from "react";

export function StatCard({ value }: { value: number }) {
  const [count, setCount] = useState(value);

  return <div onClick={() => setCount(count + 1)}>{count}</div>;
}
```

**Quando usar Client Components:**

- Quando usar `useState`, `useEffect`, `useContext`
- Quando usar event handlers (`onClick`, etc)
- Quando usar hooks customizados (React Query, etc)
- Quando usar browser APIs (`localStorage`, etc)

### Layouts

Layouts são compartilhados entre páginas:

```typescript
// app/dashboard/layout.tsx
import { AppSidebar } from "@/components/layout/AppSidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen">
      <AppSidebar />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
```

### Páginas Dinâmicas

```typescript
// app/dashboard/[orgId]/page.tsx
"use client";

import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>
}

export default function DashboardPage({params}: Props) {
  const { orgId } = use<{ orgId: string }>(params); // ← Pega parâmetros da URL

  return <div>Organization ID: {orgId}</div>;
}
```

---

## React Query e Hooks de API

### Estrutura de Hooks

Todos os hooks de API seguem o padrão:

```
hooks/api/
├── documents/
│   ├── comments/
│   │   ├── use-list-comments.query.tsx      # GET (query)
│   │   ├── use-create-comment.mutation.tsx  # POST (mutation)
│   │   ├── use-update-comment.mutation.tsx  # PUT (mutation)
│   │   └── index.ts                         # Re-export
│   ├── use-folder-tree.query.tsx
│   └── use-create-document.mutation.tsx
└── useAxios.ts                              # Cliente HTTP
```

### useAxios - Cliente HTTP

```typescript
// hooks/api/useAxios.ts
import { createApiClient } from "@/lib/api-client";
import { logout } from "@/lib/session";

// Uma instância por módulo. A sessão é o cookie httpOnly `de_at` definido pela
// API: o cliente usa `withCredentials` e envia `X-CSRF-Token` (cookie `de_csrf`)
// em POST/PUT/PATCH/DELETE. Nenhum token é guardado ou lido no JS.
// Em 401 encerra a sessão e volta ao login com ?redirect=<rota atual>.
const apiClient = createApiClient({
  onUnauthorized: () => logout({ returnHere: true }),
});

export const useAxios = () => apiClient;
```

### Query Hook (GET)

```typescript
// hooks/api/documents/comments/use-list-comments.query.tsx
"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { CommentsListResponse } from "@/types/comment";

interface ListCommentsParams {
  organizationId: string;
  documentId: string;
  documentVersionId?: string;
  isResolved?: boolean;
  page?: number;
  limit?: number;
}

export function useListCommentsQuery(params: ListCommentsParams) {
  const api = useAxios();
  const { organizationId, documentId, ...queryParams } = params;

  return useQuery({
    queryKey: [
      "comments",
      organizationId,
      documentId,
      queryParams.documentVersionId,
      queryParams.isResolved,
      queryParams.page,
      queryParams.limit,
    ],
    queryFn: async () => {
      const response = await api.get<CommentsListResponse>(
        `/organizations/${organizationId}/documents/${documentId}/comments`,
        { params: queryParams }
      );
      return response.data;
    },
    enabled: !!organizationId && !!documentId,
  });
}
```

**Estrutura de Query Hook:**

1. `"use client"` no topo
2. Importar `useQuery` e `useAxios`
3. Definir tipos de parâmetros e resposta
4. Criar `queryKey` única (array com dependências)
5. Implementar `queryFn` com chamada API
6. Usar `enabled` para conditional fetching

### Mutation Hook (POST, PUT, DELETE)

```typescript
// hooks/api/documents/comments/use-create-comment.mutation.tsx
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { DocumentComment } from "@/types/comment";

interface CreateCommentParams {
  organizationId: string;
  documentId: string;
  content: string;
  documentVersionId?: string;
  parentCommentId?: string;
}

export function useCreateCommentMutation() {
  const api = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateCommentParams) => {
      const { organizationId, documentId, ...body } = params;

      const response = await api.post<DocumentComment>(
        `/organizations/${organizationId}/documents/${documentId}/comments`,
        body
      );

      return response.data;
    },

    onSuccess: (data, variables) => {
      // Invalidar queries relacionadas
      queryClient.invalidateQueries({
        queryKey: ["comments", variables.organizationId, variables.documentId],
      });

      toast.success("Comentário criado com sucesso!");
    },

    onError: (error: unknown) => {
      const apiError = error as {
        response?: { data?: { message?: string } };
      };
      toast.error(
        apiError?.response?.data?.message ||
          "Erro ao criar comentário. Tente novamente."
      );
    },
  });
}
```

**Estrutura de Mutation Hook:**

1. `"use client"` no topo
2. Importar `useMutation`, `useQueryClient`, `toast`
3. Definir tipos de parâmetros
4. Implementar `mutationFn` com chamada API
5. `onSuccess`: Invalidar queries e mostrar toast
6. `onError`: Mostrar toast de erro

### Invalidação de Queries

```typescript
// Invalidar todas as queries de comentários
queryClient.invalidateQueries({
  queryKey: ["comments"],
});

// Invalidar queries específicas
queryClient.invalidateQueries({
  queryKey: ["comments", organizationId, documentId],
});

// Invalidar queries de replies
queryClient.invalidateQueries({
  queryKey: ["comment-replies", parentCommentId],
});
```

### Usando Hooks nos Componentes

```typescript
"use client";

import { useListCommentsQuery } from "@/hooks/api/documents/comments";
import { useCreateCommentMutation } from "@/hooks/api/documents/comments";

export function CommentsList({ documentId, organizationId }: Props) {
  // Query
  const { data, isLoading, error } = useListCommentsQuery({
    organizationId,
    documentId,
    page: 1,
    limit: 20,
  });

  // Mutation
  const createComment = useCreateCommentMutation();

  const handleCreate = async (content: string) => {
    await createComment.mutateAsync({
      organizationId,
      documentId,
      content,
    });
  };

  if (isLoading) return <div>Carregando...</div>;
  if (error) return <div>Erro ao carregar comentários</div>;

  return (
    <div>
      {data?.comments.map((comment) => (
        <div key={comment.id}>{comment.content}</div>
      ))}
      <button onClick={() => handleCreate("Novo comentário")}>
        Adicionar
      </button>
    </div>
  );
}
```

---

## Componentes

### Estrutura de um Componente

```typescript
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// 1. Definir Props (interface ou type)
interface CommentItemProps {
  comment: DocumentComment;
  currentUserId: string;
  onEdit?: (id: string, content: string) => void;
  onDelete?: (id: string) => void;
}

// 2. Componente
export function CommentItem({
  comment,
  currentUserId,
  onEdit,
  onDelete,
}: CommentItemProps) {
  // 3. State
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(comment.content);

  // 4. Handlers
  const handleSave = () => {
    onEdit?.(comment.id, content);
    setIsEditing(false);
    toast.success("Comentário atualizado!");
  };

  const handleDelete = () => {
    if (confirm("Deseja excluir este comentário?")) {
      onDelete?.(comment.id);
    }
  };

  // 5. Computed values
  const isAuthor = comment.author.userId === currentUserId;
  const formattedDate = new Date(comment.createdAt).toLocaleDateString();

  // 6. Render
  return (
    <div className="border rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-semibold">{comment.author.name}</span>
        <span className="text-sm text-muted-foreground">{formattedDate}</span>
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full border rounded p-2"
          />
          <div className="flex gap-2">
            <Button onClick={handleSave}>Salvar</Button>
            <Button variant="outline" onClick={() => setIsEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <p>{comment.content}</p>
          {isAuthor && (
            <div className="flex gap-2 mt-2">
              <Button size="sm" onClick={() => setIsEditing(true)}>
                Editar
              </Button>
              <Button size="sm" variant="destructive" onClick={handleDelete}>
                Excluir
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

### Padrões de Componentes

#### 1. Props Typing

```typescript
// ✅ CORRETO: Interface para props
interface ComponentProps {
  title: string;
  count: number;
  onAction?: () => void; // Optional callback
  children?: React.ReactNode; // Para componentes com children
}

// ✅ CORRETO: Type para props simples
type ButtonVariant = "default" | "outline" | "destructive";
```

#### 2. Conditional Rendering

```typescript
// ✅ CORRETO: Early return para loading/error
if (isLoading) return <Skeleton />;
if (error) return <ErrorMessage error={error} />;

// ✅ CORRETO: Ternário simples
{
  isEditing ? <EditForm /> : <DisplayView />;
}

// ✅ CORRETO: && para conditional render
{
  hasPermission && <DeleteButton />;
}
```

#### 3. Event Handlers

```typescript
// ✅ CORRETO: Handler no corpo do componente
const handleClick = () => {
  doSomething();
};

// ✅ CORRETO: Handler inline para callbacks simples
<Button onClick={() => setOpen(true)}>Open</Button>;

// ❌ ERRADO: Handler com lógica inline complexa
<Button
  onClick={() => {
    /* muita lógica aqui */
  }}
>
  Click
</Button>;
```

#### 4. Composition

```typescript
// ✅ CORRETO: Composição de componentes
export function CommentsList({ comments }: Props) {
  return (
    <div className="space-y-4">
      {comments.map((comment) => (
        <CommentItem key={comment.id} comment={comment} />
      ))}
    </div>
  );
}
```

---

## Shadcn UI

### Instalando Componentes

```bash
# Adicionar um componente
npx shadcn@latest add button

# Adicionar múltiplos componentes
npx shadcn@latest add button dialog input
```

### Componentes Disponíveis

Os componentes ficam em `src/components/ui/` e podem ser importados:

```typescript
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
// ... etc
```

### Exemplos de Uso

#### Button

```typescript
import { Button } from "@/components/ui/button";

<Button>Default</Button>
<Button variant="outline">Outline</Button>
<Button variant="destructive">Delete</Button>
<Button size="sm">Small</Button>
<Button size="lg">Large</Button>
<Button disabled>Disabled</Button>
```

#### Dialog

```typescript
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function CreateDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Criar Novo Item</DialogTitle>
          <DialogDescription>
            Preencha os campos abaixo para criar um novo item.
          </DialogDescription>
        </DialogHeader>

        {/* Conteúdo do dialog */}
        <div className="space-y-4">
          <Input placeholder="Nome" />
          <Input placeholder="Descrição" />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleCreate}>Criar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

#### Form com React Hook Form

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const formSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  email: z.string().email("Email inválido"),
});

type FormValues = z.infer<typeof formSchema>;

export function UserForm({ onSubmit }: Props) {
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nome</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Seu nome" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input {...field} type="email" placeholder="seu@email.com" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit">Salvar</Button>
      </form>
    </Form>
  );
}
```

### Customizando Componentes Shadcn

Os componentes Shadcn são seus - você pode editá-los:

```typescript
// src/components/ui/button.tsx
import { cn } from "@/lib/utils";

// Adicionar nova variant
const buttonVariants = cva("base-styles", {
  variants: {
    variant: {
      default: "...",
      outline: "...",
      // ✅ Adicione sua variant customizada
      brand: "bg-brand text-white hover:bg-brand/90",
    },
  },
});
```

---

## Contextos

### OrganizationContext

Gerencia o estado global da organização atual e permissões:

```typescript
// contexts/OrganizationContext.tsx
"use client";

import { createContext, useContext, useState, useEffect } from "react";

type Organization = {
  id: string;
  name: string;
  permissionSets: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
};

type OrganizationContextType = {
  currentOrganization: Organization | null;
  currentPermissions: string[];
  hasPermission: (permission: string) => boolean;
  setCurrentOrganization: (org: Organization | null) => void;
};

const OrganizationContext = createContext<OrganizationContextType | undefined>(
  undefined
);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [currentOrganization, setCurrentOrganization] =
    useState<Organization | null>(null);
  const [currentPermissions, setCurrentPermissions] = useState<string[]>([]);

  // Carregar de localStorage
  useEffect(() => {
    const saved = localStorage.getItem("currentOrganization");
    if (saved) {
      setCurrentOrganization(JSON.parse(saved));
    }
  }, []);

  // Atualizar permissões quando org mudar
  useEffect(() => {
    if (currentOrganization) {
      const permissions = currentOrganization.permissionSets.flatMap(
        (set) => set.permissions
      );
      setCurrentPermissions(Array.from(new Set(permissions)));
    }
  }, [currentOrganization]);

  const hasPermission = (permission: string) => {
    return currentPermissions.includes(permission);
  };

  return (
    <OrganizationContext.Provider
      value={{
        currentOrganization,
        currentPermissions,
        hasPermission,
        setCurrentOrganization,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

// Hook customizado
export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error("useOrganization must be used within OrganizationProvider");
  }
  return context;
}
```

### Usando o Context

```typescript
"use client";

import { useOrganization } from "@/contexts/OrganizationContext";

export function DashboardHeader() {
  const { currentOrganization, hasPermission } = useOrganization();

  return (
    <header>
      <h1>{currentOrganization?.name}</h1>
      {hasPermission("documents.create") && <CreateDocumentButton />}
    </header>
  );
}
```

---

## Guards de Permissão

### OrganizationPermissionGuard

Componente para conditional rendering baseado em permissões:

```typescript
// components/guards/OrganizationPermissionGuard.tsx
"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { ReactNode } from "react";

type Props = {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
};

export function OrganizationPermissionGuard({
  permission,
  children,
  fallback = null,
}: Props) {
  const { hasPermission } = useOrganization();

  if (!hasPermission(permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
```

### Usando o Guard

```typescript
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

export function DocumentsList() {
  return (
    <div>
      <h1>Documentos</h1>

      {/* Só mostra se tiver permissão */}
      <OrganizationPermissionGuard permission="documents.create">
        <Button>Criar Documento</Button>
      </OrganizationPermissionGuard>

      {/* Com fallback */}
      <OrganizationPermissionGuard
        permission="documents.delete"
        fallback={<p>Você não tem permissão para excluir documentos</p>}
      >
        <DeleteButton />
      </OrganizationPermissionGuard>
    </div>
  );
}
```

---

## Tipos TypeScript

### Estrutura de Tipos

Tipos ficam em `src/types/` organizados por domínio:

```typescript
// types/comment.ts
export interface DocumentComment {
  id: string;
  documentId: string;
  documentVersionId: string | null;
  parentCommentId: string | null;
  content: string;
  isResolved: boolean;
  mentions: string[];
  author: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CommentsListResponse {
  comments: DocumentComment[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
```

### Padrões de Tipos

```typescript
// ✅ Interface para objetos
export interface User {
  id: string;
  name: string;
  email: string;
}

// ✅ Type para unions e composições
export type Status = "pending" | "approved" | "rejected";
export type UserWithRole = User & { role: string };

// ✅ Type para respostas de API
export interface ApiResponse<T> {
  data: T;
  message?: string;
}

// ✅ Type para props de componentes
export interface ButtonProps {
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  onClick?: () => void;
}
```

---

## Padrões de Código

### 1. Naming Conventions

```typescript
// ✅ Componentes: PascalCase
export function CommentsList() {}

// ✅ Hooks: camelCase com "use" prefix
export function useListComments() {}

// ✅ Constantes: UPPER_SNAKE_CASE
const MAX_COMMENTS_PER_PAGE = 20;

// ✅ Variáveis e funções: camelCase
const commentCount = 10;
function handleSubmit() {}
```

### 2. Imports Order

```typescript
// 1. React/Next.js
import { useState } from "react";
import { useParams } from "next/navigation";

// 2. Third-party libraries
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

// 3. Components (UI first, then custom)
import { Button } from "@/components/ui/button";
import { CommentItem } from "@/components/documents/comments/CommentItem";

// 4. Hooks
import { useListCommentsQuery } from "@/hooks/api/documents/comments";

// 5. Types
import type { DocumentComment } from "@/types/comment";

// 6. Utils
import { cn } from "@/lib/utils";
```

### 3. Tailwind CSS Classes

```typescript
// ✅ CORRETO: Use cn() para conditional classes
import { cn } from "@/lib/utils";

<div
  className={cn(
    "base-class p-4 rounded",
    isActive && "bg-primary text-white",
    isDisabled && "opacity-50 cursor-not-allowed"
  )}
/>;

// ✅ CORRETO: Organize classes por categoria
<div className="flex items-center justify-between gap-4 p-4 border rounded-lg bg-white hover:bg-gray-50" />

// ❌ ERRADO: Classes inline sem organização
<div className="p-4 bg-white flex border items-center rounded-lg hover:bg-gray-50 gap-4 justify-between" />
```

### 4. Error Handling

```typescript
// ✅ CORRETO: Try-catch em mutations
const handleSubmit = async () => {
  try {
    await createMutation.mutateAsync(data);
    toast.success("Criado com sucesso!");
    onClose();
  } catch (error) {
    // Erro já tratado no hook
    console.error("Failed to create:", error);
  }
};

// ✅ CORRETO: Error state em queries
const { data, isLoading, error } = useQuery({...});

if (error) {
  return <ErrorMessage message="Falha ao carregar dados" />;
}
```

### 5. Loading States

```typescript
// ✅ CORRETO: Skeleton para loading
if (isLoading) {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

// ✅ CORRETO: Disabled state em buttons
<Button disabled={mutation.isPending}>
  {mutation.isPending ? "Salvando..." : "Salvar"}
</Button>;
```

### 6. Accessibility

```typescript
// ✅ CORRETO: Labels para inputs
<label htmlFor="email">Email</label>
<Input id="email" type="email" />

// ✅ CORRETO: aria-labels para ícones
<Button aria-label="Fechar">
  <X className="h-4 w-4" />
</Button>

// ✅ CORRETO: Role e aria-* quando necessário
<div role="alert" aria-live="polite">
  {errorMessage}
</div>
```

---

## Textos e i18n

Todo texto visível vem dos catálogos de `@doc-era/i18n` via `useTranslations()`,
sempre com a chave completa (`t("settings.profile.language")`), nunca em texto
fixo, e datas via `useDateFnsLocale()`. Em diretórios já migrados
(`MIGRATED_I18N_DIRS` em `eslint.config.mjs`) o lint barra texto literal.
Detalhes e checklist em `documentation/i18n.md`.

## Checklist

### Ao Criar um Novo Componente

- [ ] `"use client"` se usar state/effects/hooks
- [ ] Interface/Type para props definida
- [ ] Props desestruturadas no parâmetro
- [ ] Imports organizados (React → libs → components → hooks → types → utils)
- [ ] Classes Tailwind organizadas e usando `cn()` para conditional
- [ ] Shadcn UI components quando aplicável
- [ ] Loading e error states tratados
- [ ] Acessibilidade (labels, aria-\*)
- [ ] Componente exportado de `index.ts` (se em pasta)

### Ao Criar um Hook de API

- [ ] `"use client"` no topo
- [ ] Query: `useQuery` com `queryKey` e `queryFn`
- [ ] Mutation: `useMutation` com `mutationFn`, `onSuccess`, `onError`
- [ ] Invalidação de queries relacionadas em `onSuccess`
- [ ] Toast de sucesso/erro
- [ ] Tipos de parâmetros e resposta definidos
- [ ] `enabled` para conditional fetching (queries)
- [ ] Exportado de `index.ts`

### Ao Criar uma Nova Página

- [ ] Server Component por padrão (sem `"use client"`)
- [ ] Layout apropriado (`layout.tsx`)
- [ ] Metadata definido (title, description)
- [ ] Nunca use `useParams()` use `const {orgId} = use(params)`
- [ ] Loading state (`loading.tsx`) ou Suspense
- [ ] Error boundary (`error.tsx`)

---

## Recursos

### Documentação Oficial

- [Next.js App Router](https://nextjs.org/docs/app)
- [React Query](https://tanstack.com/query/latest)
- [Shadcn UI](https://ui.shadcn.com/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Lucide Icons](https://lucide.dev/icons/)

### Arquivos de Referência

- Exemplos de componentes: `apps/web/src/components/documents/comments/`
- Exemplos de hooks: `apps/web/src/hooks/api/documents/comments/`
- Configuração Shadcn: `apps/web/components.json`

---

**Desenvolvido como guia de referência para desenvolvimento frontend consistente e de alta qualidade.**
