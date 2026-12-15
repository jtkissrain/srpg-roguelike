import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(async () => {
  const plugins: PluginOption[] = [react()];

  // Conditionally load local-only disk asset API plugin if gitignored `src/local-workshop/` exists.
  // On GitHub / clean clones where `src/local-workshop/` is absent, this gracefully no-ops with ZERO build errors!
  try {
    const localPluginPath = './src/local-workshop/' + 'viteAssetApiPlugin.mjs';
    const mod = (await import(/* @vite-ignore */ localPluginPath)) as {
      localWorkshopAssetApiPlugin?: () => PluginOption;
    };
    if (typeof mod.localWorkshopAssetApiPlugin === 'function') {
      plugins.push(mod.localWorkshopAssetApiPlugin());
    }
  } catch {
    // Local-only workshop not present (e.g., public GitHub build) — skip cleanly
  }

  return { plugins };
});
