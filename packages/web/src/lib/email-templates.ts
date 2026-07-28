// Modelos prontos de email pro lojista — só um ponto de partida: o admin sempre pode editar
// o assunto e o texto antes de enviar (o envio nunca acontece sozinho, é sempre uma ação
// explícita do admin clicando em "Enviar email").

export type EmailTemplateKind = 'APPROVED' | 'REJECTED' | 'MISSING_DOCS';

export interface EmailTemplateInput {
  tradeName: string;
  note?: string | null;
  missingFields?: string[];
}

export interface EmailTemplate {
  subject: string;
  message: string;
}

export function buildEmailTemplate(kind: EmailTemplateKind, input: EmailTemplateInput): EmailTemplate {
  const { tradeName, note, missingFields } = input;

  if (kind === 'APPROVED') {
    return {
      subject: 'Seu cadastro na PetRelay foi aprovado!',
      message: `Olá, equipe ${tradeName}!

Boas notícias: analisamos o cadastro da loja e está tudo certo. Sua conta na PetRelay já está aprovada e liberada para uso.

A partir de agora vocês já podem entrar no app, anunciar produtos parados, buscar o que precisam em outras lojas parceiras e negociar empréstimos, trocas, compras e vendas com outros lojistas verificados.

Qualquer dúvida, é só responder este email.

Bem-vindos à rede PetRelay!
Equipe PetRelay`,
    };
  }

  if (kind === 'REJECTED') {
    return {
      subject: 'Seu cadastro na PetRelay precisa de atenção',
      message: `Olá, equipe ${tradeName}!

Analisamos o cadastro da loja e, neste momento, não foi possível aprová-lo.${
        note ? `\n\nMotivo informado pela nossa equipe: ${note}` : ''
      }

Se quiserem, podem corrigir as informações e reenviar o cadastro para uma nova análise. Qualquer dúvida, é só responder este email que ajudamos com o que for preciso.

Equipe PetRelay`,
    };
  }

  const list =
    missingFields && missingFields.length > 0
      ? missingFields.map((f) => `- ${f}`).join('\n')
      : '- (descreva aqui o que está faltando)';

  return {
    subject: 'Falta documentação para concluir seu cadastro na PetRelay',
    message: `Olá, equipe ${tradeName}!

Estamos analisando o cadastro da loja e identificamos que ainda falta(m) alguns itens para concluir a verificação:

${list}

Assim que puderem enviar o que está faltando, é só responder este email ou reenviar pelo app. Qualquer dúvida, estamos à disposição.

Equipe PetRelay`,
  };
}
