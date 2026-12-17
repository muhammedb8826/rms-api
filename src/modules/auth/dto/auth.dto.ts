import { IsEmail, IsString, IsUUID, Matches, MinLength } from 'class-validator';

class PinDto {
  @IsString()
  @Matches(/^[0-9]{6}$/)
  pin!: string;
}

export class EnrollPosDto extends PinDto {
  @IsString()
  password!: string;
}

export class UnlockPosDto extends PinDto {
  @IsUUID()
  userId!: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  key!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class ChangePasswordDto {
  @IsString()
  currentPassword!: string;

  @IsString()
  @MinLength(6)
  newPassword!: string;
}
