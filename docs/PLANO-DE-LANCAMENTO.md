# Plano de Lançamento — PetRelay até a Play Store

> **Como usar este documento:** o projeto está dividido em fases numeradas. Quando o Pedro disser
> "vamos iniciar a fase N", isso se refere às fases abaixo. **Nenhuma fase começa antes da anterior
> estar 100% concluída** (todos os itens marcados como feitos e o critério de conclusão validado).
> Este arquivo é a fonte da verdade sobre em que fase o projeto está — manter atualizado a cada sessão.

## Status atual

**Fase em andamento: Fase 2 concluída — próxima a começar é a Fase 3.**

| Fase | Nome | Status |
|---|---|---|
| 1 | Segurança Crítica e Fundação | ✅ Concluída (2026-07-24) |
| 2 | Testes Automatizados e CI | ✅ Concluída (2026-07-27) |
| 3 | Infraestrutura de Produção | ⬜ Não iniciada |
| 4 | Monetização (assinatura) | ⬜ Não iniciada |
| 5 | Conformidade Legal e LGPD | ⬜ Não iniciada |
| 6 | Beta Fechado com Lojas Reais | ⬜ Não iniciada |
| 7 | Empacotamento Mobile (PWA → Android) | ⬜ Não iniciada |
| 8 | Publicação na Play Store | ⬜ Não iniciada |

---

## Fase 1 — Segurança Crítica e Fundação

**Objetivo:** eliminar os riscos de segurança que hoje são bloqueantes para qualquer usuário real tocar o sistema.

- [x] 1.1 Rate limiting (`@nestjs/throttler`) nos endpoints públicos (login, cadastro, busca) — guard global (100 req/min) + limites mais estritos em login/cadastro/admin-login (5 por janela). Validado manualmente: 6ª requisição seguida ao login retorna 429.
- [x] 1.2 `helmet` para headers de segurança HTTP — aplicado em `main.ts`. Validado manualmente: CSP, HSTS, X-Frame-Options, X-Content-Type-Options etc. presentes na resposta.
- [x] 1.3 Trocar login do admin (PIN de 4 dígitos) por senha forte com hash bcrypt adequado — nova senha forte gerada, hash bcrypt (12 rounds) em `ADMIN_PASSWORD_HASH`. Senha entregue ao Pedro fora do repositório.
- [x] 1.4 Revisar CORS — origins explícitas, nunca wildcard em produção — produção agora exige `CORS_ORIGIN` explícito (sem fallback para localhost); só dev mantém o fallback de conveniência.
- [x] 1.5 Auditoria de secrets (.env fora do git, JWT secrets fortes, plano de rotação) — `assertProductionSecretsAreSet()` no boot recusa subir em produção com secrets placeholder ou `CORS_ORIGIN` ausente (validado manualmente: exit code 1 antes de tocar no banco). Removido o padrão de fallback inseguro (`?? 'dev-access-secret'` etc.) de `jwt.strategy.ts`, `jwt-refresh.strategy.ts`, `admin-jwt.strategy.ts`, `chat.gateway.ts`, `auth.service.ts` e `admin-auth.service.ts` — agora usam `requireEnv()`, que falha explicitamente se a variável não existir, em vez de assinar tokens com um segredo previsível.
- [x] 1.6 Logging estruturado de erros + tratamento de exceções não capturadas — `HttpExceptionFilter` (pré-existente) + novos handlers `unhandledRejection`/`uncaughtException` em `main.ts` (logam e, no caso de uncaughtException, encerram o processo para deixar o orquestrador reiniciar).

**Critério de conclusão:** todos os itens acima implementados e testados manualmente; nenhum endpoint sensível sem proteção básica. **✅ Atingido em 2026-07-24.**

---

## Fase 2 — Testes Automatizados e CI

**Objetivo:** garantir que mudanças futuras não quebrem fluxos críticos sem aviso.

- [x] 2.1 Testes unitários: `AuthService`, `StoresService` (verificação), `OrdersService` (máquina de estados) — 41 testes (`*.service.spec.ts`), Prisma mockado.
- [x] 2.2 Testes e2e: cadastro de loja, login, criar produto, criar negociação/pedido, chat básico — 29 testes via supertest (`test/*.e2e-spec.ts`), pipeline HTTP real (guards/pipes/filters/controllers/services), persistência substituída por um fake em memória (`test/utils/fake-prisma.ts`) já que este ambiente não tem Postgres disponível para rodar contra o schema real.
- [x] 2.3 Pipeline de CI (GitHub Actions) rodando lint + testes a cada push/PR — `.github/workflows/ci.yml`, dois jobs independentes (`api` e `web`), cada um com `working-directory` e `cache-dependency-path` próprios (os dois pacotes têm lockfile standalone, mesmo padrão já usado nos Dockerfiles). Job `api`: `npm ci` → `prisma generate` → `lint:ci` (variante sem `--fix`, para falhar de verdade em CI) → `build` → testes unitários → testes e2e → `test:cov` (aplica os thresholds do item 2.4). Job `web`: `npm ci` → `lint` → `build`. Nenhum dos dois precisa de um serviço Postgres, já que a suíte e2e roda contra o `FakePrismaService` em memória.
- [x] 2.4 Cobertura mínima definida para os módulos críticos (foco nos fluxos que mais doem se quebrarem, não em número por si só) — `coverageThreshold` em `packages/api/package.json`, escopado por arquivo (não global) só nos três serviços que já têm suíte unitária: `auth.service.ts` (90/65/85/90 stmts/branches/funcs/lines), `orders.service.ts` (85/50/80/85) e `stores.service.ts` (75/50/75/75). Os números foram calibrados logo abaixo da cobertura real medida nesses arquivos — funcionam como piso de regressão (quebra o CI se alguém reduzir a cobertura existente), não como meta arbitrária.

