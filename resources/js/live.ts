import type { VisitOptions } from '@inertiajs/core';
import type { echo } from '@inertiajs/react/echo';

// A live reload marks as read what it brings, so a hidden tab must not reload: what arrives there
// stays unread until the Usuario looks at it again. Declared because a default can change.
export const liveOptions = { pauseWhenHidden: true } satisfies Parameters<typeof echo>[0];

// Inertia does not name its live reloads. Among the app's requests, only they are async, keep the
// errors and bring Mensajes or a Hilo; a test pins this against the installed version.
export function isLiveReload(visit: Pick<VisitOptions, 'async' | 'preserveErrors' | 'only'>) {
    const { async, preserveErrors, only = [] } = visit;

    return !!async && !!preserveErrors && (only.includes('messages') || only.includes('thread'));
}
