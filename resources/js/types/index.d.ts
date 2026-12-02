import '@inertiajs/core';

export type Role = 'admin' | 'employee';

export interface User {
    name: string;
    email: string;
    role: Role;
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: { user: User | null };
        };
    }
}
