// Application NestJS 12 minimale (JS sans transpilation : décorateurs appliqués à la main).
// Usage : node src/ratelimit/nest-app.mjs <port> <mode default|named>
import 'reflect-metadata';
import { Module, Controller, Post, HttpCode } from '@nestjs/common';
import { NestFactory, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

export const THROTTLERS = {
  // throttler non nommé : nom implicite "default"
  default: [{ ttl: 4000, limit: 5 }],
  // throttlers nommés : courte et longue fenêtre
  named: [{ name: 'burst', ttl: 4000, limit: 5 }, { name: 'sustained', ttl: 60000, limit: 50 }],
};

export async function startNest(port, mode) {
  class AuthController { login() { return { ok: true }; } }
  const d = Object.getOwnPropertyDescriptor(AuthController.prototype, 'login');
  Post('login')(AuthController.prototype, 'login', d);
  HttpCode(200)(AuthController.prototype, 'login', d);
  Controller('auth')(AuthController);
  class AppModule {}
  Module({
    imports: [ThrottlerModule.forRoot(THROTTLERS[mode])],
    controllers: [AuthController],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
  })(AppModule);
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(port, '127.0.0.1');
  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await startNest(Number(process.argv[2]), process.argv[3] ?? 'default');
  console.log('ready');
}
