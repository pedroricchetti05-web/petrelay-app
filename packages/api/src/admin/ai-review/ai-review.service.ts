import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import Groq from 'groq-sdk';
import { readFile } from 'fs/promises';
import { extname } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';

// Groq — escolhido por ser uma API de IA gratuita (sem cartão, tier free) e extremamente
// rápida (inferência em hardware próprio da Groq). qwen/qwen3.6-27b é o modelo multimodal
// deles com suporte a visão + JSON mode, o que cobre a leitura da foto da fachada e dos
// documentos de imagem enviados no cadastro.
const MODEL = process.env.GROQ_MODEL ?? 'qwen/qwen3.6-27b';

// Modelo de visão da Groq só aceita imagem (jpg/png/webp) via image_url — não lê PDF
// nativamente como o Gemini fazia. Documentos em PDF entram só como texto (nome do arquivo),
// sinalizados no relatório como "não analisados visualmente".
const IMAGE_MEDIA_TYPE_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const DOC_LABELS: Record<string, string> = {
  OWNER_ID: 'RG/CNH do responsável',
  SOCIAL_CONTRACT: 'Contrato social',
  CONTROLLED_PRODUCTS_AUTH: 'Autorização para produtos controlados',
};

export interface AiReviewReport {
  riskLevel: 'BAIXO' | 'MEDIO' | 'ALTO';
  // 0-100: quão confiável parece o cadastro pra entrar na rede colaborativa entre lojistas.
  // É só um indicador visual a mais pro admin — não substitui o riskLevel nem decide nada.
  trustScore: number;
  summary: string;
  missingFields: string[];
  inconsistencies: string[];
  documentIssues: string[];
  // Avaliação específica da foto da fachada: parece um estabelecimento pet real? bate com
  // nome/endereço informados? Existe pista de que a foto foi tirada de outro lugar/internet?
  facadePhotoAssessment: string;
  recommendation: string;
}

const REPORT_JSON_SHAPE = `{
  "riskLevel": "BAIXO" | "MEDIO" | "ALTO",
  "trustScore": <inteiro de 0 a 100 — quão confiável e seguro parece esse cliente para entrar na rede colaborativa entre lojistas>,
  "summary": "<resumo em 1-2 frases pro admin ler rápido>",
  "missingFields": ["<campos obrigatórios ausentes ou incompletos>"],
  "inconsistencies": ["<inconsistências entre o que foi digitado e o que aparece nos documentos/foto>"],
  "documentIssues": ["<problemas nos arquivos enviados, incluindo documentos em PDF que não puderam ser lidos visualmente>"],
  "facadePhotoAssessment": "<avalia se a foto da fachada parece um estabelecimento pet real e condizente com o nome/endereço informados; se não houver foto, diga isso explicitamente>",
  "recommendation": "<sugestão prática pro admin — nunca 'aprovar' ou 'rejeitar' diretamente, a decisão final é sempre do admin humano>"
}`;

