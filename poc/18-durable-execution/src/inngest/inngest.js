import { Inngest } from 'inngest';

export const BASE = 'http://127.0.0.1:50040';
export const SIGNING_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'; // = docker-compose.yml
export const inngest = new Inngest({ id: 'poc18', isDev: false, baseUrl: BASE, eventKey: 'a1b2c3d4e5f60718', signingKey: SIGNING_KEY });
