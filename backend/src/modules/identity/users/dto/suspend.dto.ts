import { IsBoolean, IsString, ValidateIf } from 'class-validator';
import { IsFlexibleDate } from 'src/common/decorator/is-flexible-date.decorator';

export class SuspendUserDto {
  @IsBoolean()
  is_permanent: boolean;

  @ValidateIf((dto: SuspendUserDto) => !dto.is_permanent)
  @IsFlexibleDate()
  suspension_ends_at: Date | null;

  @IsString()
  reason: string;
}
