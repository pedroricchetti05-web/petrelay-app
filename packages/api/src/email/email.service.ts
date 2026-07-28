import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { Resend } from 'resend';

export interface SendEmailInput {
  to: string;
  subject: string;
  message: string;
}

const DEFAULT_FROM = 'PetRelay <onboarding@resend.dev>';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async send({ to, subject, message }: SendEmailInput): Promise<{ id: string | null }> {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Envio de email não configurado (defina RESEND_API_KEY no .env da API — chave gratuita em https://resend.com/api-keys).',
      );
    }

    const from = process.env.RESEND_FROM_EMAIL || DEFAULT_FROM;
    const resend = new Resend(apiKey);

    const html = message
      .split(/\n{2,}/)
      .map((paragraph) => `<p>${paragraph.replace(/\n/g, '<br />')}</p>`)
      .join('\n');

    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      subject,
      text: message,
      html,
    });

    if (error) {
      this.logger.warn(`Falha ao enviar email para ${to}: ${error.message}`);

      // Restrição do domínio de teste do Resend (onboarding@resend.dev): só entrega para o
      // email do próprio dono da conta Resend, até que um domínio próprio seja verificado.
      const isSandboxRestriction =
        /only send testing emails to your own email/i.test(error.message) ||
        /verify a domain/i.test(error.message);

      if (isSandboxRestriction) {
        throw new ServiceUnavailableException(
          'O Resend está em modo de teste: com o domínio padrão (onboarding@resend.dev), só é possível enviar emails para o endereço da própria conta Resend. Para enviar para os emails reais dos lojistas, verifique um domínio próprio em resend.com/domains e configure RESEND_FROM_EMAIL.',
        );
      }

      throw new ServiceUnavailableException(`Falha ao enviar email: ${error.message}`);
    }

    return { id: data?.id ?? null };
  }
}
