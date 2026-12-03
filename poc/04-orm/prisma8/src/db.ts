// Point d'entrée Prisma 8 : importé par ../../src/orms/prisma8.ts (les paquets @prisma/orm-* ne vivent que dans prisma8/node_modules).
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Pool } from 'pg';
import type { Contract } from './prisma/contract.d.ts';
import contractJson from './prisma/contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);
// Pool `pg` fourni par l'appelant : même module `pg` que les autres ORM, donc le SQL émis est capturé de la même façon.
export const makeDb = (pool: Pool) => postgres({ contract, pg: pool });
