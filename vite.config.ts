import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig({
    lint: {
        ignorePatterns: ['public/**', 'bootstrap/ssr/**', 'storage/**', 'target/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: '@laravel/echo-react',
                            importNames: ['useEcho'],
                            message:
                                "Inertia live props already listen on the user's channel, and useEcho leaves the whole channel on unmount, silencing them. React to the same event with router.on('live', ...).",
                        },
                    ],
                },
            ],
        },
        overrides: [
            {
                // Whispers on the Conversación channel, which no live prop listens on.
                files: ['resources/js/components/useTypingIndicator.ts'],
                rules: { 'no-restricted-imports': 'off' },
            },
        ],
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        // Claude Code rewrites its local settings in its own format.
        ignorePatterns: ['**/*.md', 'resources/views/**', '.claude/settings.local.json'],
    },
    plugins: lazyPlugins(() => [
        laravel({
            input: 'resources/js/app.tsx',
            refresh: ['resources/views/**'],
            // The Rust server uses HTTP by default.
            detectTls: false,
        }),
        inertia(),
        react(),
        tailwindcss(),
    ]),
    test: {
        environment: 'jsdom',
        include: ['resources/js/**/*.test.{ts,tsx}'],
    },
    server: {
        host: 'localhost',
        // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
});
