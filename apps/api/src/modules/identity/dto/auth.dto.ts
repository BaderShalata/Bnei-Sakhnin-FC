import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * Password policy: length over composition rules.
 *
 * NIST SP 800-63B guidance, and the reasoning is well established — mandatory symbol and
 * digit rules push people towards `Password1!` and towards reuse, while length is what
 * actually resists cracking. 12 characters minimum, 200 maximum (the cap exists so a
 * megabyte-long input cannot be used to make Argon2 burn CPU as a denial-of-service).
 */
export class RegisterDto {
  @ApiProperty({ example: 'fan@example.com' })
  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ minLength: 12, example: 'a passphrase you remember' })
  @IsString()
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @MaxLength(200)
  password!: string;

  @ApiPropertyOptional({ example: 'أحمد' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayName?: string;

  @ApiPropertyOptional({ enum: ['ar', 'he', 'en'], default: 'ar' })
  @IsOptional()
  @IsIn(['ar', 'he', 'en'])
  locale?: 'ar' | 'he' | 'en';
}

export class LoginDto {
  @ApiProperty({ example: 'fan@example.com' })
  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(254)
  email!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password!: string;
}

/**
 * Signing in with Google or Apple.
 *
 * The token is the **Firebase** ID token — `getIdToken()` on the signed-in Firebase user — not
 * the Google or Apple token underneath it. Firebase has already checked those, Apple's nonce
 * included, before it mints this one; what the API verifies is Firebase's signature.
 */
export class SocialSignInDto {
  @ApiProperty({ description: 'The Firebase ID token of the signed-in Firebase user' })
  @IsString()
  @IsNotEmpty()
  // Firebase ID tokens run to a kilobyte or two. The cap is so a megabyte of junk is refused
  // by validation rather than base64-decoded and parsed.
  @MaxLength(8192)
  idToken!: string;

  @ApiPropertyOptional({
    enum: ['ar', 'he', 'en'],
    default: 'ar',
    description: 'Used only when this sign-in creates the account',
  })
  @IsOptional()
  @IsIn(['ar', 'he', 'en'])
  locale?: 'ar' | 'he' | 'en';
}

export class VerifyEmailDto {
  @ApiProperty({ description: 'The token from the verification email' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class TokenResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty({ description: 'Access token lifetime in seconds' })
  expiresIn!: number;
}

/**
 * Asking for a reset link.
 *
 * An address and nothing else. Deliberately no "are you sure" flag or captcha field: the
 * endpoint reveals nothing and is rate limited per account, so there is nothing here worth
 * making a supporter prove.
 */
export class ForgotPasswordDto {
  @ApiProperty({ example: 'fan@example.com' })
  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(254)
  email!: string;
}

/**
 * Using one.
 *
 * The same length rules as registration. A reset is the one moment somebody chooses a
 * password under pressure, which is exactly when a weak one gets chosen — so this is not the
 * place to relax them.
 */
export class ResetPasswordDto {
  @ApiProperty({ description: 'The token from the emailed link' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token!: string;

  @ApiProperty({ minLength: 12, example: 'a passphrase you remember' })
  @IsString()
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @MaxLength(200)
  password!: string;
}
