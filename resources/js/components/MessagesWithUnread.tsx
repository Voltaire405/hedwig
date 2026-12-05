import { router, usePage } from '@inertiajs/react';
import { Fragment, useEffect, useRef, useState, type ComponentProps } from 'react';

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

// The opening mark is a range, so it also covers older ids that are loaded later. What arrives
// afterwards is listed one by one, because what arrived in view in between is read already.
type Mark = {
    opening: [first: number, last: number] | null;
    arrived: number[];
};

// Going back from a Hilo remounts the Conversación with its mark already dropped from history, so
// the one on screen is also held here until the Usuario goes to another page.
let onScreen: { path: string; mark: Mark } | null = null;
let watchingNavigation = false;

const pathOf = (url: string) => url.split('?')[0];

function forgetIfElsewhere(url: string) {
    if (pathOf(url) !== onScreen?.path) {
        onScreen = null;
    }
}

function holdUntilLeaving(path: string, mark: Mark) {
    onScreen = { path, mark };
    // Subscribed on first use because there is no document to listen on while rendering on the server.
    if (!watchingNavigation) {
        watchingNavigation = true;
        // Only `success` tells of a visit that replaces the history entry, and only `navigate` of a
        // page restored from history.
        router.on('navigate', (event) => forgetIfElsewhere(event.detail.page.url));
        router.on('success', (event) => forgetIfElsewhere(event.detail.page.url));
    }
}

function markOnOpening(firstUnreadId: number | null, messages: Message[]): Mark {
    const lastId = messages.at(-1)?.id ?? 0;

    return { opening: firstUnreadId === null ? null : [firstUnreadId, lastId], arrived: [] };
}

const isEmpty = ({ opening, arrived }: Mark) => opening === null && arrived.length === 0;

// The earliest that arrived may never be on screen, because a reload brings only the latest batch.
function lineOf({ opening, arrived }: Mark, messages: Message[]): number | null {
    if (opening) {
        return opening[0];
    }

    return messages.find(({ id }) => arrived.includes(id))?.id ?? null;
}

function addArrived(mark: Mark, ids: number[]): Mark {
    const added = ids.filter((id) => !mark.arrived.includes(id));

    return added.length > 0 ? { ...mark, arrived: [...mark.arrived, ...added] } : mark;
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
    const [mark, setMark] = useState<Mark>(() => {
        if (firstUnreadId === null && isConversation && onScreen?.path === path) {
            return onScreen.mark;
        }

        return markOnOpening(firstUnreadId, messages);
    });
    // Arriving in view is not enough: it counts as seen only if it shows up before the list goes
    // out of sight.
    const notShownYet = useRef(new Set<number>());
    // Being in the list is not enough either, because a reload also lands under a Hilo.
    const seen = useRef(new Set<number>());
    const outOfSight = () => document.visibilityState === 'hidden' || !!isCovered?.();

    const markNotShownYet = () => {
        if (notShownYet.current.size > 0) {
            const ids = [...notShownYet.current];
            notShownYet.current.clear();
            setMark((current) => addArrived(current, ids));
        }
    };

    useEffect(() =>
        router.on('live', (event) => {
            const arrival = event.detail.payload as MessageSent;
            const forThisList = arrival.conversation_id === conversationId && arrival.thread?.parent_id === threadId;
            // A retried send is announced again.
            const isNew = !seen.current.has(arrival.message_id);
            if (forThisList && arrival.sender_id !== viewerId && isNew) {
                notShownYet.current.add(arrival.message_id);
                if (outOfSight()) {
                    markNotShownYet();
                }
            }
        }),
    );

    // On every render, because a Hilo covering the list only shows up as one.
    useEffect(() => {
        if (outOfSight()) {
            markNotShownYet();
        } else {
            messages.forEach(({ id }) => {
                seen.current.add(id);
                notShownYet.current.delete(id);
            });
        }
    });

    useEffect(() => {
        const markIfHidden = () => {
            if (document.visibilityState === 'hidden') {
                markNotShownYet();
            }
        };
        document.addEventListener('visibilitychange', markIfHidden);

        return () => document.removeEventListener('visibilitychange', markIfHidden);
    }, []);

    useEffect(() => {
        if (isConversation && !isEmpty(mark)) {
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

    const line = lineOf(mark, messages);
    const isUnread = ({ id, sender }: Message) => {
        const unreadOnOpening = mark.opening !== null && id >= mark.opening[0] && id <= mark.opening[1];

        return sender.id !== viewerId && (unreadOnOpening || mark.arrived.includes(id));
    };

    return messages.map((message) => (
        <Fragment key={message.id}>
            {message.id === line && (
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
