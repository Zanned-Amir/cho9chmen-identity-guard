import { IsBoolean, IsOptional, IsString } from 'class-validator';

// Its own endpoint and permission, not folded into the general PATCH /config:
// the maintenance switch has to stay reachable while maintenance is on.
export class UpdateAppConfigMaintenanceDto {
  @IsOptional()
  @IsBoolean()
  is_under_maintenance?: boolean;

  @IsOptional()
  @IsString()
  maintenance_message?: string;

  // Only meaningful while is_under_maintenance is also on.
  @IsOptional()
  @IsBoolean()
  maintenance_blocks_backoffice?: boolean;
}
