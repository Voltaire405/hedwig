import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import { echo } from '@inertiajs/react/echo';
import { configureEcho } from '@laravel/echo-react';

import { liveOptions } from './live';
import { reverbConnection } from './reverb';

// Registered before createInertiaApp so it runs ahead of Inertia's own popstate listener, which
// would otherwise swap the page before a guard could keep it. A page vetoes the swap by
// preventing `hedwig:popstate`.
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', (event) => {
        if (!document.dispatchEvent(new Event('hedwig:popstate', { cancelable: true }))) {
            event.stopImmediatePropagation();
        }
    });
}

configureEcho({
    broadcaster: 'reverb',
    namespace: false,
    ...(typeof document === 'undefined' ? {} : reverbConnection()),
});

void createInertiaApp({
    live: echo(liveOptions),
    serverHead: true,
    progress: {
        color: '#F53003',
    },
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
