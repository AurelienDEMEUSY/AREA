import { defineConfig } from 'kubb/config';
import { adapterOas } from '@kubb/adapter-oas';
import { pluginTs } from '@kubb/plugin-ts';
import { pluginFetch } from '@kubb/plugin-fetch';
import { pluginReactQuery } from '@kubb/plugin-react-query';

export default defineConfig({
  input: './openapi.json',
  output: { path: './gen/kubb', clean: true },
  adapter: adapterOas(),
  plugins: [pluginTs(), pluginFetch({ baseURL: 'http://127.0.0.1:44050' }), pluginReactQuery()],
});
