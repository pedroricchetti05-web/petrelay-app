import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { StoresService } from './stores.service';
import { UpdateStoreDto } from './dto/update-store.dto';
import { AddStoreDocumentDto } from './dto/add-document.dto';
import { NearbyStoresDto } from './dto/nearby-stores.dto';
import { CurrentUser } from '../common/decorators/current-store.decorator';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get('me')
  findMe(@CurrentUser() user: AuthenticatedUser) {
    return this.storesService.findMe(user.storeId);
  }

  @Patch('me')
  update(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateStoreDto) {
    return this.storesService.update(user.storeId, dto);
  }

  @Post('me/documents')
  addDocument(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddStoreDocumentDto) {
    return this.storesService.addDocument(user.storeId, dto);
  }

  // Precisa vir ANTES de ":id" — senão o Nest tentaria casar "nearby" como um id de loja.
  // Alimenta o mapa interativo da aba Início (lojas verificadas próximas de um ponto).
  @Get('nearby')
  findNearby(@Query() dto: NearbyStoresDto) {
    return this.storesService.findNearby(dto);
  }

  // Público dentro do app (ainda exige login, mas não exige ser "dono" da loja consultada) —
  // é assim que uma loja vê o perfil da outra ao clicar num anúncio ou abrir o chat.
  @Get(':id')
  findPublicProfile(@Param('id') id: string) {
    return this.storesService.findPublicProfile(id);
  }
}
