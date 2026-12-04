import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useRef, useState } from 'react';

const SILENCE_MS = 5000;
// Below the silence window, so a participant still typing never flickers off on the other side.
const REPEAT_MS = 2000;
// The sender announces when it stops; this only clears the indicator if that announcement never
// arrives, such as when the other tab closes mid-sentence.
const STALE_MS = SILENCE_MS + REPEAT_MS;

type Signal = 'typing' | 'recording';

// `thread` names the Hilo being written in, or null for the Conversación itself.
type Whisper = { user_id: number; thread: number | null } & Partial<Record<Signal, boolean>>;

type Channel = ReturnType<typeof useEcho>['channel'];

type Options = { conversationId: number; me: number; other: number; threadId?: number; lastIncomingMessageId?: number };

// The sender's own other tabs are on the channel too, so only the other participant counts.
function useSignalFromOther(channel: Channel, enabled: boolean, other: number, thread: number | null, signal: Signal) {
    const [active, setActive] = useState(false);
    const stale = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => {
        const subscription = enabled ? channel() : null;
        const listener = (whisper: Whisper) => {
            if (whisper.user_id !== other || whisper.thread !== thread) {
                return;
            }
            const on = whisper[signal] ?? false;
            clearTimeout(stale.current);
            setActive(on);
            if (on) {
                stale.current = setTimeout(() => setActive(false), STALE_MS);
            }
        };
        subscription?.listenForWhisper(signal, listener);

        return () => {
            subscription?.stopListeningForWhisper(signal, listener);
            clearTimeout(stale.current);
        };
    }, [channel, enabled, other, thread, signal]);

    const clear = useCallback(() => {
        clearTimeout(stale.current);
        setActive(false);
    }, []);

    return [active, clear] as const;
}

export function useTypingIndicator({ conversationId, me, other, threadId, lastIncomingMessageId }: Options) {
    const enabled = me !== other;
    const thread = threadId ?? null;
    const repeatRecording = useRef<ReturnType<typeof setInterval>>(undefined);
    const stopRecordingRef = useRef<() => void>(undefined);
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
            stopRecordingRef.current?.();
        },
        [],
    );
    const { channel } = useEcho(`conversations.${conversationId}`);
    const [otherIsTyping, clearTyping] = useSignalFromOther(channel, enabled, other, thread, 'typing');
    // The announcements repeat while the recording lasts, so a Hilo opened midway shows it too.
    const [otherIsRecording] = useSignalFromOther(channel, enabled, other, thread, 'recording');

    useEffect(() => clearTyping(), [clearTyping, lastIncomingMessageId]);

    const whisper = useCallback(
        (signal: Signal, on: boolean) => {
            if (enabled) {
                channel()?.whisper(signal, { [signal]: on, user_id: me, thread } satisfies Whisper);
            }
        },
        [channel, enabled, me, thread],
    );

    const stopTyping = useCallback(() => {
        clearTimeout(silence.current);
        lastSent.current = 0;
        whisper('typing', false);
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
                whisper('typing', true);
            }
        },
        [stopTyping, whisper],
    );

    const onRecordingChange = useCallback(
        (recording: boolean) => {
            // Stopping twice, as when the recorder and the page both clean up, must not whisper on a channel already left.
            if (!recording && repeatRecording.current === undefined) {
                return;
            }
            clearInterval(repeatRecording.current);
            repeatRecording.current = undefined;
            whisper('recording', recording);
            if (recording) {
                repeatRecording.current = setInterval(() => whisper('recording', true), REPEAT_MS);
            }
        },
        [whisper],
    );

    stopRecordingRef.current = () => onRecordingChange(false);

    return {
        otherIsTyping: enabled && otherIsTyping,
        otherIsRecording: enabled && otherIsRecording,
        onDraftChange,
        onSend: stopTyping,
        onRecordingChange,
    };
}
