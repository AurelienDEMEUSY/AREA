// Minimal NestJS 12 app (Express adapter), compiled by tsc then run on each runtime.
import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { readFileSync } from 'node:fs';

const about = JSON.parse(readFileSync('about.json', 'utf8'));

@Controller()
class AppController {
  @Get('about.json')
  about() {
    return about;
  }
}

@Module({ controllers: [AppController] })
class AppModule {}

const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
await app.listen(8080, '0.0.0.0');
