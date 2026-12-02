import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppController } from './app.controller.js';

@Module({ controllers: [AppController] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: ['error'] });
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
const config = new DocumentBuilder().setTitle('AREA PoC').setVersion('1.0.0').addBearerAuth().build();
const doc = SwaggerModule.createDocument(app, config, { operationIdFactory: (_c, m) => m });
SwaggerModule.setup('docs', app, doc, { jsonDocumentUrl: 'openapi.json' });
await app.listen(Number(process.env.PORT ?? 44011));
