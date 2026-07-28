// Fase 1.5 (auditoria de secrets): antes, vários pontos do código faziam
// `process.env.X ?? 'algum-valor-fixo-conhecido'` — se a variável de ambiente
// nunca fosse setada (erro de deploy, .env incompleto, etc.), o app subia
// normalmente assinando/validando tokens com um segredo previsível e público
// (visível neste próprio repositório). Isso permitiria forjar tokens válidos.
//
// `requireEnv` substitui esse padrão: falha alto e cedo (na inicialização do
// módulo/estratégia) em vez de aceitar silenciosamente um segredo inseguro.
// Isso é independente e complementar ao `assertProductionSecretsAreSet()` do
// main.ts (que checa especificamente por placeholders em produção) — aqui a
// checagem é mais simples: a variável precisa existir, ponto, em qualquer ambiente.
export function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `Variável de ambiente obrigatória ausente: ${key}. Configure-a no .env antes de iniciar a aplicação.`,
    );
  }
  return value;
}
