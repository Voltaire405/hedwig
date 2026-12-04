import {
    useImperativeHandle,
    useRef,
    useState,
    type FormEvent,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
} from 'react';

import { admitFiles } from '@/components/admitFiles';
import { fileSize } from '@/components/fileSize';
import { CloseIcon, PaperclipIcon, PaperPlaneIcon } from '@/components/icons';
import type { VoiceNote } from '@/components/useOutbox';
import { useVoiceRecorder } from '@/components/useVoiceRecorder';
import { VoiceRecorder } from '@/components/VoiceRecorder';

const MAX_MESSAGE_LENGTH = 4000;

export type ComposerHandle = { restore: (body: string, error: string) => void; addFiles: (files: File[]) => void };

type Props = {
    id: string;
    label: string;
    placeholder: string;
    onSend: (body: string, files: File[]) => void;
    onSendVoiceNote: (note: VoiceNote) => void;
    onDraftChange?: (text: string) => void;
    onRecordingChange?: (recording: boolean) => void;
    onArrowUpWhenEmpty?: () => void;
    above?: ReactNode;
    autoFocus?: boolean;
    ref?: Ref<ComposerHandle>;
};

// Counted by code point, as the server's length rule does; the textarea's own `maxLength` counts
// UTF-16 units and would stop an emoji-heavy Mensaje short of the limit.
function fitToLimit(field: HTMLTextAreaElement) {
    // oxlint-disable-next-line typescript/no-misused-spread
    const characters = [...field.value];
    if (characters.length > MAX_MESSAGE_LENGTH) {
        field.value = characters.slice(0, MAX_MESSAGE_LENGTH).join('');
    }

    return Math.min(characters.length, MAX_MESSAGE_LENGTH);
}

function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        if (!event.repeat) {
            event.currentTarget.form?.requestSubmit();
        }
    }
}

export default function Composer({
    id,
    label,
    placeholder,
    onSend,
    onSendVoiceNote,
    onDraftChange,
    onRecordingChange,
    onArrowUpWhenEmpty,
    above,
    autoFocus,
    ref,
}: Props) {
    const field = useRef<HTMLTextAreaElement>(null);
    const [length, setLength] = useState(0);
    const [rejection, setRejection] = useState<string>();
    const [refusedFiles, setRefusedFiles] = useState<string>();
    const [files, setFiles] = useState<File[]>([]);
    const [hasText, setHasText] = useState(false);
    const recorder = useVoiceRecorder();
    const canSend = hasText || files.length > 0 || recorder.recording.status === 'recorded';

    const measureText = (textarea: HTMLTextAreaElement) => {
        setLength(fitToLimit(textarea));
        setHasText(textarea.value.trim() !== '');
    };

    const addFiles = (incoming: File[]) => {
        const admitted = admitFiles(files, incoming);
        setFiles(admitted.files);
        setRefusedFiles(admitted.notices.length > 0 ? admitted.notices.join(' ') : undefined);
        field.current?.focus();
    };

    useImperativeHandle(
        ref,
        () => ({
            // A rejected Mensaje would fail again unchanged, so its text goes back to be corrected.
            restore: (body, error) => {
                if (field.current) {
                    const draft = field.current.value;
                    field.current.value = draft.trim() === '' ? body : `${body}\n${draft}`;
                    measureText(field.current);
                    field.current.focus();
                }
                setRejection(error);
            },
            addFiles,
        }),
        [files],
    );

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (recorder.recording.status === 'recorded') {
            onSendVoiceNote(recorder.recording.note);
            recorder.discard();
            return;
        }
        const body = field.current?.value ?? '';
        if (body.trim() === '' && files.length === 0) {
            return;
        }
        setRejection(undefined);
        setRefusedFiles(undefined);
        onSend(body, files);
        if (field.current) {
            field.current.value = '';
            measureText(field.current);
        }
        setFiles([]);
    };

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-1">
            {above}
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <textarea
                ref={field}
                id={id}
                name="body"
                rows={2}
                autoFocus={autoFocus}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowUp' && event.currentTarget.value === '' && onArrowUpWhenEmpty) {
                        event.preventDefault();
                        onArrowUpWhenEmpty();
                        return;
                    }
                    sendOnEnter(event);
                }}
                onPaste={(event) => {
                    const pasted = [...event.clipboardData.files];
                    if (pasted.length > 0) {
                        event.preventDefault();
                        addFiles(pasted);
                    }
                }}
                onChange={(event) => {
                    measureText(event.currentTarget);
                    setRejection(undefined);
                    onDraftChange?.(event.currentTarget.value);
                }}
                placeholder={placeholder}
                className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm"
            />
            {files.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                    {files.map((file, index) => (
                        <li
                            key={`${index}-${file.name}`}
                            className="flex items-center gap-2 rounded-md border border-zinc-200 px-2 py-1 text-xs"
                        >
                            <span className="max-w-48 truncate font-medium">{file.name}</span>
                            <span className="text-zinc-500">{fileSize(file.size)}</span>
                            <button
                                type="button"
                                onClick={() => setFiles((current) => current.filter((_, at) => at !== index))}
                                aria-label={`Quitar ${file.name}`}
                                className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100"
                            >
                                <CloseIcon />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex items-center justify-between gap-2">
                <label className="cursor-pointer rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 focus-within:ring-2 focus-within:ring-zinc-400">
                    <span className="sr-only">Adjuntar un archivo</span>
                    <PaperclipIcon />
                    <input
                        type="file"
                        multiple
                        className="sr-only"
                        onChange={(event) => {
                            addFiles([...(event.currentTarget.files ?? [])]);
                            event.currentTarget.value = '';
                        }}
                    />
                </label>
                <div className="flex flex-1 items-center justify-end gap-2">
                    <VoiceRecorder recorder={recorder} onRecordingChange={onRecordingChange} />
                    <button
                        type="submit"
                        disabled={!canSend}
                        aria-label="Enviar"
                        title="Enviar"
                        className="rounded-md bg-brand-700 p-1.5 text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                        <PaperPlaneIcon />
                    </button>
                </div>
            </div>
            {length > 0 && (
                <p className="text-right text-xs text-zinc-500">
                    {length} / {MAX_MESSAGE_LENGTH}
                </p>
            )}
            {rejection && <p className="text-sm text-red-600">{rejection}</p>}
            {refusedFiles && <p className="text-sm text-red-600">{refusedFiles}</p>}
        </form>
    );
}
