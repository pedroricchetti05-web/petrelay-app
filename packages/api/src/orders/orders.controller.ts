import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { CurrentUser } from '../common/decorators/current-store.decorator';
import { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user.storeId, dto);
  }

  @Get('mine')
  findMine(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryOrdersDto) {
    return this.ordersService.findMine(user.storeId, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.findOne(user.storeId, id);
  }

  @Patch(':id/accept')
  accept(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.accept(user.storeId, id);
  }

  @Patch(':id/reject')
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.reject(user.storeId, id);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.cancel(user.storeId, id);
  }

  @Patch(':id/pickup')
  pickup(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.pickup(user.storeId, id);
  }

  @Patch(':id/return')
  returnLoan(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.returnLoan(user.storeId, id);
  }

  @Patch(':id/complete')
  complete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.complete(user.storeId, id);
  }
}
