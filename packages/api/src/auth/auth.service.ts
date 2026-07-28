import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterStoreDto } from './dto/register-store.dto';
import { LoginDto } from './dto/login.dto';
import { requireEnv } from '../common/utils/require-env';
import { geocodeAddress } from '../common/utils/geocode';

const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN ?? '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';
const REFRESH_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000; // 7 dias, usado para expiresAt no banco

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  // Cadastro = criação da Store (status PENDING até um admin revisar os documentos)
  // + primeiro User (role OWNER). Tudo em uma transação: ou os dois existem, ou nenhum.
  async registerStore(dto: RegisterStoreDto): Promise<{ storeId: string; verificationStatus: string }> {
    const [existingEmail, existingCnpj] = await Promise.all([
      this.prisma.store.findUnique({ where: { email: dto.email } }),
      this.prisma.store.findUnique({ where: { cnpj: dto.cnpj } }),
    ]);
    if (existingEmail) throw new ConflictException('Já existe uma conta com este e-mail.');
    if (existingCnpj) throw new ConflictException('Este CNPJ já está cadastrado.');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const documents = [...(dto.documents ?? []), ...(dto.extraDocuments ?? [])];

    const store = await this.prisma.$transaction(async (tx) => {
      const created = await tx.store.create({
        data: {
          cnpj: dto.cnpj,
          name: dto.name,
          tradeName: dto.tradeName,
          email: dto.email,
          phone: dto.phone,
          addressLine: dto.addressLine,
          city: dto.city,
          state: dto.state,
          zipCode: dto.zipCode,
          facadePhotoUrl: dto.facadePhotoUrl,
          vetName: dto.vetName,
          vetCrmv: dto.vetCrmv,
          users: {
            create: {
              name: dto.ownerName,
              email: dto.email,
              passwordHash,
              phone: dto.phone,
              role: 'OWNER',
            },
          },
          documents: documents.length
            ? { create: documents.map((d) => ({ type: d.type, fileUrl: d.fileUrl })) }
            : undefined,
        },
      });
      return created;
    });

    // Geocodifica o endereço em segundo plano (best-effort): nunca falha o cadastro por causa
    // disso — sem coordenadas, a loja só fica de fora do mapa da aba Início até uma nova tentativa
    // (ex.: quando o lojista editar o endereço em "Meus dados").
    geocodeAddress({ addressLine: dto.addressLine, city: dto.city, state: dto.state })
      .then((coords) => {
        if (!coords) return;
        return this.prisma.store.update({ where: { id: store.id }, data: coords });
      })
      .catch(() => undefined);

    return { storeId: store.id, verificationStatus: store.verificationStatus };
  }

  async login(dto: LoginDto): Promise<TokenPair & { storeId: string; verificationStatus: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { store: true },
    });
    if (!user) throw new UnauthorizedException('E-mail ou senha inválidos.');

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) throw new UnauthorizedException('E-mail ou senha inválidos.');

    const tokens = await this.issueTokenPair(user.id, user.storeId, user.role);
    return { ...tokens, storeId: user.storeId, verificationStatus: user.store.verificationStatus };
  }

  // Refresh token é opaco por fora (hash salvo no banco) e assinado por dentro (JWT) —
  // dupla checagem: assinatura válida E registro não revogado/expirado no banco.
  async refresh(refreshToken: string): Promise<TokenPair> {
    let payload: { sub: string; tokenId: string };
    try {
      payload = this.jwt.verify(refreshToken, { secret: requireEnv('JWT_REFRESH_SECRET') });
    } catch {
      throw new UnauthorizedException('Refresh token inválido ou expirado.');
    }

    const stored = await this.prisma.refreshToken.findUnique({ where: { id: payload.tokenId } });
    const tokenHash = this.hashToken(refreshToken);
    if (!stored || stored.revoked || stored.expiresAt < new Date() || stored.tokenHash !== tokenHash) {
      throw new UnauthorizedException('Refresh token inválido ou expirado.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado.');

    // Rotação: revoga o token antigo e emite um par novo — limita o dano de um token vazado.
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revoked: true } });
    return this.issueTokenPair(user.id, user.storeId, user.role);
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash },
      data: { revoked: true },
    });
  }

  private async issueTokenPair(userId: string, storeId: string, role: string): Promise<TokenPair> {
    const accessToken = this.jwt.sign(
      { sub: userId, storeId, role },
      { secret: requireEnv('JWT_ACCESS_SECRET'), expiresIn: ACCESS_EXPIRES_IN },
    );

    const tokenRecord = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: 'pending', // placeholder, atualizado abaixo após saber o valor assinado
        expiresAt: new Date(Date.now() + REFRESH_EXPIRES_MS),
      },
    });

    const refreshToken = this.jwt.sign(
      { sub: userId, tokenId: tokenRecord.id },
      { secret: requireEnv('JWT_REFRESH_SECRET'), expiresIn: REFRESH_EXPIRES_IN },
    );

    await this.prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { tokenHash: this.hashToken(refreshToken) },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
