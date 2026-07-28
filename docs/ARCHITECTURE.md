# PetRelay — Arquitetura (Etapa 2)

## Visão geral

Monorepo com dois pacotes independentes que conversam por HTTP/WebSocket:

```
petrelay-app/
  packages/api/   -> NestJS (backend)
  packages/web/   -> Next.js (frontend)
  docker-compose.yml -> Postgres + Redis + api + web
```

## Decisões e justificativas

| Decisão | Alternativas consideradas | Por que essa |
|---|---|---|
| **NestJS** para a API | Express puro, Fastify puro, Django | NestJS já organiza o código em módulos/controllers/services com injeção de dependência nativa — mapeia direto para Clean Architecture e SOLID sem esforço extra. Suporte de primeira classe a WebSockets (chat) e Guards/Pipes (auth e validação). |
| **PostgreSQL + Prisma** | MongoDB, MySQL | O domínio é fortemente relacional (loja → produtos → negociações → mensagens → avaliações), com integridade referencial importante (não pode existir negociação sem produto e loja válidos). Prisma dá migrations versionadas e tipagem gerada automaticamente a partir do schema. |
| **JWT (access curto) + refresh token** | Sessão em cookie simples, só access token longo | Access token de 15 min limita o estrago se vazar; refresh token de 7 dias (rotacionado) mantém o lojista logado sem precisar reautenticar toda hora. OAuth e MFA ficam de fora do MVP (o projeto já marca isso como opcional) e entram na Etapa 7.2. |
| **Redis** | Sem cache/queue por enquanto | Usado agora para invalidar refresh tokens (logout) e preparar o terreno para filas (BullMQ) de notificações por e-mail/push na Fase 2. |
| **WebSocket (Socket.IO via @nestjs/websockets)** | Polling HTTP | Chat entre lojistas precisa ser instantâneo; WebSocket evita ficar reconsultando a API a cada poucos segundos. |
| **Next.js (App Router) + Tailwind** | CRA/Vite SPA puro | Já é a stack pedida no projeto. App Router facilita separar rotas autenticadas de públicas e, mais pra frente, permite SSR nas páginas de anúncio (bom para SEO quando abrirmos busca pública). |
| **Storage de fotos** | Salvar em base64 no banco | Por enquanto os uploads ficam em disco local via um adaptador (`StorageService`) com interface pronta para trocar para S3 (ou R2/Backblaze) só mudando variável de ambiente — sem alterar código de negócio. |
| **Sem cobrança por transação** | Comissão por negociação | Reforça a decisão de produto: o modelo de receita é assinatura mensal. A API não tem nenhum conceito de "taxa da plataforma" em nenhuma negociação. |

## Escopo do MVP (o que entra agora)

- Cadastro/login de loja (com verificação de CNPJ como campo, sem integração real com Receita/Jucesp ainda — isso é Fase 2, precisa de contrato com provedor de dados).
- CRUD de produtos/anúncios (venda, troca, empréstimo).
- Busca e filtros básicos.
- Negociações (`Order`): solicitar empréstimo, propor troca, comprar — com máquina de estados simples.
- Chat 1:1 por negociação/produto, com WebSocket.
- Notificações internas (lista + marcar como lida).

## Fora do MVP (Fase 2, conforme conversamos)

Mapa interativo, geolocalização real, pedido "Preciso urgente", programa de pontos, planos/assinatura e IA para o lojista — todos já estão desenhados no protótipo (`petrelay-prototype.html`) e ficam documentados em `docs/ROADMAP.md` para entrar depois que o core estiver validado.