// Nunca aprova/rejeita sozinha — só lê os dados do cadastro, a foto da fachada e os
// documentos enviados, e devolve um relatório consultivo pro admin decidir. A decisão final
// continua manual em PATCH /admin/stores/:id/verification.
@Injectable()
export class AiReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async reviewStore(storeId: string): Promise<AiReviewReport> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Análise por IA não configurada (defina GROQ_API_KEY no .env da API — chave gratuita em https://console.groq.com/keys).',
      );
    }

    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: { documents: true },
    });
    if (!store) throw new NotFoundException('Loja não encontrada.');

    const groq = new Groq({ apiKey });

    const formData = [
      `CNPJ: ${store.cnpj}`,
      `Razão social: ${store.name}`,
      `Nome fantasia: ${store.tradeName}`,
      `E-mail: ${store.email}`,
      `Telefone: ${store.phone ?? '(não informado)'}`,
      `Endereço: ${store.addressLine}, ${store.city} - ${store.state}, ${store.zipCode}`,
      `Veterinário responsável: ${store.vetName ?? '(não informado)'} — CRMV: ${store.vetCrmv ?? '(não informado)'}`,
      `Foto da fachada enviada? ${store.facadePhotoUrl ? 'sim' : 'não (obrigatória — sinalize isso)'}`,
      `Documentos enviados: ${store.documents.length ? store.documents.map((d) => DOC_LABELS[d.type] ?? d.type).join(', ') : 'nenhum'}`,
      `Tem autorização de produtos controlados? ${store.documents.some((d) => d.type === 'CONTROLLED_PRODUCTS_AUTH') ? 'sim' : 'não'} — obrigatória apenas se não houver veterinário responsável.`,
    ].join('\n');

    const promptText =
      'Você está ajudando um administrador humano a revisar o cadastro de uma loja pet ' +
      'que quer entrar num marketplace B2B colaborativo entre lojistas (empréstimo, troca e ' +
      'venda de produtos entre eles). Sua tarefa é avaliar a veracidade dos dados e o quão ' +
      'seguro é aceitar esse cliente na rede. Analise: campos obrigatórios ausentes ou ' +
      'incompletos; inconsistências entre o que foi digitado e o que aparece nos documentos ' +
      'e na foto da fachada (ex.: nome diferente, CNPJ ilegível, documento vencido); ' +
      'problemas nos próprios arquivos (baixa qualidade, cortado, não corresponde ao tipo ' +
      'declarado); e se a foto da fachada realmente parece um estabelecimento pet condizente ' +
      'com o nome/endereço informados (isso ajuda a confirmar que não é um cadastro falso). ' +
      'Você NUNCA aprova ou rejeita — só sinaliza riscos e um trustScore para o humano decidir.\n\n' +
      `Dados do cadastro:\n${formData}\n\n` +
      'Responda APENAS com um objeto JSON válido (sem markdown, sem texto fora do JSON) EXATAMENTE neste formato:\n' +
      REPORT_JSON_SHAPE;

    const content: Array<
      { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
    > = [{ type: 'text', text: promptText }];

    const textNotes: string[] = [];

    if (store.facadePhotoUrl) {
      const image = await this.buildImagePart(store.facadePhotoUrl, 'Foto da fachada da loja', textNotes);
      if (image) content.push(image);
    }

    // Máximo de 5 imagens por requisição no modelo de visão da Groq — facade + até 3
    // documentos cabe tranquilo dentro do limite.
    for (const doc of store.documents) {
      const image = await this.buildImagePart(doc.fileUrl, `Documento: ${DOC_LABELS[doc.type] ?? doc.type}`, textNotes);
      if (image) content.push(image);
    }

    if (textNotes.length) {
      content.push({ type: 'text', text: `Observações sobre arquivos não analisados visualmente:\n${textNotes.join('\n')}` });
    }

    const completion = await groq.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'user', content }],
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const text = completion.choices[0]?.message?.content;
    if (!text) {
      throw new ServiceUnavailableException('A IA não retornou um relatório estruturado. Tente novamente.');
    }

    try {
      return JSON.parse(text) as AiReviewReport;
    } catch {
      throw new ServiceUnavailableException('A IA retornou um formato inesperado. Tente novamente.');
    }
  }

  /**
   * Monta a parte de imagem (base64 inline) pro modelo de visão da Groq. Documentos que não
   * são imagem (ex.: PDF) não são enviados — em vez disso, cai numa nota textual explicando
   * que aquele arquivo não pôde ser analisado visualmente, pra IA sinalizar isso no relatório
   * em vez de simplesmente ignorar o documento em silêncio.
   */
  private async buildImagePart(
    fileUrl: string,
    label: string,
    textNotes: string[],
  ): Promise<{ type: 'image_url'; image_url: { url: string } } | null> {
    const filename = fileUrl.split('/').pop();
    if (!filename) return null;

    const ext = extname(filename).toLowerCase();
    const mimeType = IMAGE_MEDIA_TYPE_BY_EXT[ext];
    if (!mimeType) {
      textNotes.push(`${label}: arquivo ${ext || 'sem extensão'} não é imagem — não pôde ser analisado visualmente.`);
      return null;
    }

    let data: Buffer;
    try {
      data = await readFile(this.storage.resolveOnDisk(filename));
    } catch {
      // Arquivo referenciado no banco mas ausente em disco.
      textNotes.push(`${label}: arquivo referenciado no cadastro mas não encontrado em disco.`);
      return null;
    }

    return {
      type: 'image_url',
      image_url: { url: `data:${mimeType};base64,${data.toString('base64')}` },
    };
  }
}
