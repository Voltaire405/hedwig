import { useEffect } from 'react';

import { lightAction, textAction } from '@/components/actions';
import { minutesAndSeconds } from '@/components/duration';
import { MicrophoneIcon, StopIcon } from '@/components/icons';
import type { VoiceNote } from '@/components/useOutbox';
import { useVoiceRecorder } from '@/components/useVoiceRecorder';
import { VoiceNotePlayer } from '@/components/VoiceNotePlayer';

export function VoiceRecorder({
    onSend,
    onRecordingChange,
}: {
    onSend: (note: VoiceNote) => void;
    onRecordingChange?: (recording: boolean) => void;
}) {
    const { recording, microphone, start, stop, cancel, discard } = useVoiceRecorder();
    const isRecording = recording.status === 'recording';

    useEffect(() => {
        if (!isRecording) {
            return;
        }
        onRecordingChange?.(true);

        return () => onRecordingChange?.(false);
    }, [isRecording, onRecordingChange]);

    if (isRecording) {
        return (
            <div className="flex flex-1 items-center gap-2 text-sm">
                <span aria-hidden className="size-2 animate-pulse rounded-full bg-red-600" />
                <span role="timer" aria-label="Tiempo grabado" className="tabular-nums">
                    {minutesAndSeconds(recording.elapsedMs)}
                </span>
                <button
                    type="button"
                    onClick={cancel}
                    aria-label="Cancelar la grabación"
                    className={`${textAction} ${lightAction}`}
                >
                    Cancelar
                </button>
                <button
                    type="button"
                    onClick={stop}
                    aria-label="Detener la grabación"
                    title="Detener"
                    className="rounded-md p-1.5 text-red-700 hover:bg-red-50"
                >
                    <StopIcon />
                </button>
            </div>
        );
    }

    if (recording.status === 'recorded') {
        return (
            <div className="flex flex-1 flex-wrap items-center gap-2">
                <VoiceNotePlayer src={recording.url} durationMs={recording.note.durationMs} />
                <button
                    type="button"
                    onClick={discard}
                    aria-label="Descartar la nota de audio"
                    className={`${textAction} ${lightAction}`}
                >
                    Descartar
                </button>
                <button
                    type="button"
                    onClick={() => {
                        onSend(recording.note);
                        discard();
                    }}
                    aria-label="Enviar la nota de audio"
                    className={`${textAction} bg-brand-700 text-white hover:bg-brand-800`}
                >
                    Enviar
                </button>
            </div>
        );
    }

    if (microphone === 'unsupported') {
        return null;
    }

    return (
        <div className="flex items-center gap-2">
            {microphone === 'blocked' && (
                <span role="status" className="text-xs text-zinc-700">
                    El micrófono de Hedwig está bloqueado. Habilítalo desde la configuración de tu navegador para este
                    sitio.
                </span>
            )}
            {microphone === 'unavailable' && (
                <span role="status" className="text-xs text-zinc-700">
                    No se pudo usar el micrófono. Puede que otra aplicación lo esté usando; inténtalo de nuevo.
                </span>
            )}
            <button
                type="button"
                onClick={() => void start()}
                aria-label="Grabar una nota de audio"
                title="Grabar una nota de audio"
                className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100"
            >
                <MicrophoneIcon />
            </button>
        </div>
    );
}
