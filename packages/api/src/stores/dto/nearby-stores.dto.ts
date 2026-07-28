import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class NearbyStoresDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  // Raio de busca em km — default cobre uma região metropolitana típica sem devolver o país
  // inteiro. Também é o parâmetro que o "buscar nesta área" do mapa reenvia a cada nova busca.
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(300)
  radiusKm?: number;

  // Busca textual opcional (nome fantasia ou cidade) — usada pela busca interativa do mapa.
  @IsOptional()
  @IsString()
  q?: string;
}