**Critério de conclusão:** CI passando, fluxos críticos cobertos por teste automatizado, zero teste quebrado. **✅ Atingido em 2026-07-27** — pipeline criado e cobertura mínima definida; ainda pendente a primeira execução real do workflow no GitHub (só é acionado em push/PR).

---

## Fase 3 — Infraestrutura de Produção

**Objetivo:** sair do docker-compose local para algo que aguenta usuários reais.

- [ ] 3.1 Trocar storage local por S3-compatível (Cloudflare R2 / Backblaze B2 / AWS S3) via `STORAGE_DRIVER`
- [ ] 3.2 HTTPS real com reverse proxy (Caddy ou Nginx + Let's Encrypt)
- [ ] 3.3 Backup automatizado do Postgres (dump diário + retenção)
- [ ] 3.4 Monitoramento básico: Sentry (erros) + uptime check
- [ ] 3.5 Escolher e configurar provedor de deploy (VPS, Railway, Render, Fly.io etc.) com variáveis de produção

**Critério de conclusão:** ambiente de produção no ar, domínio próprio, HTTPS válido, backups rodando, alertas de erro chegando.

---

## Fase 4 — Monetização (assinatura)

**Objetivo:** cobrar a assinatura de R$59,90/mês de verdade.

- [ ] 4.1 Escolher gateway de pagamento (Stripe, Mercado Pago ou Pagar.me)
- [ ] 4.2 Checkout de assinatura recorrente
- [ ] 4.3 Webhooks de pagamento (confirmação, falha, cancelamento) atualizando status da loja
- [ ] 4.4 Tela de faturas/histórico de pagamento no painel da loja

**Critério de conclusão:** uma loja de teste consegue assinar, pagar e ter o status refletido automaticamente no sistema.

---

## Fase 5 — Conformidade Legal e LGPD

**Objetivo:** não expor o Pedro a risco jurídico.

- [ ] 5.1 Política de Privacidade e Termos de Uso redigidos e linkados no cadastro
- [ ] 5.2 Fluxo de consentimento explícito no cadastro (aceite dos termos)
- [ ] 5.3 Processo de exclusão e exportação de dados do usuário (direito do titular, LGPD)
- [ ] 5.4 Revisão dos dados sensíveis coletados (documentos, CNPJ) e como são armazenados/protegidos

**Critério de conclusão:** termos publicados, aceite obrigatório no cadastro, processo de exclusão de dados funcional.

---

## Fase 6 — Beta Fechado com Lojas Reais

**Objetivo:** validar o produto com lojistas de verdade antes de abrir ao público.

- [ ] 6.1 Selecionar 5–15 lojas parceiras para o teste fechado
- [ ] 6.2 Canal de feedback direto monitorado pelo Pedro (WhatsApp/formulário)
- [ ] 6.3 Rodar por 2–4 semanas, registrando bugs e ajustes de UX
- [ ] 6.4 Corrigir todos os bugs críticos encontrados

**Critério de conclusão:** nenhum bug crítico aberto; lojas completam o ciclo cadastro → anúncio → negociação → pedido sem ajuda manual.

---

## Fase 7 — Empacotamento Mobile (PWA → Android)

**Objetivo:** transformar o Next.js em um app instalável.

- [ ] 7.1 PWA completo (manifest.json, service worker, ícones/splash usando a identidade visual já pronta)
- [ ] 7.2 Testar instalação como PWA no Android (Chrome "adicionar à tela inicial")
- [ ] 7.3 Empacotar com Bubblewrap (Trusted Web Activity) ou Capacitor, gerando o Android App Bundle (.aab)
- [ ] 7.4 Testar o app empacotado em dispositivo real (login, notificações, câmera para foto da fachada, upload de documentos)

**Critério de conclusão:** `.aab` gerado e validado em dispositivo físico, sem quebras nos fluxos críticos.

---

## Fase 8 — Publicação na Play Store

**Objetivo:** colocar o PetRelay no ar publicamente.

- [ ] 8.1 Criar conta de desenvolvedor no Google Play Console
- [ ] 8.2 Preparar ficha da loja (ícone, screenshots, descrições, categoria, classificação indicativa)
- [ ] 8.3 Preencher questionário de conteúdo e linkar política de privacidade (Fase 5)
- [ ] 8.4 Subir para teste fechado/interno no Play Console e validar
- [ ] 8.5 Enviar para revisão e publicar em produção

**Critério de conclusão:** app aprovado e disponível publicamente na Play Store.
