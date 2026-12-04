import { router } from '@inertiajs/react';
import { Fragment, useEffect, useState, type ComponentProps } from 'react';

import { MessageItem, type Message } from '@/components/MessageItem';

type Props = {
    messages: Message[];
    firstUnreadId: number | null;
    firstUnreadProp: 'first_unread_message_id' | 'thread.first_unread_reply_id';
    viewerId: number;
    itemProps?: (message: Message) => Pick<ComponentProps<typeof MessageItem>, 'onReply' | 'children'>;
};

export function MessagesWithUnread({ messages, firstUnreadId, firstUnreadProp, viewerId, itemProps }: Props) {
    // Fixed on mount: whatever arrives while this stays open is on screen, so it is read already.
    // A range of ids rather than a list also covers older ones that are loaded later.
    const [unread] = useState(() => ({ first: firstUnreadId, last: messages.at(-1)?.id ?? 0 }));

    // History keeps the page's props, so going back would otherwise mark them again after leaving.
    // Any later reload can bring an id back, hence on every change and not only on mount.
    useEffect(() => {
        if (firstUnreadId !== null) {
            router.replaceProp(firstUnreadProp, null);
        }
    }, [firstUnreadId]);

    const isUnread = ({ id, sender }: Message) =>
        unread.first !== null && id >= unread.first && id <= unread.last && sender.id !== viewerId;

    return messages.map((message) => (
        <Fragment key={message.id}>
            {message.id === unread.first && (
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
