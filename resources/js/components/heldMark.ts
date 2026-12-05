import { router } from '@inertiajs/react';

// The opening mark is a range, so it also covers older ids that are loaded later. What arrives
// afterwards is listed one by one, because what arrived in view in between is read already.
export type Mark = {
    opening: [first: number, last: number] | null;
    arrived: number[];
};

// Going back from a Hilo remounts the Conversación with its mark already dropped from history, so
// the one on screen is also held here until the Usuario goes to another page.
let held: { path: string; mark: Mark } | null = null;
let watchingNavigation = false;

export const pathOf = (url: string) => url.split('?')[0];

export const heldMarkOn = (path: string) => (held?.path === path ? held.mark : null);

export function forgetHeldMark() {
    held = null;
}

function forgetIfElsewhere(url: string) {
    if (pathOf(url) !== held?.path) {
        forgetHeldMark();
    }
}

export function holdUntilLeaving(path: string, mark: Mark) {
    held = { path, mark };
    // Subscribed on first use because there is no document to listen on while rendering on the server.
    if (!watchingNavigation) {
        watchingNavigation = true;
        // Only `success` tells of a visit that replaces the history entry, and only `navigate` of a
        // page restored from history.
        router.on('navigate', (event) => forgetIfElsewhere(event.detail.page.url));
        router.on('success', (event) => forgetIfElsewhere(event.detail.page.url));
    }
}
