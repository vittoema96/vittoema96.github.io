import { defineConfig } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Read version from package.json with type safety
interface PackageJson {
    version: string;
    name: string;
    [key: string]: unknown;
}

const packageJson = JSON.parse(readFileSync('./package.json', 'utf8')) as PackageJson;
const version = packageJson.version;

export default defineConfig({
    // Define global constants (injected at build time)
    define: {
        __APP_VERSION__: JSON.stringify(`v${version}`),
    },

    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },

    // Development server configuration
    server: {
        port: 3000,
        open: true, // Automatically open browser
        // host: true  // Uncomment to expose on LAN (e.g. for mobile testing)
        //              Only enable on trusted networks.
    },

    // Build configuration
    build: {
        sourcemap: true, // Helpful for debugging
        rollupOptions: {
            output: {
                // Translations and game data in their own chunks: the main bundle stays under the
                // 2 MiB the service worker precaches per file, and a code-only release does not
                // invalidate the text.
                manualChunks(id) {
                    const file = id.replaceAll('\\', '/');
                    if (!file.endsWith('.json')) {
                        return undefined;
                    }
                    const locale = /\/src\/locales\/(\w+)\.json$/.exec(file);
                    if (locale) {
                        return `locale-${locale[1]}`;
                    }
                    return file.includes('/src/data/') ? 'game-data' : undefined;
                },
            },
        },
    },

    // Ensure all assets are copied (only csv is non-standard)
    assetsInclude: ['**/*.csv'],

    // Plugins
    plugins: [
        react(),
        VitePWA({
            registerType: 'prompt',
            workbox: {
                globPatterns: [
                    '**/*.{js,css,html,ico,png,webp,svg,json,csv,wav,woff,woff2,ttf,eot}',
                ],
                cleanupOutdatedCaches: true,
                // Ignore dev-only resources to reduce console warnings
                navigateFallbackDenylist: [/^\/@vite/, /^\/@react-refresh/, /^\/node_modules/],
            },
            includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
            manifest: {
                name: 'Pip-Boy 3000',
                short_name: 'PB3K',
                description:
                    'A Pip-Boy 3000 companion app for managing your character stats and inventory.',
                start_url: '/',
                scope: '/',
                display: 'standalone',
                orientation: 'portrait',
                background_color: '#000000',
                // Override the plugin default; JSON serialization omits undefined fields.
                theme_color: undefined,
                icons: [
                    {
                        src: 'img/icons/192x192.png',
                        sizes: '192x192',
                        type: 'image/png',
                        purpose: 'any',
                    },
                    {
                        src: 'img/icons/512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'any',
                    },
                ],
                screenshots: [
                    {
                        src: 'docs/boot_screen.png',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Boot Screen',
                    },
                    {
                        src: 'docs/stat_tab.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Stats Tab - SPECIAL and Damage Resistant',
                    },
                    {
                        src: 'docs/stat_tab2.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Stats Tab - Skills',
                    },
                    {
                        src: 'docs/inv_tab_weapons.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Inventory Tab - Weapons',
                    },
                    {
                        src: 'docs/inv_tab_apparel.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Inventory Tab - Apparel',
                    },
                    {
                        src: 'docs/data_tab.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Data Tab - Character Info',
                    },
                    {
                        src: 'docs/data_tab2.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Data Tab - Traits and Perks',
                    },
                    {
                        src: 'docs/map_tab.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Map Tab',
                    },
                    {
                        src: 'docs/settings_tab.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Settings Tab',
                    },
                    {
                        src: 'docs/new_vegas_theme.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'New Vegas Theme',
                    },
                    {
                        src: 'docs/old_world_blues_theme.jpg',
                        sizes: '1080x1920',
                        type: 'image/jpeg',
                        label: 'Old World Blues Theme',
                    },
                ],
            } satisfies Omit<Partial<ManifestOptions>, 'theme_color'> & {
                theme_color: undefined;
            } as Omit<Partial<ManifestOptions>, 'theme_color'>,
            devOptions: {
                enabled: true, // Enable service worker in development to test PWA features
                type: 'module',
            },
        }),
    ],
});
