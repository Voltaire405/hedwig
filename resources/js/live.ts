import type { echo } from '@inertiajs/react/echo';

// A reload marks as read what the page shows, so a hidden tab must not reload: what arrives there
// stays unread until the Usuario looks at it again. Declared because a default can change.
export const liveOptions = { pauseWhenHidden: true } satisfies Parameters<typeof echo>[0];
