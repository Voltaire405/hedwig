import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { interceptPopstate, trackConversationOnScreen } from './popstate';

const { cancelAll, visit } = vi.hoisted(() => ({ cancelAll: vi.fn(), visit: vi.fn() }));

vi.mock('@inertiajs/react', () => ({ router: { cancelAll, visit } }));

const inertiaRestore = vi.fn();
let leave = () => {};

beforeAll(() => {
    window.addEventListener('popstate', interceptPopstate);
    window.addEventListener('popstate', inertiaRestore);
});

afterAll(() => {
    window.removeEventListener('popstate', interceptPopstate);
    window.removeEventListener('popstate', inertiaRestore);
});

afterEach(() => {
    leave();
    leave = () => {};
    vi.clearAllMocks();
});

function goBackTo(address: string) {
    window.history.pushState(null, '', address);
    window.dispatchEvent(new PopStateEvent('popstate'));
}

describe('going back with the browser', () => {
    it.each(['/conversations/2', '/conversations/2?thread=9'])(
        'HU-04 (9): asks for %s again instead of restoring it',
        (address) => {
            goBackTo(address);

            expect(visit).toHaveBeenCalledExactlyOnceWith(address, { replace: true });
            expect(inertiaRestore).not.toHaveBeenCalled();
        },
    );

    it('HU-04 (9): drops what the page being left was still waiting for before asking', () => {
        goBackTo('/conversations/2');

        expect(cancelAll).toHaveBeenCalledExactlyOnceWith({ prefetch: false });
        expect(cancelAll).toHaveBeenCalledBefore(visit);
    });

    it('HU-04 (9): asks again for a Conversación left for another one', () => {
        leave = trackConversationOnScreen('/conversations/3');

        goBackTo('/conversations/2');

        expect(visit).toHaveBeenCalledExactlyOnceWith('/conversations/2', { replace: true });
    });

    it.each(['/', '/conversations', '/users/create', '/conversations/2/messages'])(
        'HU-04 (9): restores %s',
        (address) => {
            goBackTo(address);

            expect(visit).not.toHaveBeenCalled();
            expect(inertiaRestore).toHaveBeenCalledOnce();
        },
    );

    it('HU-04 (9): restores the Conversación on screen, as when going back closes a Hilo', () => {
        leave = trackConversationOnScreen('/conversations/2');

        goBackTo('/conversations/2');

        expect(visit).not.toHaveBeenCalled();
        expect(inertiaRestore).toHaveBeenCalledOnce();
    });

    it('HU-04 (9): neither asks again nor restores when the page being left vetoes it', () => {
        const veto = (event: Event) => event.preventDefault();
        document.addEventListener('hedwig:popstate', veto);

        goBackTo('/conversations/2');
        document.removeEventListener('hedwig:popstate', veto);

        expect(visit).not.toHaveBeenCalled();
        expect(inertiaRestore).not.toHaveBeenCalled();
    });
});
