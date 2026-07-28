# --- deps + build ---
FROM node:20-alpine AS builder
WORKDIR /app

# O engine do Prisma (schema/query engine) é um binário nativo que depende de libssl.
# A imagem node:20-alpine não vem com OpenSSL instalado — sem isso o Prisma nem consegue
# detectar a versão certa da lib e o container entra em loop de crash ao rodar migrations.
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# --- produção ---
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Mesma razão do estágio builder: o binário do Prisma precisa de libssl em tempo de execução
# (é ele quem roda o "prisma migrate deploy" no CMD abaixo).
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

RUN mkdir -p uploads

EXPOSE 3001

# Aplica migrations pendentes antes de subir a API — seguro para reiniciar o container
# várias vezes (migrate deploy é idempotente).
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
