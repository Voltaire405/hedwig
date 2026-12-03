import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MessageItem, type Attachment, type Message } from './MessageItem';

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
