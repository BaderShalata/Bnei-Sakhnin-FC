import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { Public, CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import type { SessionContext } from './token.service';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  TokenResponseDto,
  VerifyEmailDto,
} from './dto/auth.dto';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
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
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ): Promise<{ status: 'verification_sent' }> {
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
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @Ip() ip: string,
  ): Promise<{ message: string }> {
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
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    await this.passwordReset.reset(dto.token, dto.password);
    return { message: 'Your password has been changed. Please sign in again.' };
  }

  @Post('login')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in with email and password' })
  async login(@Body() dto: LoginDto, @Req() req: Request): Promise<TokenResponseDto> {
    return this.auth.login(dto, this.contextOf(req));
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
  async logoutAll(@CurrentUser() user: AuthenticatedUser): Promise<{ revoked: number }> {
    return { revoked: await this.auth.logoutEverywhere(user.id) };
  }

  @Get('me')
  @ApiOperation({ summary: 'The authenticated user and their effective permissions' })
  me(@CurrentUser() user: AuthenticatedUser): {
    id: string;
    permissions: string[];
  } {
    return { id: user.id, permissions: [...user.permissions].sort() };
  }
}
