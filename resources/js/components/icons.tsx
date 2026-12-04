import type { ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-5 shrink-0"
        >
            {children}
        </svg>
    );
}

export function HomeIcon() {
    return (
        <Icon>
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
        </Icon>
    );
}

export function UserPlusIcon() {
    return (
        <Icon>
            <circle cx="9" cy="8" r="4" />
            <path d="M2 21a7 7 0 0 1 14 0" />
            <path d="M19 8v6M16 11h6" />
        </Icon>
    );
}

export function KeyIcon() {
    return (
        <Icon>
            <circle cx="7.5" cy="15.5" r="4.5" />
            <path d="m10.7 12.3 9.8-9.8M17 6l3 3M14.5 8.5l2 2" />
        </Icon>
    );
}

export function LogoutIcon() {
    return (
        <Icon>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="m16 17 5-5-5-5M21 12H9" />
        </Icon>
    );
}

export function MessagesIcon() {
    return (
        <Icon>
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12Z" />
        </Icon>
    );
}

export function SearchIcon() {
    return (
        <Icon>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
        </Icon>
    );
}

export function SettingsIcon() {
    return (
        <Icon>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </Icon>
    );
}

export function CloseIcon() {
    return (
        <Icon>
            <path d="M6 6l12 12M18 6 6 18" />
        </Icon>
    );
}

export function PaperPlaneIcon() {
    return (
        <Icon>
            <path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z" />
        </Icon>
    );
}

export function PaperclipIcon() {
    return (
        <Icon>
            <path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" />
        </Icon>
    );
}

export function MicrophoneIcon() {
    return (
        <Icon>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
        </Icon>
    );
}

export function StopIcon() {
    return (
        <Icon>
            <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
        </Icon>
    );
}

export function PlayIcon() {
    return (
        <Icon>
            <path d="M8 5.5v13l10.5-6.5z" />
        </Icon>
    );
}

export function PauseIcon() {
    return (
        <Icon>
            <path d="M9 5.5v13M15 5.5v13" />
        </Icon>
    );
}
