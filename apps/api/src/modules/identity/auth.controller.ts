import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { Public, CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AuthService } from './auth.service';
import type { SessionContext } from './token.service';
import {
  LoginDto,
  RefreshDto,
  RegisterDto,
  TokenResponseDto,
  VerifyEmailDto,
} from './dto/auth.dto';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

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
