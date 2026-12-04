import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { fileSize } from '@/components/fileSize';
import type { Attachment } from '@/components/MessageItem';
import { VoiceNotePlayer } from '@/components/VoiceNotePlayer';

export function AttachmentView({ attachment }: { attachment: Attachment }) {
    const [unshowable, setUnshowable] = useState(false);

    return (
        <li>
            {unshowable ? (
                <Card attachment={attachment} />
            ) : (
                <Presentation attachment={attachment} onUnshowable={() => setUnshowable(true)} />
            )}
        </li>
    );
}

function Presentation({ attachment, onUnshowable }: { attachment: Attachment; onUnshowable: () => void }) {
    if (attachment.kind === 'voice_note') {
        return browserPlays('audio', attachment.content_type) ? (
            <div className="flex max-w-sm items-center gap-1">
                <VoiceNotePlayer src={attachment.url} durationMs={attachment.duration_ms ?? 0} onError={onUnshowable} />
                <DownloadLink attachment={attachment} />
            </div>
        ) : (
            <Card attachment={attachment} />
        );
    }
    const type = attachment.content_type;

    if (type.startsWith('image/')) {
        return <ImageThumbnail attachment={attachment} onError={onUnshowable} />;
    }
    if (type === 'application/pdf') {
        return <PdfCard attachment={attachment} />;
    }
    if (type.startsWith('video/') && browserPlays('video', type)) {
        return (
            <video
                src={attachment.url}
                aria-label={attachment.name}
                controls
                preload="metadata"
                onError={onUnshowable}
                className="max-h-80 max-w-full rounded-md bg-black sm:max-w-md"
            />
        );
    }
    if (type.startsWith('audio/') && browserPlays('audio', type)) {
        return (
            <audio
                src={attachment.url}
                aria-label={attachment.name}
                controls
                preload="metadata"
                onError={onUnshowable}
                className="w-full max-w-sm"
            />
        );
    }

    return <Card attachment={attachment} />;
}

function browserPlays(element: 'video' | 'audio', type: string) {
    return document.createElement(element).canPlayType(type) !== '';
}

function ImageThumbnail({ attachment, onError }: { attachment: Attachment; onError: () => void }) {
    const [enlarged, setEnlarged] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setEnlarged(true)}
                aria-label={`Ampliar ${attachment.name}`}
                className="block cursor-zoom-in overflow-hidden rounded-md border border-zinc-200"
            >
                <img
                    src={attachment.url}
                    alt={attachment.name}
                    loading="lazy"
                    onError={onError}
                    className="max-h-64 max-w-full object-cover sm:max-w-xs"
                />
            </button>
            {enlarged && (
                <Panel title={attachment.name} onClose={() => setEnlarged(false)}>
                    <img src={attachment.url} alt={attachment.name} className="max-h-full max-w-full object-contain" />
                </Panel>
            )}
        </>
    );
}

function PdfCard({ attachment }: { attachment: Attachment }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <Card attachment={attachment}>
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    aria-label={`Abrir ${attachment.name}`}
                    className={`${actionShape} ${lightAction}`}
                >
                    Abrir
                </button>
            </Card>
            {open && (
                <Panel
                    title={attachment.name}
                    onClose={() => setOpen(false)}
                    actions={<DownloadLink attachment={attachment} className="text-white hover:bg-white/15" />}
                >
                    <iframe src={attachment.url} title={attachment.name} className="h-full w-full bg-white" />
                </Panel>
            )}
        </>
    );
}

function Panel({
    title,
    actions,
    onClose,
    children,
}: {
    title: string;
    actions?: ReactNode;
    onClose: () => void;
    children: ReactNode;
}) {
    const closeButton = useRef<HTMLButtonElement>(null);
    const close = useRef(onClose);
    close.current = onClose;

    useEffect(() => {
        const opener = document.activeElement;
        closeButton.current?.focus();
        const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && close.current();
        document.addEventListener('keydown', closeOnEscape);

        return () => {
            document.removeEventListener('keydown', closeOnEscape);
            if (opener instanceof HTMLElement) {
                opener.focus();
            }
        };
    }, []);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={onClose}
            className="fixed inset-0 z-50 flex flex-col gap-3 bg-zinc-900/80 p-4"
        >
            <div
                onClick={(event) => event.stopPropagation()}
                className="flex items-center justify-between gap-3 text-white"
            >
                <span className="truncate text-sm font-medium">{title}</span>
                <div className="flex items-center gap-1">
                    {actions}
                    <button
                        ref={closeButton}
                        type="button"
                        onClick={onClose}
                        className="rounded-md px-3 py-1 text-sm font-medium hover:bg-white/15"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center">{children}</div>
        </div>
    );
}

const actionShape = 'rounded-md px-2 py-1 text-xs font-medium';
const lightAction = 'text-zinc-700 hover:bg-zinc-100';

function Card({ attachment, children }: { attachment: Attachment; children?: ReactNode }) {
    return (
        <div className="flex max-w-sm items-center gap-3 rounded-md border border-zinc-200 bg-white px-3 py-2">
            <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium" title={attachment.name}>
                    {attachment.name}
                </span>
                <span className="truncate text-xs text-zinc-500">
                    {attachment.content_type} · {fileSize(attachment.size)}
                </span>
            </div>
            {children}
            <DownloadLink attachment={attachment} />
        </div>
    );
}

// The server names a Nota de audio after when it was sent, in the time zone it is given here.
function downloadHref(attachment: Attachment) {
    if (attachment.kind !== 'voice_note') {
        return attachment.download_url;
    }
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return `${attachment.download_url}?tz=${encodeURIComponent(timeZone)}`;
}

function DownloadLink({ attachment, className = lightAction }: { attachment: Attachment; className?: string }) {
    return (
        <a
            href={downloadHref(attachment)}
            aria-label={`Descargar ${attachment.name}`}
            className={`${actionShape} ${className}`}
        >
            Descargar
        </a>
    );
}
