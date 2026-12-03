import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { loadEnv } from '@/config/env';
import { AuthController } from './auth.controller';
import { AdminUsersController } from './admin-users.controller';
import { AuthService } from './auth.service';
import {
  FirebaseIdTokenVerifier,
  FirebaseSigningKeys,
  GoogleSigningKeys,
} from './firebase-id-token';
import { PasswordResetService } from './password-reset.service';
import { PasswordService } from './password.service';
import { SocialSignInService } from './social-sign-in.service';
import { TokenService } from './token.service';

@Module({
  imports: [JwtModule.register({})], // secret supplied per-call from validated env
  controllers: [AdminUsersController, AuthController],
  providers: [
    PasswordResetService,
    AuthService,
    PasswordService,
    TokenService,
    SocialSignInService,
    // Google's published certificates. One instance, so every request shares one cache.
    { provide: FirebaseSigningKeys, useFactory: () => new GoogleSigningKeys() },
    {
      // The project id is handed in here rather than read inside the verifier, so a test can
      // build one for a project of its choosing without touching the environment.
      provide: FirebaseIdTokenVerifier,
      useFactory: (keys: FirebaseSigningKeys) =>
        new FirebaseIdTokenVerifier(keys, loadEnv().FIREBASE_PROJECT_ID),
      inject: [FirebaseSigningKeys],
    },
  ],
  exports: [TokenService, PasswordService],
})
export class IdentityModule {}
