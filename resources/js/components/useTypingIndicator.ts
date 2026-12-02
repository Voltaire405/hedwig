import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useRef, useState } from 'react';

const SILENCE_MS = 5000;
// Below the silence window, so a participant still typing never flickers off on the other side.
const REPEAT_MS = 2000;
// The sender announces when it stops; this only clears the indicator if that announcement never
// arrives, such as when the other tab closes mid-sentence.
const STALE_MS = SILENCE_MS + REPEAT_MS;

type Typing = { typing: boolean; user_id: number };

export function useTypingIndicator(conversationId: number, me: number, other: number, lastIncomingMessageId?: number) {
    const enabled = me !== other;
    const { channel } = useEcho(`conversations.${conversationId}`);
    const [otherIsTyping, setOtherIsTyping] = useState(false);
    const stale = useRef<ReturnType<typeof setTimeout>>(undefined);
    const silence = useRef<ReturnType<typeof setTimeout>>(undefined);
    const lastSent = useRef(0);

    useEffect(() => {
        const subscription = enabled ? channel() : null;
        // The sender's own other tabs are on the channel too, so only the other participant counts.
        const listener = ({ typing, user_id }: Typing) => {
            if (user_id !== other) {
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
    }, [channel, enabled, other]);

    useEffect(() => {
        clearTimeout(stale.current);
        setOtherIsTyping(false);
    }, [lastIncomingMessageId]);

    const whisper = useCallback(
        (typing: boolean) => {
            if (enabled) {
                channel()?.whisper('typing', { typing, user_id: me } satisfies Typing);
            }
        },
        [channel, enabled, me],
    );

    const stopTyping = useCallback(() => {
        clearTimeout(silence.current);
        lastSent.current = 0;
        whisper(false);
    }, [whisper]);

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

    useEffect(() => () => clearTimeout(silence.current), []);

    return { otherIsTyping: enabled && otherIsTyping, onDraftChange, onSend: stopTyping };
}
