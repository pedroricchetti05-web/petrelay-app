import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { CurrentUser } from '../common/decorators/current-store.decorator';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

@Controller('conversations')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('mine')
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.findMine(user.storeId);
  }

  // Inicia (ou reaproveita) uma conversa direta com outra loja fora de uma negociação —
  // usado pelo botão "Perguntar no chat" no perfil da loja.
  @Post('with/:storeId')
  startDirect(@CurrentUser() user: AuthenticatedUser, @Param('storeId') storeId: string) {
    return this.chatService.findOrCreateDirect(user.storeId, storeId);
  }

  @Get(':id/messages')
  findMessages(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.chatService.findMessages(user.storeId, id);
  }

  // Endpoint REST equivalente ao evento de WebSocket — garante que o chat funcione
  // mesmo em ambientes onde o socket ainda não conectou (fallback simples).
  @Post(':id/messages')
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.chatService.sendMessage(user.storeId, user.userId, id, dto.content);
  }
}
