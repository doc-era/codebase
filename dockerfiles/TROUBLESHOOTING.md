# Troubleshooting do Dockerfile de Produção

## Problemas Comuns e Soluções

### Erro: "Cannot find module 'X'" no runtime

**Sintoma:**

```
Error: Cannot find module 'multer'
Error: Cannot find module '@nestjs/...'
```

**Causa:**
Esse erro ocorre quando dependências transitivas não são corretamente instaladas. Com pnpm workspaces, reinstalar dependências pode não funcionar como esperado.

**Solução:**
O Dockerfile foi otimizado para copiar os `node_modules` já instalados usando `pnpm prune --prod`, em vez de reinstalar. Isso garante que todas as dependências transitivas (como `multer` que vem com `@nestjs/platform-express`) sejam mantidas.

---

### Build falha no stage api-base

**Sintoma:**

```
ERROR: unable to select packages:
  tesseract-ocr-data-por (no such package)
```

**Solução:**
Alguns pacotes podem ter nomes diferentes em versões do Alpine. Alternativas:

```dockerfile
# Trocar
tesseract-ocr-data-por
# Por
tesseract-ocr-por
```

---

### Sharp não funciona em produção

**Sintoma:**

```
Error: Something went wrong installing the "sharp" module
```

**Causa:**
Sharp precisa ser compilado nativamente para Alpine Linux.

**Solução:**
O Dockerfile já inclui `vips-dev` e ferramentas de build. Se o problema persistir:

```dockerfile
# No stage api-base, adicione:
RUN apk add --no-cache pkgconfig pixman-dev cairo-dev pango-dev
```

---

### Migrations não executam corretamente

**Sintoma:**

```
ERROR: Unable to connect to database
```

**Solução:**

1. Verifique se o `DATABASE_URL` está correto
2. Certifique-se de que o banco de dados está acessível
3. Use o stage migrations separadamente:

```bash
docker run --rm \
  -e DATABASE_URL="postgresql://..." \
  shopee-api-migrations:latest
```

---

### Arquivos temporários não podem ser criados

**Sintoma:**

```
EACCES: permission denied, open '/tmp/ocr-xxx.pdf'
```

**Solução:**
O Dockerfile já configura `/tmp` com permissões corretas (`chmod 1777`). Se o problema persistir:

- Verifique se está rodando como usuário `node` (não root)
- Verifique se volumes externos não estão sobrescrevendo `/tmp`

---

### Imagem muito grande

**Problema:**
A imagem final está ocupando muito espaço (>1GB).

**Soluções:**

1. **Remova cache de build:**

   ```dockerfile
   RUN apk add --no-cache --virtual .build-deps ... \
       && apk del .build-deps
   ```

2. **Use .dockerignore:**
   Certifique-se de que `.dockerignore` está excluindo:
   - `node_modules/`
   - `**/dist/`
   - `**/logs/`
   - `data/`

3. **Analise camadas:**
   ```bash
   docker history shopee-api:latest
   ```

---

### Build muito lento

**Problema:**
O build demora muito tempo.

**Soluções:**

1. **Use cache do Docker:**

   ```bash
   docker build --cache-from shopee-api:latest ...
   ```

2. **BuildKit:**

   ```bash
   DOCKER_BUILDKIT=1 docker build ...
   ```

3. **Otimize ordem dos layers:**
   - Copie `package.json` antes do código fonte
   - Use `.dockerignore` apropriadamente

---

### Pnpm workspace não resolve dependências

**Sintoma:**

```
ERR_PNPM_NO_MATCHING_VERSION
```

**Solução:**
Use `--frozen-lockfile` consistentemente:

```dockerfile
RUN pnpm install --frozen-lockfile
```

Nunca misture instalações com e sem `--frozen-lockfile`.

---

## Debug Avançado

### Inspecionar stage específico

```bash
# Build até um stage específico e acesse
docker build -f dockerfiles/production.Dockerfile --target deps -t debug .
docker run -it --rm debug sh
```

### Verificar dependências instaladas

```bash
# Dentro do container
cd /app/apps/api
pnpm list --depth=0
pnpm list multer  # verificar dependência específica
```

### Verificar estrutura de arquivos

```bash
docker run -it --rm shopee-api:latest sh -c "ls -la /app/apps/api/"
```

### Logs detalhados do build

```bash
docker build --progress=plain -f dockerfiles/production.Dockerfile .
```

---

## Recursos Adicionais

- [pnpm Workspaces](https://pnpm.io/workspaces)
- [Docker Multi-stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [Alpine Linux Packages](https://pkgs.alpinelinux.org/)
- [NestJS Production Best Practices](https://docs.nestjs.com/techniques/performance)
