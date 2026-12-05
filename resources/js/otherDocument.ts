import { forgetHeldMark } from './components/heldMark';
import { isConversationPath, cancelPendingAndVisitAgain } from './popstate';

// Coming back from another document fires no `popstate`. A document the browser kept returns as it
// was left, so asking for the Conversación again is what shows what arrived since.
export function reopenOnPageshow(event: PageTransitionEvent) {
    if (event.persisted && isConversationPath(window.location.pathname)) {
        // Leaving by loading another document told Inertia nothing, so the line from before would
        // still be put back on the page about to mount.
        forgetHeldMark();
        cancelPendingAndVisitAgain();
    }
}

// A document loaded again by going back brings the page the server just sent, which is the one that
// marks the Conversación read. Without its history entry Inertia shows that page and not the old one.
export function dropRestoredHistory() {
    const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (navigation?.type === 'back_forward' && isConversationPath(window.location.pathname)) {
        window.history.replaceState(null, '');
    }
}
