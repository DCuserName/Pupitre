import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [svelte({ configFile: false })],
  // Chemins relatifs : le site marche sous n'importe quelle adresse,
  // donc aussi sous https://<compte>.github.io/<dépôt>/.
  base: './',
});
