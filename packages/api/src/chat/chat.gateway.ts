import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { requireEnv } from '../common/utils/require-env';

interface AuthedSocket extends Socket {
  data: { storeId: string; userId: string };
}

// Chat em tempo real: 1 room por loja (não por conversa) — assim uma loja recebe eventos
// de todas as suas conversas na mesma conexão, sem precisar re-subscrever a cada troca de tela.
@WebSocketGateway({
  namespace: '/chat',
  cors: { origin: process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:3000', credentials: true },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger('ChatGateway');

  constructor(
    private readonly chatService: ChatService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(socket: AuthedSocket) {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) throw new UnauthorizedException();

      const payload = this.jwt.verify<{ sub: string; storeId: string }>(token, {
        secret: requireEnv('JWT_ACCESS_SECRET'),
      });

      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) throw new UnauthorizedException();

      socket.data.storeId = user.storeId;
      socket.data.userId = user.id;
      socket.join(`store:${user.storeId}`);
    } catch {
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: AuthedSocket) {
    this.logger.debug(`Socket desconectado: ${socket.id}`);
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() socket: AuthedSocket,
    @MessageBody() body: { conversationId: string; content: string },
  ) {
    const message = await this.chatService.sendMessage(
      socket.data.storeId,
      socket.data.userId,
      body.conversationId,
      body.content,
    );

    const conversation = await this.prisma.conversation.findUnique({ where: { id: body.conversationId } });
    if (!conversation) return;

    this.server.to(`store:${conversation.storeAId}`).to(`store:${conversation.storeBId}`).emit('newMessage', message);
    return message;
  }
}
