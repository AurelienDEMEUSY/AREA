// Naive baseline: every replica runs its own in-process cron (what @nestjs/schedule does), no coordination.
import cron from 'node-cron';
import { makePool } from './common.js';

const pool = makePool(2);
cron.schedule('*/10 * * * * *', () => pool.query(`insert into execlog(candidate,test,key,worker) values ('naive','e','tick',$1)`, [process.argv[2]]));
process.send?.({ ready: true });
process.on('disconnect', () => process.exit(1)); // parent gone: do not linger
process.on('SIGTERM', () => process.exit(0));
