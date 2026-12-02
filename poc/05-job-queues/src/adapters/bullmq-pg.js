import { createPostgresBackend } from 'bullmq';
import { PG_URL } from '../common.js';
import { makeBull } from './bullmq-common.js';

export const info = { name: 'bullmq-pg', label: 'BullMQ (backend PostgreSQL)', version: 'bullmq@6.7.10 (createPostgresBackend), PostgreSQL 18.7', license: 'MIT', extraContainers: 0, infra: ['poc-05-postgres'] };

// BullMQ 6 ships a PostgreSQL backend: pass createPostgresBackend as the 3rd/4th constructor argument.
export const create = async () => makeBull({ connectionString: PG_URL, schema: 'bullmq', migrate: true, max: 10 }, createPostgresBackend);
