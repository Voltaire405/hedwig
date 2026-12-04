import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';

import type { ThreadActivity } from '@/components/MessageItem';
import { threadHref } from '@/components/threadHref';

export type MessageSent = {
    conversation_id: number;
    message_id: number;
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
                    // A fresh page would drop the draft and the older Mensajes of the one already open.
                    const staying = window.location.pathname === threadHref(message.conversation_id);
                    router.visit(threadHref(message.conversation_id, message.thread?.parent_id), {
                        preserveState: staying,
                        preserveScroll: staying,
                    });
                    notice.close();
                };
            }),
        [me],
    );
}
