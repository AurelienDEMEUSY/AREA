import { REDIS } from '../common.js';
import { makeBull } from './bullmq-common.js';

export const info = { name: 'bullmq-valkey', label: 'BullMQ (Valkey)', version: 'bullmq@6.7.10, ioredis@6.1.0, Valkey 9.2.1', license: 'MIT (BullMQ) / BSD-3-Clause (Valkey)', extraContainers: 1, infra: ['poc-05-valkey'] };

export const create = async () => makeBull(REDIS);
