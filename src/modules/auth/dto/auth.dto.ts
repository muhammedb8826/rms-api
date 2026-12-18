import { IsString, IsUUID, Matches } from 'class-validator';

class PinDto {
  @IsString()
  @Matches(/^[0-9]{6}$/)
  pin!: string;
}

export class EnrollPosDto extends PinDto {}

export class UnlockPosDto extends PinDto {
  @IsUUID()
  userId!: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  key!: string;
}
