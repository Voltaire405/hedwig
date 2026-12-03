import { useCallback, useEffect, useRef, useState } from 'react';

import type { VoiceNote } from '@/components/useOutbox';

export const MAX_VOICE_NOTE_MS = 15 * 60 * 1000;

const TICK_MS = 250;

export type Recording =
    | { status: 'idle' }
    | { status: 'recording'; elapsedMs: number }
    | { status: 'recorded'; note: VoiceNote; url: string };

type Session = {
    recorder: MediaRecorder;
    stream: MediaStream;
    startedAt: number;
    durationMs: number | null;
    cancelled: boolean;
    timers: ReturnType<typeof setTimeout>[];
};

// The duration comes from the clock rather than from the recording, which Chrome saves without one.
function endClock(session: Session) {
    session.durationMs ??= Math.min(Date.now() - session.startedAt, MAX_VOICE_NOTE_MS);
    session.timers.forEach(clearTimeout);
}

export function useVoiceRecorder() {
    const [recording, setRecording] = useState<Recording>({ status: 'idle' });
    const session = useRef<Session | null>(null);
    const starting = useRef(false);
    const mounted = useRef(true);
    const noteUrl = useRef<string | null>(null);

    const stop = useCallback(() => {
        const current = session.current;
        if (!current || current.durationMs !== null) {
            return;
        }
        endClock(current);
        current.recorder.stop();
    }, []);

    // Releases the microphone at once: nothing of a cancelled recording is kept.
    const cancel = useCallback(() => {
        const current = session.current;
        if (!current) {
            return;
        }
        current.cancelled = true;
        stop();
        current.stream.getTracks().forEach((track) => track.stop());
    }, [stop]);

    const start = useCallback(async () => {
        if (session.current || starting.current) {
            return;
        }
        starting.current = true;
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            // TODO: tell the Usuario that the microphone is blocked or missing (HU-11 (8, 9)).
            return;
        } finally {
            starting.current = false;
        }
        if (!mounted.current) {
            stream.getTracks().forEach((track) => track.stop());
            return;
        }
        // No `mimeType`: the Nota de audio keeps whatever format this browser records in.
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        const current: Session = {
            recorder,
            stream,
            startedAt: Date.now(),
            durationMs: null,
            cancelled: false,
            timers: [],
        };
        session.current = current;
        recorder.ondataavailable = (event) => chunks.push(event.data);
        // Also when the browser ends the recording itself, such as when the microphone is unplugged.
        recorder.onstop = () => {
            endClock(current);
            stream.getTracks().forEach((track) => track.stop());
            session.current = null;
            if (current.cancelled || !mounted.current) {
                setRecording({ status: 'idle' });
                return;
            }
            const blob = new Blob(chunks, { type: recorder.mimeType });
            noteUrl.current = URL.createObjectURL(blob);
            setRecording({
                status: 'recorded',
                note: { blob, durationMs: current.durationMs ?? 0 },
                url: noteUrl.current,
            });
        };
        recorder.start();
        setRecording({ status: 'recording', elapsedMs: 0 });
        current.timers.push(
            setInterval(
                () => setRecording({ status: 'recording', elapsedMs: Date.now() - current.startedAt }),
                TICK_MS,
            ),
            setTimeout(stop, MAX_VOICE_NOTE_MS),
        );
    }, [stop]);

    const discard = useCallback(() => {
        if (noteUrl.current) {
            URL.revokeObjectURL(noteUrl.current);
            noteUrl.current = null;
        }
        setRecording({ status: 'idle' });
    }, []);

    // Leaving the Conversación or the Hilo throws away whatever was not sent.
    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
            cancel();
            if (noteUrl.current) {
                URL.revokeObjectURL(noteUrl.current);
            }
        };
    }, [cancel]);

    return { recording, start, stop, cancel, discard };
}
