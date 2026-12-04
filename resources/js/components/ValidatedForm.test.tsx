import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Login from '@/pages/Auth/Login';
import Register from '@/pages/Auth/Register';
import ChangePassword from '@/pages/Password/Edit';
import CreateAccount from '@/pages/Users/Create';

const MISMATCH = 'La confirmación de la contraseña no coincide.';

vi.mock('@inertiajs/react', async (importActual) => ({
    ...(await importActual<typeof import('@inertiajs/react')>()),
    usePage: () => ({ flash: {} }),
}));

const Layout = vi.hoisted(() => ({ default: ({ children }: { children: ReactNode }) => children }));

vi.mock('@/layouts/GuestLayout', () => Layout);
vi.mock('@/layouts/AppLayout', () => Layout);

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function serverRejects(method: 'post' | 'put', errors: Record<string, string>) {
    vi.spyOn(router, method).mockImplementation((_url, _data, options) => options?.onError?.(errors));
}

function submit(button: string) {
    act(() => void fireEvent.click(screen.getByRole('button', { name: button })));
}

describe('Form notices', () => {
    it('HU-06 (2): on the first account, focus goes to the first rejected field in form order', () => {
        serverRejects('post', { password: 'Introduce una contraseña.', email: 'Introduce tu email.' });
        render(<Register confirmation_mismatch={MISMATCH} />);

        submit('Crear cuenta');

        expect(screen.getByText('Introduce tu email.')).toBeTruthy();
        expect(screen.getByText('Introduce una contraseña.')).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('Email'));
    });

    it('HU-06 (2): on the login, focus goes to the first rejected field', () => {
        serverRejects('post', { password: 'Introduce tu contraseña.' });
        render(<Login />);

        submit('Iniciar sesión');

        expect(screen.getByText('Introduce tu contraseña.')).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('Contraseña'));
    });

    it('HU-06 (2): when only the Rol is missing, focus goes to its first choice', () => {
        serverRejects('post', { role: 'Elige el rol.' });
        render(<CreateAccount />);

        submit('Crear cuenta');

        expect(screen.getByText('Elige el rol.')).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Empleado' }));
    });

    it('HU-06 (2): on the password change, focus stays on the first rejected field after the form is emptied', () => {
        serverRejects('put', { password: 'Introduce la nueva contraseña.' });
        render(<ChangePassword confirmation_mismatch={MISMATCH} />);

        submit('Cambiar contraseña');

        expect(screen.getByText('Introduce la nueva contraseña.')).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText('Nueva contraseña'));
    });

    it('HU-06 (4): editing a field removes its notice and no other', () => {
        serverRejects('post', { name: 'Introduce el nombre.', role: 'Elige el rol.' });
        render(<CreateAccount />);
        submit('Crear cuenta');

        fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Luis' } });

        expect(screen.queryByText('Introduce el nombre.')).toBeNull();
        expect(screen.getByText('Elige el rol.')).toBeTruthy();

        fireEvent.click(screen.getByRole('radio', { name: 'Administrador' }));

        expect(screen.queryByText('Elige el rol.')).toBeNull();
    });

    it('HU-06 (4, 7): editing the confirmation removes its notice and the mismatch next to the password', () => {
        serverRejects('post', { password: MISMATCH, password_confirmation: 'Confirma la contraseña.' });
        render(<Register confirmation_mismatch={MISMATCH} />);
        submit('Crear cuenta');
        expect(screen.getByText('Confirma la contraseña.')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'S' } });

        expect(screen.queryByText('Confirma la contraseña.')).toBeNull();
        expect(screen.queryByText(MISMATCH)).toBeNull();
    });

    it('HU-06 (4): editing the confirmation keeps any other notice of the password', () => {
        serverRejects('put', { password: 'La contraseña debe tener entre 8 y 64 caracteres.' });
        render(<ChangePassword confirmation_mismatch={MISMATCH} />);
        submit('Cambiar contraseña');

        fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'S' } });

        expect(screen.getByText('La contraseña debe tener entre 8 y 64 caracteres.')).toBeTruthy();
    });

    it('HU-06 (4): on the password change, editing the confirmation removes the mismatch', () => {
        serverRejects('put', { password: MISMATCH });
        render(<ChangePassword confirmation_mismatch={MISMATCH} />);
        submit('Cambiar contraseña');

        fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'S' } });

        expect(screen.queryByText(MISMATCH)).toBeNull();
    });
});
