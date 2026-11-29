import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthController } from './auth.controller';
import { AdminUsersController } from './admin-users.controller';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

@Module({
  imports: [JwtModule.register({})], // secret supplied per-call from validated env
  controllers: [AdminUsersController, AuthController],
  providers: [PasswordResetService, AuthService, PasswordService, TokenService],
  exports: [TokenService, PasswordService],
})
export class IdentityModule {}
