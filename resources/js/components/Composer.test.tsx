import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Composer from './Composer';

afterEach(cleanup);

function renderComposer(onSend = vi.fn()) {
    render(<Composer id="body" label="Mensaje" placeholder="Escribe" onSend={onSend} />);
    return screen.getByLabelText<HTMLTextAreaElement>('Mensaje');
}

function type(field: HTMLTextAreaElement, value: string) {
    fireEvent.change(field, { target: { value } });
}

describe('Composer', () => {
    it('HU-02 (8): shows the count against the limit while there is text', () => {
        const field = renderComposer();
        expect(screen.queryByText(/\/ 4000/)).toBeNull();

        type(field, 'hola');

        expect(screen.getByText('4 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): counts an emoji and a line break as one character each, like the server', () => {
        const field = renderComposer();

        type(field, '😀\n😀');

        expect(screen.getByText('3 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): cuts pasted text that exceeds the limit', () => {
        const field = renderComposer();

        type(field, '😀'.repeat(4001));

        // oxlint-disable-next-line typescript/no-misused-spread
        expect([...field.value]).toHaveLength(4000);
        expect(screen.getByText('4000 / 4000')).toBeTruthy();
    });

    it('HU-02 (8): keeps the limit when typing past it', () => {
        const field = renderComposer();
        type(field, 'a'.repeat(4000));

        type(field, `${'a'.repeat(4000)}b`);

        expect(field.value).toBe('a'.repeat(4000));
    });

    it('HU-02 (8): sends a Mensaje of exactly the limit', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        type(field, 'a\n'.repeat(2000));

        fireEvent.submit(field.form!);

        expect(onSend).toHaveBeenCalledWith('a\n'.repeat(2000), []);
    });
});

describe('Composer with Archivos', () => {
    it('HU-02 (2): sends an Archivo without text', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);
        const informe = new File(['%PDF-1.7'], 'informe.pdf', { type: 'application/pdf' });

        fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files: [informe] } });
        expect(screen.getByText('informe.pdf')).toBeTruthy();
        fireEvent.submit(field.form!);

        expect(onSend).toHaveBeenCalledWith('', [informe]);
        expect(screen.queryByText('informe.pdf')).toBeNull();
    });

    it('HU-02 (2): returns to the text field after choosing an Archivo, so Enter sends it', () => {
        const field = renderComposer();
        const informe = new File(['%PDF-1.7'], 'informe.pdf', { type: 'application/pdf' });

        fireEvent.change(screen.getByLabelText('Adjuntar un archivo'), { target: { files: [informe] } });

        expect(document.activeElement).toBe(field);
    });

    it('HU-02 (2): does not send without text or Archivos', () => {
        const onSend = vi.fn();
        const field = renderComposer(onSend);

        type(field, '  \n ');
        fireEvent.submit(field.form!);

        expect(onSend).not.toHaveBeenCalled();
    });
});
