import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';

import type { ThreadActivity } from '@/components/MessageItem';

export type MessageSent = {
    conversation_id: number;
    sender_id: number;
    sender_name: string;
    excerpt: string;
    thread?: ThreadActivity;
};

// Permission is read on every Mensaje, not once: the Usuario can grant it while Hedwig is open.
const canNotify = () => 'Notification' in window && Notification.permission === 'granted';

export function useMessageNotices() {
    const me = usePage().props.auth?.user?.id;

    useEffect(
        () =>
            router.on('live', (event) => {
                const message = event.detail.payload as MessageSent;
                if (message.sender_id === me || document.visibilityState !== 'hidden' || !canNotify()) {
                    return;
                }
                const notice = new Notification(message.sender_name, { body: message.excerpt });
                notice.onclick = () => {
                    window.focus();
                    const thread = message.thread ? `?thread=${message.thread.parent_id}` : '';
                    router.visit(`/conversations/${message.conversation_id}${thread}`);
                    notice.close();
                };
            }),
        [me],
    );
}
