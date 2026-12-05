import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import { echo } from '@inertiajs/react/echo';
import { configureEcho } from '@laravel/echo-react';

import { liveOptions } from './live';
import { dropRestoredHistory, reopenOnPageshow } from './otherDocument';
import { interceptPopstate } from './popstate';
import { reverbConnection } from './reverb';

// Before createInertiaApp: the popstate listener has to run ahead of Inertia's own, which would
// otherwise swap the page before it could be stopped, and Inertia reads history on its first render.
if (typeof window !== 'undefined') {
    window.addEventListener('popstate', interceptPopstate);
    window.addEventListener('pageshow', reopenOnPageshow);
    dropRestoredHistory();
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
