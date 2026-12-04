import { router, usePage } from '@inertiajs/react';
import { Fragment, useEffect, useState, type ComponentProps } from 'react';

import { MessageItem, type Message } from '@/components/MessageItem';
import type { MessageSent } from '@/components/useMessageNotices';

type Props = {
    messages: Message[];
    firstUnreadId: number | null;
    viewerId: number;
    conversationId: number;
    threadId?: number;
    isCovered?: () => boolean;
    itemProps?: (message: Message) => Pick<ComponentProps<typeof MessageItem>, 'onReply' | 'children'>;
};

// Ranges of ids rather than lists, so they also cover older ones that are loaded later, and several
// because what arrived in view between two absences is read already.
type Mark = {
    line: number | null;
    unread: [first: number, last: number][];
    unseen: { afterId: number; count: number } | null;
};

// Going back from a Hilo remounts the Conversación with its mark already dropped from history, so
// the one on screen is also held here until the Usuario goes to another page.
let onScreen: { path: string; mark: Mark } | null = null;
let watchingNavigation = false;

const pathOf = (url: string) => url.split('?')[0];

function holdUntilLeaving(path: string, mark: Mark) {
    onScreen = { path, mark };
    // Subscribed on first use because there is no document to listen on while rendering on the server.
    if (!watchingNavigation) {
        watchingNavigation = true;
        router.on('navigate', (event) => {
            if (pathOf(event.detail.page.url) !== onScreen?.path) {
                onScreen = null;
            }
        });
    }
}

function markOnOpening(firstUnreadId: number | null, lastId: number): Mark {
    return {
        line: firstUnreadId,
        unread: firstUnreadId === null ? [] : [[firstUnreadId, lastId]],
        unseen: null,
    };
}

// Marks only as many as arrived out of sight, because they may reach the list one at a time and
// together with later ones that did arrive in view.
function markUnseen(mark: Mark, messages: Message[], viewerId: number): Mark {
    const { unseen } = mark;
    if (!unseen) {
        return mark;
    }
    const arrived = messages
        .filter(({ id, sender }) => id > unseen.afterId && sender.id !== viewerId)
        .slice(0, unseen.count);
    if (arrived.length === 0) {
        return mark;
    }
    const [first, last] = [arrived[0].id, arrived[arrived.length - 1].id];
    const count = unseen.count - arrived.length;

    return {
        line: mark.line ?? first,
        unread: [...mark.unread, [first, last]],
        unseen: count > 0 ? { afterId: last, count } : null,
    };
}

export function MessagesWithUnread({
    messages,
    firstUnreadId,
    viewerId,
    conversationId,
    threadId,
    isCovered,
    itemProps,
}: Props) {
    const path = pathOf(usePage().url);
    const isConversation = threadId === undefined;
    const lastId = messages.at(-1)?.id ?? 0;
    const [mark, setMark] = useState<Mark>(() => {
        if (firstUnreadId === null && isConversation && onScreen?.path === path) {
            return onScreen.mark;
        }

        return markOnOpening(firstUnreadId, lastId);
    });
    const outOfSight = () => document.visibilityState === 'hidden' || !!isCovered?.();

    useEffect(() =>
        router.on('live', (event) => {
            const arrival = event.detail.payload as MessageSent;
            const forThisList = arrival.conversation_id === conversationId && arrival.thread?.parent_id === threadId;
            if (forThisList && arrival.sender_id !== viewerId && outOfSight()) {
                setMark((current) => ({
                    ...current,
                    unseen: { afterId: current.unseen?.afterId ?? lastId, count: (current.unseen?.count ?? 0) + 1 },
                }));
            }
        }),
    );

    // On every render, because coming back shows up as the reload landing or the cover going away.
    useEffect(() => {
        const next = outOfSight() ? mark : markUnseen(mark, messages, viewerId);
        if (next !== mark) {
            setMark(next);
        }
    });

    useEffect(() => {
        if (isConversation && (mark.line !== null || mark.unseen !== null)) {
            holdUntilLeaving(path, mark);
        }
    }, [mark]);

    // History keeps the page's props, so going back would otherwise mark them again after leaving.
    // Any later reload can bring an id back, hence on every change and not only on mount.
    useEffect(() => {
        if (firstUnreadId !== null) {
            router.replaceProp(isConversation ? 'first_unread_message_id' : 'thread.first_unread_reply_id', null);
        }
    }, [firstUnreadId]);

    const isUnread = ({ id, sender }: Message) =>
        sender.id !== viewerId && mark.unread.some(([first, last]) => id >= first && id <= last);

    return messages.map((message) => (
        <Fragment key={message.id}>
            {message.id === mark.line && (
                <li className="flex items-center gap-2 text-xs font-semibold text-brand-600">
                    <span className="h-px flex-1 bg-brand-300" />
                    Nuevo
                    <span className="h-px flex-1 bg-brand-300" />
                </li>
            )}
            <MessageItem message={message} unread={isUnread(message)} {...itemProps?.(message)} />
        </Fragment>
    ));
}
