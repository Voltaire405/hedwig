import { router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

import { isLiveReload } from '@/live';

const CONVERSATION_READ = 'X-Conversation-Read-Up-To';
const THREAD_READ = 'X-Thread-Read-Up-To';

// A live reload names no Mensaje, because the page learns of it from that very response.
const EVERYTHING = String(Number.MAX_SAFE_INTEGER);

// The `md` breakpoint, from which the Hilo sits beside the Conversación instead of covering it.
export const sideBySide = () => window.matchMedia('(min-width: 768px)');

type Shown = {
    conversationId: number;
    threadId?: number;
    lastMessageId?: number;
    lastReplyId?: number;
    leftUnread: { messages: boolean; replies: boolean };
};

// The server marks as read only what a page says it shows: a request that opens a Conversación may
// be abandoned before anything is on screen, and the server would complete it all the same.
export function useReadConfirmation(shown: Shown) {
    const latest = useRef(shown);
    latest.current = shown;
    const { threadId, lastMessageId, lastReplyId, leftUnread } = shown;

    useEffect(
        () =>
            router.on('before', ({ detail: { visit } }) => {
                if (isLiveReload(visit) && isInView(visit.url, latest.current)) {
                    // Inertia leaves out of a live reload a prop another request is already fetching.
                    const brought = (prop: string) => (visit.only.includes(prop) ? EVERYTHING : undefined);
                    Object.assign(visit.headers, readHeaders(latest.current, brought('messages'), brought('thread')));
                }
            }),
        [],
    );

    useEffect(() => {
        const confirm = () => {
            const headers = readHeaders(
                latest.current,
                leftUnread.messages ? lastMessageId?.toString() : undefined,
                leftUnread.replies ? lastReplyId?.toString() : undefined,
            );
            if (isInView(new URL(window.location.href), latest.current) && Object.keys(headers).length > 0) {
                router.reload({ only: ['conversations'], headers });
            }
        };
        const screen = sideBySide();
        confirm();
        document.addEventListener('visibilitychange', confirm);
        screen.addEventListener('change', confirm);

        return () => {
            document.removeEventListener('visibilitychange', confirm);
            screen.removeEventListener('change', confirm);
        };
    }, [threadId, lastMessageId, lastReplyId, leftUnread.messages, leftUnread.replies]);
}

// While a navigation is in flight the address already names where it goes, not what is on screen.
function isInView(url: URL, { conversationId, threadId }: Shown) {
    return (
        !document.hidden &&
        url.pathname === `/conversations/${conversationId}` &&
        url.searchParams.get('thread') === (threadId?.toString() ?? null)
    );
}

function readHeaders({ threadId }: Shown, message?: string, reply?: string) {
    const covered = threadId !== undefined && !sideBySide().matches;

    return {
        ...(message && !covered && { [CONVERSATION_READ]: message }),
        ...(reply && threadId !== undefined && { [THREAD_READ]: reply }),
    };
}
