import { Form } from '@inertiajs/react';

import GuestLayout from '@/layouts/GuestLayout';

const input = 'w-full rounded-md border border-zinc-300 px-3 py-2 focus:border-zinc-500 focus:outline-none';

export default function Register() {
    return (
        <GuestLayout title="Crear la primera cuenta">
            <p className="mb-6 text-sm text-zinc-600">
                Aún no hay ninguna cuenta. La que crees ahora será la del Administrador.
            </p>
            <Form
                action="/register"
                method="post"
                resetOnError={['password', 'password_confirmation']}
                className="flex flex-col gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        <div className="flex flex-col gap-1">
                            <label htmlFor="name" className="text-sm font-medium">
                                Nombre
                            </label>
                            <input
                                id="name"
                                name="name"
                                type="text"
                                autoComplete="name"
                                required
                                autoFocus
                                className={input}
                            />
                            {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="email" className="text-sm font-medium">
                                Email
                            </label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="username"
                                required
                                className={input}
                            />
                            {errors.email && <p className="text-sm text-red-600">{errors.email}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="password" className="text-sm font-medium">
                                Contraseña
                            </label>
                            <input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete="new-password"
                                required
                                className={input}
                            />
                            <p className="text-xs text-zinc-500">
                                Al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos.
                            </p>
                            {errors.password && <p className="text-sm text-red-600">{errors.password}</p>}
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="password_confirmation" className="text-sm font-medium">
                                Confirmar contraseña
                            </label>
                            <input
                                id="password_confirmation"
                                name="password_confirmation"
                                type="password"
                                autoComplete="new-password"
                                required
                                className={input}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Crear cuenta
                        </button>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
