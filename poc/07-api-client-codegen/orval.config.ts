import { defineConfig } from 'orval';

export default defineConfig({
  area: {
    input: './openapi.json',
    output: { target: './gen/orval/api.ts', client: 'react-query', httpClient: 'fetch', baseUrl: 'http://127.0.0.1:44050' },
  },
});
