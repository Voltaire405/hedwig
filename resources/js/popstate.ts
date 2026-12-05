import { router } from '@inertiajs/react';

export const isConversationPath = (path: string) => /^\/conversations\/\d+$/.test(path);

let pathOnScreen: string | null = null;

export function trackConversationOnScreen(path: string) {
    pathOnScreen = path;

    return () => {
        pathOnScreen = null;
    };
}

export const isConversationOnScreen = (path: string) => path === pathOnScreen;

export function cancelPendingAndVisitAgain() {
    const { pathname, search } = window.location;
    router.cancelAll({ prefetch: false });
    router.visit(pathname + search, { replace: true });
}

// A page vetoes the navigation by preventing `hedwig:popstate`.
export function interceptPopstate(event: Event) {
    if (!document.dispatchEvent(new Event('hedwig:popstate', { cancelable: true }))) {
        event.stopImmediatePropagation();
        return;
    }

    // Inertia would restore a Conversación as it was left. Asking for it again is what shows what
    // arrived since and marks it read.
    const { pathname } = window.location;
    if (isConversationPath(pathname) && !isConversationOnScreen(pathname)) {
        event.stopImmediatePropagation();
        // Stopping Inertia's restore also skips its cancelling, and a response still in flight would
        // land on the history entry of the destination.
        cancelPendingAndVisitAgain();
    }
}
