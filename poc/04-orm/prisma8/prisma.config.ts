import { definePrismaConfig } from '@prisma/cli-engine';
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';

export default definePrismaConfig({
  // La CLI 8 remonte jusqu'au .git en enchaînant chaque prisma.config.ts : sans ceci elle lit celui de Prisma 7 (dossier parent) et refuse.
  parent: false,
  orm: ormConfig({
    contract: './src/prisma/contract.prisma',
    db: { connection: process.env['DATABASE_URL'] ?? 'postgresql://postgres:poc@127.0.0.1:42010/poc' },
  }),
});
