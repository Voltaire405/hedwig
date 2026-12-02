import { Form } from '@inertiajs/react';

import GuestLayout from '@/layouts/GuestLayout';

const input = 'w-full rounded-md border border-zinc-300 px-3 py-2 focus:border-zinc-500 focus:outline-none';

export default function Login() {
    return (
        <GuestLayout title="Iniciar sesión">
            <Form action="/login" method="post" resetOnError={['password']} className="flex flex-col gap-4">
                {({ errors, processing }) => (
                    <>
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
                                autoFocus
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
                                autoComplete="current-password"
                                required
                                className={input}
                            />
                            {errors.password && <p className="text-sm text-red-600">{errors.password}</p>}
                        </div>

                        <label className="flex items-center gap-2 text-sm">
                            <input name="remember" type="checkbox" />
                            Recordarme
                        </label>

                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Iniciar sesión
                        </button>
                    </>
                )}
            </Form>
        </GuestLayout>
    );
}
