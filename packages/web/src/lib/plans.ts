// Assinatura única — sem tiers. Toda loja verificada paga o mesmo valor mensal (decisão do
// produto: mais simples e mais justo pra todo mundo). Sem cobrança automatizada no MVP: o
// admin aprova a loja manualmente no painel e ela passa a valer o valor abaixo.
//
// O que dá prioridade de destaque/atendimento não é o quanto a loja paga (todo mundo paga
// igual), e sim o score de reputação — calculado a partir de negociações concluídas e
// avaliações recebidas (ver AdminService.computeScore no backend). Esse score aparece no
// painel administrativo por loja.

export const SUBSCRIPTION_PRICE = 59.9;
export const SUBSCRIPTION_PRICE_LABEL = 'R$ 59,90/mês';
