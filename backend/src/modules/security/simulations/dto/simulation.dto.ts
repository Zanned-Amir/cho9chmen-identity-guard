import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { SIMULATION_DIFFICULTY, type SimulationDifficulty } from '../../security.types';

export class CreateSimulationDto {
  /** e.g. "Fake IT password reset", "Supplier changes bank details", "CEO urgent transfer". */
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  scenario: string;

  @IsIn(Object.values(SIMULATION_DIFFICULTY))
  difficulty: SimulationDifficulty;

  @IsOptional()
  @IsIn(['en', 'fr', 'ar', 'aeb'])
  language?: string;
}
