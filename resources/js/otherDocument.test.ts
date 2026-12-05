import { afterEach, describe, expect, it, vi } from 'vitest';

import { dropRestoredHistory, reopenOnPageshow } from './otherDocument';

const { cancelAll, visit } = vi.hoisted(() => ({ cancelAll: vi.fn(), visit: vi.fn() }));

vi.mock('@inertiajs/react', () => ({ router: { cancelAll, visit, on: vi.fn() } }));

afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
});

function showDocumentAt(address: string, { persisted }: { persisted: boolean }) {
    window.history.replaceState(null, '', address);
    reopenOnPageshow(new PageTransitionEvent('pageshow', { persisted }));
}

describe('going back from another document kept by the browser', () => {
    it.each(['/conversations/2', '/conversations/2?thread=9'])('HU-04 (9): asks for %s again', (address) => {
        showDocumentAt(address, { persisted: true });

        expect(visit).toHaveBeenCalledExactlyOnceWith(address, { replace: true });
        expect(cancelAll).toHaveBeenCalledBefore(visit);
    });

    it.each(['/', '/conversations', '/users/create', '/conversations/2/messages'])(
        'HU-04 (9): leaves %s as it was',
        (address) => {
            showDocumentAt(address, { persisted: true });

            expect(visit).not.toHaveBeenCalled();
            expect(cancelAll).not.toHaveBeenCalled();
        },
    );

    it('HU-04 (9): does not ask again for a Conversación whose document was just loaded', () => {
        showDocumentAt('/conversations/2', { persisted: false });

        expect(visit).not.toHaveBeenCalled();
    });
});

const historyEntry = { page: 'encrypted by Inertia' };

function loadDocumentAt(address: string, type: NavigationTimingType) {
    window.history.replaceState(historyEntry, '', address);
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type } as PerformanceNavigationTiming]);
    dropRestoredHistory();
}

describe('going back to a document the browser loads again', () => {
    it.each(['/conversations/2', '/conversations/2?thread=9'])(
        'HU-04 (9): drops what history kept of %s, so the page just sent is the one shown',
        (address) => {
            loadDocumentAt(address, 'back_forward');

            expect(window.history.state).toBeNull();
            expect(window.location.pathname + window.location.search).toBe(address);
            expect(visit).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['/conversations/2', 'navigate'],
        ['/conversations/2', 'reload'],
        ['/', 'back_forward'],
        ['/users/create', 'back_forward'],
    ] as const)('HU-04 (9): keeps the history of %s on a %s load', (address, type) => {
        loadDocumentAt(address, type);

        expect(window.history.state).toEqual(historyEntry);
    });
});
