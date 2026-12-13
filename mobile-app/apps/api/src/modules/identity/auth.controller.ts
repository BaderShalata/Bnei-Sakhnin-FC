import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiAcceptedResponse,
  ApiOkResponse,
  ApiProperty,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';

import { Public, CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { SocialSignInService } from './social-sign-in.service';
import type { SessionContext } from './token.service';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  SocialSignInDto,
  TokenResponseDto,
  VerifyEmailDto,
} from './dto/auth.dto';

export class MeDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;

  @ApiProperty({ nullable: true, type: String })
  displayName!: string | null;

  @ApiProperty({ type: [String] })
  permissions!: string[];
}

export class RegistrationAcceptedDto {
  @ApiProperty({ enum: ['verification_sent'] })
  status!: 'verification_sent';
}

/** The single fixed sentence an enumeration-safe endpoint answers with. */
export class MessageDto {
  @ApiProperty() message!: string;
}

export class SessionsRevokedDto {
  @ApiProperty() revoked!: number;
}

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    private readonly social: SocialSignInService,
  ) {}

  private contextOf(req: Request): SessionContext {
    const ip = req.ip;
    const ua = req.headers['user-agent'];
    return {
      ...(ip ? { ipAddress: ip } : {}),
      ...(typeof ua === 'string' ? { userAgent: ua } : {}),
    };
  }

  /**
   * Rate limits are tight on these routes because they are the ones worth attacking.
   * They are per-IP and sit in front of the per-account lockout, so an attacker spreading
   * across accounts is limited too.
   */
  @Post('register')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(202)
  @ApiOperation({
    summary: 'Register with email and password',
    description:
      'Always returns 202 with an identical body, whether or not the address was already ' +
      'registered. Any difference — status, body, or timing — would let the supporter ' +
      'base be enumerated. No session is issued here: a verification link is emailed, and ' +
      'POST /auth/verify-email exchanges it for tokens once ownership is proven.',
  })
  @ApiAcceptedResponse({ type: RegistrationAcceptedDto })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ): Promise<RegistrationAcceptedDto> {
    await this.auth.register(dto, this.contextOf(req));
    // One fixed response. Do not branch here.
    return { status: 'verification_sent' };
  }

  @Post('verify-email')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({
    summary: 'Exchange a verification token for a session',
    description: 'Single-use. The token is cleared as the address is marked verified.',
  })
  @ApiOkResponse({ type: TokenResponseDto })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @Req() req: Request,
  ): Promise<TokenResponseDto> {
    return this.auth.verifyEmail(dto.token, this.contextOf(req));
  }

  @Post('forgot-password')
  @Public()
  @ApiOperation({
    summary: 'Ask for a password reset link',
    description:
      'Answers the same way whether or not the address exists — same body, same status, ' +
      'same timing. Rate limited per account, so somebody hammering this for one supporter ' +
      'cannot fill their inbox.',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Ip() ip: string): Promise<MessageDto> {
    await this.passwordReset.request(dto.email, ip);
    // One sentence, whatever happened. Anything conditional here would undo the whole point.
    return {
      message: 'If that address has an account, a reset link is on its way.',
    };
  }

  @Post('reset-password')
  @Public()
  @ApiOperation({
    summary: 'Use a reset link',
    description:
      'Signs every device out, including the one making this request. Somebody resetting a ' +
      'password is usually somebody who thinks their account has been taken, and leaving ' +
      'the attacker’s session alive is the one outcome that makes this pointless.',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageDto> {
    await this.passwordReset.reset(dto.token, dto.password);
    return { message: 'Your password has been changed. Please sign in again.' };
  }

  @Post('login')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiOkResponse({ type: TokenResponseDto })
  async login(@Body() dto: LoginDto, @Req() req: Request): Promise<TokenResponseDto> {
    return this.auth.login(dto, this.contextOf(req));
  }

  @Post('social')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({
    summary: 'Sign in with Google or Apple',
    description:
      'Exchanges a Firebase ID token, once, for the same token pair POST /auth/login returns. ' +
      'Creates the account on first use, or links the provider to an existing account whose ' +
      'address the provider has verified. SOCIAL_SIGN_IN_UNAVAILABLE (503) when no Firebase ' +
      'project is configured; INVALID_SOCIAL_TOKEN (401) for a token that does not verify; ' +
      'SOCIAL_EMAIL_REQUIRED (422) when a new account would have neither an email address nor ' +
      'a phone number; AUTHENTICATION_REQUIRED (401) for a suspended or deleted account, as ' +
      'login answers.',
  })
  @ApiOkResponse({ type: TokenResponseDto })
  async socialSignIn(
    @Body() dto: SocialSignInDto,
    @Req() req: Request,
  ): Promise<TokenResponseDto> {
    return this.social.signIn(dto, this.contextOf(req));
  }

  @Post('refresh')
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({
    summary: 'Exchange a refresh token for a new pair',
    description:
      'Rotates the token. Presenting an already-rotated token revokes every session in ' +
      'its family, on the assumption that it was stolen.',
  })
  @ApiOkResponse({ type: TokenResponseDto })
  async refresh(@Body() dto: RefreshDto, @Req() req: Request): Promise<TokenResponseDto> {
    return this.auth.refresh(dto.refreshToken, this.contextOf(req));
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke the current session' })
  async logout(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.auth.logout(user.sessionId);
  }

  @Post('logout-all')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke every session for the current user' })
  @ApiOkResponse({ type: SessionsRevokedDto })
  async logoutAll(@CurrentUser() user: AuthenticatedUser): Promise<SessionsRevokedDto> {
    return { revoked: await this.auth.logoutEverywhere(user.id) };
  }

  @Get('me')
  @ApiOperation({ summary: 'The authenticated user, their profile, and their permissions' })
  @ApiOkResponse({ type: MeDto })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<MeDto> {
    // The name and address come from the database, not the token: an account screen that
    // greets a supporter with their own UUID reads as a debug build, and a display name
    // baked into a token would lag its own edit.
    const profile = await this.auth.profileOf(user.id);
    return {
      id: user.id,
      email: profile.email,
      displayName: profile.displayName,
      permissions: [...user.permissions].sort(),
    };
  }
}
