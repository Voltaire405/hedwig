import { useCallback, useEffect, useRef, useState } from 'react';

import type { VoiceNote } from '@/components/useOutbox';

export const MAX_VOICE_NOTE_MS = 15 * 60 * 1000;

const TICK_MS = 250;

export type Recording =
    | { status: 'idle' }
    | { status: 'recording'; elapsedMs: number }
    | { status: 'recorded'; note: VoiceNote; url: string };

// `unsupported` also covers a browser or equipment that cannot record, and stays until the page mounts:
// the server render has no browser to ask.
export type Microphone = 'ready' | 'blocked' | 'unsupported';

type Session = {
    recorder: MediaRecorder;
    stream: MediaStream;
    startedAt: number;
    durationMs: number | null;
    cancelled: boolean;
    tick?: ReturnType<typeof setInterval>;
    limit?: ReturnType<typeof setTimeout>;
};

function clearTick(session: Session) {
    clearInterval(session.tick);
}

function clearLimit(session: Session) {
    clearTimeout(session.limit);
}

// The duration comes from the clock rather than from the recording, which Chrome saves without one.
function endClock(session: Session) {
    session.durationMs ??= Math.min(Date.now() - session.startedAt, MAX_VOICE_NOTE_MS);
    clearTick(session);
    clearLimit(session);
}

function canRecord() {
    return typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
}

// Dismissing the browser's prompt also rejects with NotAllowedError, but leaves the permission undecided.
async function isDenied() {
    try {
        return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'denied';
    } catch {
        return true;
    }
}

export function useVoiceRecorder() {
    const [recording, setRecording] = useState<Recording>({ status: 'idle' });
    const [microphone, setMicrophone] = useState<Microphone>('unsupported');
    const session = useRef<Session | null>(null);
    const starting = useRef(false);
    const mounted = useRef(true);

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
        } catch (error) {
            if (error instanceof DOMException && error.name === 'NotFoundError') {
                setMicrophone('unsupported');
            } else if (error instanceof DOMException && error.name === 'NotAllowedError' && (await isDenied())) {
                setMicrophone('blocked');
            }
            return;
        } finally {
            starting.current = false;
        }
        setMicrophone('ready');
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
        };
        session.current = current;
        recorder.ondataavailable = (event) => chunks.push(event.data);
        // Also when the browser ends the recording itself, such as when the microphone is unplugged.
        recorder.onstop = () => {
            endClock(current);
            stream.getTracks().forEach((track) => track.stop());
            session.current = null;
            if (current.cancelled) {
                setRecording({ status: 'idle' });
                return;
            }
            const blob = new Blob(chunks, { type: recorder.mimeType });
            setRecording({
                status: 'recorded',
                note: { blob, durationMs: current.durationMs ?? 0 },
                url: URL.createObjectURL(blob),
            });
        };
        recorder.start();
        setRecording({ status: 'recording', elapsedMs: 0 });
        current.tick = setInterval(
            () => setRecording({ status: 'recording', elapsedMs: Date.now() - current.startedAt }),
            TICK_MS,
        );
        current.limit = setTimeout(stop, MAX_VOICE_NOTE_MS);
    }, [stop]);

    const discard = useCallback(() => setRecording({ status: 'idle' }), []);

    // Discarding the Nota de audio, or leaving, frees what the browser keeps for its preview.
    useEffect(() => {
        if (recording.status !== 'recorded') {
            return;
        }
        const { url } = recording;

        return () => URL.revokeObjectURL(url);
    }, [recording]);

    useEffect(() => {
        setMicrophone(canRecord() ? 'ready' : 'unsupported');
    }, []);

    // The user can unblock the microphone from the browser's own controls, outside this page.
    useEffect(() => {
        if (microphone !== 'blocked') {
            return;
        }
        let status: PermissionStatus | undefined;
        const refresh = () => status?.state !== 'denied' && setMicrophone('ready');
        void navigator.permissions
            ?.query({ name: 'microphone' as PermissionName })
            .then((result) => {
                status = result;
                status.addEventListener('change', refresh);
            })
            .catch(() => {});

        return () => status?.removeEventListener('change', refresh);
    }, [microphone]);

    // Leaving the Conversación or the Hilo throws away whatever was not sent.
    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;
            cancel();
        };
    }, [cancel]);

    return { recording, microphone, start, stop, cancel, discard };
}
