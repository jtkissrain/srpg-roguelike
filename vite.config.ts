import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(async () => {
  const plugins: PluginOption[] = [react()];

  // Conditionally load local-only disk asset & mods API plugin if gitignored `src/local-workshop/` exists.
  // Use `import.meta.url` (injected by Vite as the original `file:///.../vite.config.ts` URL) so dynamic
  // import works reliably even when Vite runs its compiled config from `node_modules/.vite-temp/`.
  // On GitHub / clean clones where `src/local-workshop/` is absent, this cleanly no-ops with ZERO build errors.
  try {
    const configUrl = (import.meta as { url?: string }).url ?? '';
    const baseDirUrl = configUrl.slice(0, configUrl.lastIndexOf('/') + 1);
    const localPluginUrl = baseDirUrl + 'src/local-workshop/' + 'viteAssetApiPlugin.mjs';
    const mod = (await import(/* @vite-ignore */ localPluginUrl)) as {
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
