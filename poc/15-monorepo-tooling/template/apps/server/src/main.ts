import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE, NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc, ZodSerializerInterceptor, ZodValidationPipe } from 'nestjs-zod';
import { AppController } from './app.controller.js';
import { controllers } from './controllers.js';

@Module({
  controllers: [AppController, ...controllers],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
  ],
})
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: ['error'] });
const config = new DocumentBuilder().setTitle('AREA PoC').setVersion('1.0.0').addBearerAuth().build();
const doc = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config, { operationIdFactory: (_c, m) => m }));
SwaggerModule.setup('docs', app, doc, { jsonDocumentUrl: 'openapi.json' });
await app.listen(Number(process.env.PORT ?? 44012));
