import '@inertiajs/core';

export type Role = 'admin' | 'employee';

export interface User {
    id: number;
    name: string;
    email: string;
    role: Role;
}

export interface Account {
    name: string;
    email: string;
    role: Role;
    password: string;
    login_url: string;
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        flashDataType: { account?: Account; status?: string };
        sharedPageProps: {
            name: string;
            auth: { user: User | null };
            can: { createUser: boolean };
            notificationPrompt: boolean;
            hasUnread: boolean;
        };
    }
}
