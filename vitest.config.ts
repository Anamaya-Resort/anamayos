import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Same "@/" shortcut the app uses (tsconfig paths), so tests can import app modules.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
