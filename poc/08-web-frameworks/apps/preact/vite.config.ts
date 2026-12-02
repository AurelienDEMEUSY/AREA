import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
// preset-vite aliases react/react-dom to preact/compat, so react-i18next works unchanged
export default defineConfig({ plugins: [preact()] });
