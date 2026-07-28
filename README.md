# PetRelay

Marketplace B2B entre lojistas do setor pet — empréstimo, troca, compra e venda de produtos entre petshops, clínicas e agropets verificados.

Este é o app real (não mais o protótipo estático): backend NestJS + PostgreSQL, frontend Next.js, chat em tempo real via WebSocket. Cobre o MVP "core do marketplace": cadastro/verificação de loja, login, anúncios, busca, negociações (venda/troca/empréstimo), chat, pedidos e notificações.

As decisões de arquitetura e o que ficou fora do MVP (mapa, geolocalização, "Preciso urgente", pontos, planos, IA) estão documentados em [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | NestJS + TypeScript |
| Banco | PostgreSQL + Prisma |
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS |
| Tempo real | Socket.IO (chat) |
| Cache/sessão | Redis |
| Storage | Disco local (adapter trocável por S3 depois) |

## Estrutura

```
petrelay-app/
  packages/api/     -> backend NestJS (porta 3001)
  packages/web/     -> frontend Next.js (porta 3000)
  docker-compose.yml -> Postgres + Redis + api + web
  docs/ARCHITECTURE.md
```

## Rodando com Docker (recomendado)

Pré-requisito: Docker e Docker Compose instalados.

```bash
cp .env.example .env
# ajuste os valores de .env se quiser (segredos JWT, portas, etc.)

docker compose up --build
```

Isso sobe Postgres, Redis, a API (`http://localhost:3001/api/v1`) e o site (`http://localhost:3000`). A API aplica as migrations do Prisma automaticamente ao subir.

Na primeira vez, popule as categorias padrão (Ração, Medicamentos, Higiene e Banho, Acessórios, etc.):

```bash
docker compose exec api npm run prisma:seed
```

Para derrubar tudo (mantendo os dados): `docker compose down`. Para apagar também os volumes (banco/uploads): `docker compose down -v`.

## Rodando localmente sem Docker

Pré-requisitos: Node.js 20+, um PostgreSQL rodando (local ou remoto) e, opcionalmente, Redis.

```bash
npm install   # instala as duas workspaces (api e web)

cp packages/api/.env.example packages/api/.env
# edite packages/api/.env com a DATABASE_URL do seu Postgres

cp packages/web/.env.example packages/web/.env

npm run prisma:migrate   # cria as tabelas
npm run prisma:seed      # popula categorias

npm run dev:api   # terminal 1 — http://localhost:3001/api/v1
npm run dev:web   # terminal 2 — http://localhost:3000
```

## Scripts úteis (raiz)

| Script | O que faz |
|---|---|
| `npm run dev:api` / `npm run dev:web` | Sobe cada app em modo desenvolvimento (hot reload) |
| `npm run build:api` / `npm run build:web` | Build de produção de cada app |
| `npm run prisma:migrate` | Cria/aplica migrations em desenvolvimento |
| `npm run prisma:seed` | Popula as categorias padrão |
| `npm run prisma:studio` | Abre o Prisma Studio (explorar o banco visualmente) |

## Primeiro uso

1. Acesse `http://localhost:3000` — você será redirecionado para o login.
2. Clique em "Cadastre sua loja" e preencha CNPJ, dados da loja, a **foto da fachada do estabelecimento** (obrigatória) e os documentos (RG/CNH do responsável, contrato social e, se a loja não tiver veterinário responsável, a autorização para produtos controlados).
3. O cadastro fica com status **Pendente** até uma verificação manual (não há aprovação automática no MVP — é uma decisão de segurança: só lojas de fato verificadas negociam entre si).
4. Aprove ou rejeite o cadastro pelo [painel administrativo](#painel-administrativo) — não precisa mais mexer direto no banco.

## Painel Administrativo

Painel interno (`/admin`) para o Pedro acompanhar e aprovar manualmente os cadastros de lojas — separado do app das lojas, com login e sessão próprios.

- **Acesso**: `http://localhost:3000/admin` → redireciona para `/admin/login`.
- **Login**: `PedroADM` (chave `ADMIN_LOGIN`) · **Senha**: forte, gerada aleatoriamente (Fase 1.3 do [plano de lançamento](./docs/PLANO-DE-LANCAMENTO.md) — o PIN numérico antigo foi aposentado). A senha em texto puro nunca fica em nenhum arquivo do repositório, só o hash bcrypt (`ADMIN_PASSWORD_HASH`, em `packages/api/.env.example`/`.env`). Para trocar a senha, gere um novo hash bcrypt (12 rounds) e substitua `ADMIN_PASSWORD_HASH` — nunca guarde a senha em texto puro.
- **O que dá pra fazer**:
  - `/admin/dashboard` — visão geral: total de lojas, lojas verificadas, negociações e produtos, o valor da assinatura, e a fila de cadastros pendentes.
  - `/admin/stores` — lista de todas as lojas, com busca (nome/CNPJ), filtro por status e ordenação por mais recentes ou por **score de reputação** (negociações concluídas + avaliações — é isso que dá prioridade de destaque, não o quanto a loja paga).
  - `/admin/stores/[id]` — dados completos do cadastro, documentos enviados (com link pra abrir cada um), equipe da loja, métricas de uso, e os botões de **aprovar**/**rejeitar** com campo de nota.
  - Botão **"Analisar cadastro"** na tela da loja — dispara uma análise por IA (Groq, modelo `qwen/qwen3.6-27b`) que lê os dados, a **foto da fachada** e os documentos enviados (imagens; PDFs entram só como texto, já que o modelo de visão da Groq não lê PDF nativamente), e devolve: nível de risco, um **score de confiança (0-100)** sobre a veracidade/segurança do cliente, campos faltando, inconsistências, problemas nos arquivos e uma avaliação específica de se a foto da fachada parece um estabelecimento pet real e condizente com o nome/endereço informado. É só consultiva: nunca aprova ou rejeita sozinha, quem decide é você.
- **Foto da fachada da loja**: obrigatória no cadastro (`facadePhotoUrl` em `Store`). Serve a dois propósitos — alimenta a análise de veracidade por IA acima, e fica visível publicamente no perfil da loja e no pedido de empréstimo (pra quem for retirar mercadoria reconhecer o local).
- **Assinatura**: plano único de R$ 59,90/mês pra toda loja verificada, sem tiers — decisão explícita pra ser mais simples e mais justo com todo mundo. Sem cobrança automatizada no MVP.
- **Análise por IA é opcional**: exige `GROQ_API_KEY` configurada em `packages/api/.env` — chave **gratuita**, sem cartão de crédito, gerada em [console.groq.com/keys](https://console.groq.com/keys). Sem a chave, o resto do painel funciona normalmente — só o botão de análise retorna erro.
- Botão **"Enviar email"** na tela da loja (`/admin/stores/[id]`) — envia um email diretamente para o endereço cadastrado da loja avisando que o cadastro foi **aprovado**, **rejeitado** ou que está **faltando documentação**. Três botões de modelo pronto pré-preenchem assunto e mensagem (o de "documentação faltando" já puxa os campos ausentes apontados pela análise por IA, se ela tiver sido rodada) — o texto é só um ponto de partida, dá pra editar tudo antes de enviar. Nada é disparado automaticamente ao aprovar/rejeitar: enviar o email é sempre uma ação separada e explícita.
- **Envio de email é opcional e usa o [Resend](https://resend.com)**: exige `RESEND_API_KEY` configurada em `packages/api/.env` — chave **gratuita** (3.000 emails/mês), sem cartão de crédito, gerada em [resend.com/api-keys](https://resend.com/api-keys). Sem a chave, o resto do painel funciona normalmente — só o botão de enviar email retorna erro.
  - **Atenção — modo de teste**: com o domínio padrão (`RESEND_FROM_EMAIL=PetRelay <onboarding@resend.dev>`), o Resend só entrega emails para o endereço da **própria conta Resend** — não para o email real dos lojistas. Isso é uma limitação do Resend, não do PetRelay. Pra enviar de verdade pra qualquer lojista, é preciso ter um domínio próprio, verificá-lo em [resend.com/domains](https://resend.com/domains) (registros SPF/DKIM/DMARC) e trocar `RESEND_FROM_EMAIL` para um endereço desse domínio (ex.: `PetRelay <contato@petrelay.com>`).
- **Nota de segurança**: login único ainda é um design deliberado pra uso pessoal/single-admin. Se este painel ganhar mais de um admin no futuro, vale considerar MFA e uma tabela de usuários admin de verdade.

## Variáveis de ambiente

- Raiz (`/.env`, usado pelo `docker-compose.yml`): ver [`.env.example`](./.env.example).
- API (`packages/api/.env`): ver [`packages/api/.env.example`](./packages/api/.env.example) — inclui as chaves do painel administrativo (`ADMIN_LOGIN`, `ADMIN_PASSWORD_HASH`, `ADMIN_JWT_SECRET`, `ADMIN_JWT_EXPIRES_IN`), da IA de verificação (`GROQ_API_KEY`, `GROQ_MODEL`) e do envio de email (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`).
- Web (`packages/web/.env`): ver [`packages/web/.env.example`](./packages/web/.env.example) — atenção: variáveis `NEXT_PUBLIC_*` são embutidas no bundle em build time, então mudá-las exige rebuildar a imagem/`.next`.

## Roadmap (Fase 2)

Mapa interativo, geolocalização, botão "Preciso urgente" e programa de pontos já estão desenhados no protótipo visual e entram depois que o core estiver validado em produção.
