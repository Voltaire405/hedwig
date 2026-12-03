import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useRef, useState } from 'react';

const SILENCE_MS = 5000;
// Below the silence window, so a participant still typing never flickers off on the other side.
const REPEAT_MS = 2000;
// The sender announces when it stops; this only clears the indicator if that announcement never
// arrives, such as when the other tab closes mid-sentence.
const STALE_MS = SILENCE_MS + REPEAT_MS;

// `thread` names the Hilo being written in, or null for the Conversación itself.
type Typing = { typing: boolean; user_id: number; thread: number | null };

type Options = { conversationId: number; me: number; other: number; threadId?: number; lastIncomingMessageId?: number };

export function useTypingIndicator({ conversationId, me, other, threadId, lastIncomingMessageId }: Options) {
    const enabled = me !== other;
    const thread = threadId ?? null;
    const [otherIsTyping, setOtherIsTyping] = useState(false);
    const stale = useRef<ReturnType<typeof setTimeout>>(undefined);
    const silence = useRef<ReturnType<typeof setTimeout>>(undefined);
    const lastSent = useRef(0);
    const stopTypingRef = useRef<() => void>(undefined);

    // Closing the Hilo or leaving mid-sentence must clear the indicator now, not when it goes stale
    // on the other side. Keep this above useEcho: cleanups run in order, and whispering after
    // useEcho has left the channel throws and takes the whole page down.
    useEffect(
        () => () => {
            if (lastSent.current > 0) {
                stopTypingRef.current?.();
            }
            clearTimeout(silence.current);
        },
        [],
    );
    const { channel } = useEcho(`conversations.${conversationId}`);

    useEffect(() => {
        const subscription = enabled ? channel() : null;
        // The sender's own other tabs are on the channel too, so only the other participant counts.
        const listener = (signal: Typing) => {
            const { typing, user_id } = signal;
            if (user_id !== other || signal.thread !== thread) {
                return;
            }
            clearTimeout(stale.current);
            setOtherIsTyping(typing);
            if (typing) {
                stale.current = setTimeout(() => setOtherIsTyping(false), STALE_MS);
            }
        };
        subscription?.listenForWhisper('typing', listener);

        return () => {
            subscription?.stopListeningForWhisper('typing', listener);
            clearTimeout(stale.current);
        };
    }, [channel, enabled, other, thread]);

    useEffect(() => {
        clearTimeout(stale.current);
        setOtherIsTyping(false);
    }, [lastIncomingMessageId]);

    const whisper = useCallback(
        (typing: boolean) => {
            if (enabled) {
                channel()?.whisper('typing', { typing, user_id: me, thread } satisfies Typing);
            }
        },
        [channel, enabled, me, thread],
    );

    const stopTyping = useCallback(() => {
        clearTimeout(silence.current);
        lastSent.current = 0;
        whisper(false);
    }, [whisper]);

    stopTypingRef.current = stopTyping;

    const onDraftChange = useCallback(
        (text: string) => {
            if (text.trim() === '') {
                stopTyping();
                return;
            }
            clearTimeout(silence.current);
            silence.current = setTimeout(stopTyping, SILENCE_MS);
            if (Date.now() - lastSent.current >= REPEAT_MS) {
                lastSent.current = Date.now();
                whisper(true);
            }
        },
        [stopTyping, whisper],
    );

    return { otherIsTyping: enabled && otherIsTyping, onDraftChange, onSend: stopTyping };
}
