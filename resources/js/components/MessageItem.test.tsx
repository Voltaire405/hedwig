import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MessageItem, OutgoingItem, type Attachment, type Message } from './MessageItem';
import type { Outgoing, Upload } from './useOutbox';

afterEach(cleanup);

function attachment(id: number, name: string, content_type: string, size: number): Attachment {
    return {
        id,
        kind: 'file',
        name,
        content_type,
        size,
        duration_ms: null,
        url: `/attachments/${id}`,
        download_url: `/attachments/${id}/download`,
    };
}

function message(body: string | null, attachments: Attachment[]): Message {
    return {
        id: 1,
        body,
        attachments,
        sender: { id: 2, name: 'Ana Pérez', email: 'ana@hedwig.test' },
        sent_at: '2026-12-03T10:00:00Z',
        thread: null,
    };
}

describe('MessageItem with Archivos', () => {
    it('HU-12 (1): shows each Archivo under the text, in the order they were added', () => {
        render(
            <MessageItem
                message={message('Te paso los dos', [
                    attachment(7, 'anexo.xlsx', 'application/vnd.ms-excel', 2048),
                    attachment(6, 'informe.pdf', 'application/pdf', 1_572_864),
                ])}
            />,
        );

        const text = screen.getByText('Te paso los dos');
        const [first, second] = screen.getAllByRole('link', { name: /^Descargar/ });
        expect(text.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(first.getAttribute('aria-label')).toBe('Descargar anexo.xlsx');
        expect(second.getAttribute('aria-label')).toBe('Descargar informe.pdf');
    });

    it('HU-12 (6, 7): shows an Archivo with its name, type and size, ready to download', () => {
        render(<MessageItem message={message(null, [attachment(6, 'informe.pdf', 'application/pdf', 1_572_864)])} />);

        expect(screen.getByText('informe.pdf')).toBeTruthy();
        expect(screen.getByText('application/pdf · 1,5 MB')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Descargar informe.pdf' }).getAttribute('href')).toBe(
            '/attachments/6/download',
        );
    });

    it('HU-12 (1, 2): picks the presentation of each Archivo by its type, keeping their order', () => {
        render(
            <MessageItem
                message={message(null, [
                    attachment(5, 'foto.png', 'image/png', 4096),
                    attachment(6, 'informe.pdf', 'application/pdf', 1_572_864),
                    attachment(7, 'todo.zip', 'application/zip', 2048),
                ])}
            />,
        );

        const [photo, pdf, zip] = [
            screen.getByRole('button', { name: 'Ampliar foto.png' }),
            screen.getByRole('button', { name: 'Abrir informe.pdf' }),
            screen.getByRole('link', { name: 'Descargar todo.zip' }),
        ];
        expect(photo.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(pdf.compareDocumentPosition(zip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
});

function outgoing(uploads: Upload[], changes: Partial<Outgoing> = {}): Outgoing {
    return { client_id: 'c-1', body: 'mira', uploads, failed: false, error: null, ...changes };
}

function upload(name: string, progress: number, attachmentId: number | null = null): Upload {
    return { file: new File(['x'], name), kind: 'file', durationMs: null, progress, attachmentId };
}

function renderOutgoing(message: Outgoing, onDiscard = () => {}) {
    return render(
        <OutgoingItem
            message={message}
            sender="Ana Pérez"
            onRetry={() => {}}
            onCancel={() => {}}
            onDiscard={onDiscard}
        />,
    );
}

describe('OutgoingItem with Archivos', () => {
    it('HU-10 (3, 4): shows how far each Archivo went and offers to cancel while they go up', () => {
        renderOutgoing(outgoing([upload('plano.pdf', 0.25), upload('foto.png', 1, 2)]));

        expect((screen.getByLabelText('Envío de plano.pdf') as HTMLProgressElement).value).toBe(0.25);
        expect((screen.getByLabelText('Envío de foto.png') as HTMLProgressElement).value).toBe(1);
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    });

    it('HU-10 (4): once every Archivo is up the Mensaje can no longer be cancelled', () => {
        renderOutgoing(outgoing([upload('plano.pdf', 1, 1)]));

        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });

    it('HU-10 (6): a No enviado Mensaje keeps its Archivos and says why Hedwig rejected it', () => {
        renderOutgoing(
            outgoing([upload('plano.pdf', 0)], { failed: true, error: 'Uno de los Archivos no se puede enviar.' }),
        );

        expect(screen.getByText(/No enviado\. Uno de los Archivos no se puede enviar\./)).toBeTruthy();
        expect(screen.getByText(/plano\.pdf/)).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    });
});

describe('OutgoingItem No enviado', () => {
    it('HU-02 (9): a No enviado Mensaje of text offers to discard it next to retrying', () => {
        const onDiscard = vi.fn();
        renderOutgoing(outgoing([], { failed: true }), onDiscard);

        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));

        expect(onDiscard).toHaveBeenCalledTimes(1);
    });

    it('HU-02 (9): a No enviado Mensaje with Archivos can be discarded too', () => {
        const onDiscard = vi.fn();
        renderOutgoing(outgoing([upload('plano.pdf', 0)], { failed: true }), onDiscard);

        fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));

        expect(onDiscard).toHaveBeenCalledTimes(1);
    });

    it('HU-02 (9): a Mensaje still going out is not offered for discarding', () => {
        renderOutgoing(outgoing([upload('plano.pdf', 0.5)]));

        expect(screen.queryByRole('button', { name: 'Descartar' })).toBeNull();
    });
});

describe('OutgoingItem with a Nota de audio', () => {
    it('HU-11 (6): shows the Nota de audio with its duration and how far it went', () => {
        const note: Upload = {
            file: new File(['OggS'], 'Nota de audio'),
            kind: 'voice_note',
            durationMs: 42_000,
            progress: 0.5,
            attachmentId: null,
        };

        renderOutgoing(outgoing([note], { body: '' }));

        expect(screen.getByText('Nota de audio (0:42)')).toBeTruthy();
        expect((screen.getByLabelText('Envío de Nota de audio') as HTMLProgressElement).value).toBe(0.5);
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    });
});
