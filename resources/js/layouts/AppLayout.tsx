import { Head, Link, usePage } from '@inertiajs/react';
import { useRef, type ReactNode } from 'react';

import Logo from '@/components/Logo';
import NotificationPrompt from '@/components/NotificationPrompt';
import Avatar from '@/components/Avatar';
import ConversationList, { type ConversationSummary } from '@/components/ConversationList';
import UserSearch from '@/components/UserSearch';
import { useMessageNotices } from '@/components/useMessageNotices';
import { HomeIcon, KeyIcon, LogoutIcon, MessagesIcon, SettingsIcon, UserPlusIcon } from '@/components/icons';

interface Props {
    title: string;
    children: ReactNode;
}

interface NavLinkProps {
    href: string;
    icon: ReactNode;
    label: string;
}

const adminLinks: NavLinkProps[] = [{ href: '/users/create', icon: <UserPlusIcon />, label: 'Crear cuenta' }];

function useCurrentPath() {
    return usePage().url.split('?')[0];
}

export default function AppLayout({ title, children }: Props) {
    const { can, conversations } = usePage<{ conversations?: ConversationSummary[] }>().props;
    const path = useCurrentPath();
    useMessageNotices();
    const onHome = path === '/';
    const onConversationList = path === '/conversations';
    const listsConversations = onConversationList || path.startsWith('/conversations/');
    const inAdmin = can.createUser && adminLinks.some((link) => link.href === path);
    // The error page keeps the address that failed but receives no list, so the address is not enough.
    const listFillsNarrowScreen = (onHome || onConversationList) && conversations !== undefined;

    return (
        <>
            <Head title={title} />
            <div className="flex h-dvh flex-col bg-brand-950 text-zinc-900">
                <NotificationPrompt />
                <div className="flex shrink-0 items-center justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:px-4 md:pt-1.5 md:pb-0">
                    <UserSearch />
                </div>
                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                    <SectionNav onHome={onHome} inMessages={listsConversations} inAdmin={inAdmin} />

                    <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden md:py-1.5 md:pr-1.5">
                        <div className="flex min-w-0 flex-1 overflow-hidden md:rounded-lg">
                            {onHome && conversations && (
                                // On mobile, Inicio is the conversation list itself, as in Slack's app.
                                <Sidebar className="flex flex-1 md:flex-none">
                                    <SidebarSection heading="Canales" empty="Aún no hay canales" />
                                    <ConversationList conversations={conversations} />
                                </Sidebar>
                            )}
                            {listsConversations && conversations && (
                                // On mobile the list fills Mensajes directos and an open Conversation hides it.
                                <Sidebar className={onConversationList ? 'flex flex-1 md:flex-none' : 'hidden'}>
                                    <ConversationList conversations={conversations} />
                                </Sidebar>
                            )}
                            {inAdmin && (
                                <Sidebar className="hidden">
                                    <nav aria-label="Administración" className="flex flex-col gap-0.5">
                                        <h2 className="px-3 pb-1 text-sm font-medium text-brand-200">Administración</h2>
                                        {adminLinks.map((link) => (
                                            <SidebarLink key={link.href} {...link} current={link.href === path} />
                                        ))}
                                    </nav>
                                </Sidebar>
                            )}

                            <div
                                className={`min-w-0 flex-1 flex-col bg-white ${listFillsNarrowScreen ? 'hidden md:flex' : 'flex'}`}
                            >
                                <header className="flex h-12 shrink-0 items-center border-b border-zinc-200 px-4 md:h-14 md:px-6">
                                    <h1 className="truncate text-lg font-bold">{title}</h1>
                                </header>
                                <main className="scrollbar-none min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 md:px-6 md:py-8">
                                    {children}
                                </main>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

function SectionNav({ onHome, inMessages, inAdmin }: { onHome: boolean; inMessages: boolean; inAdmin: boolean }) {
    const { name, can, hasUnread } = usePage().props;

    return (
        <nav
            aria-label="Secciones"
            className="order-last flex shrink-0 items-start justify-around border-t border-white/10 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:order-first md:w-18 md:flex-col md:items-center md:justify-start md:gap-4 md:border-t-0 md:px-0 md:py-3"
        >
            <Link href="/" className="hidden rounded-lg hover:ring-2 hover:ring-white/40 md:block">
                <AppIcon alt={name} className="size-10" />
            </Link>
            <SectionLink href="/" icon={<HomeIcon />} label="Inicio" selected={onHome} unread={hasUnread} />
            <SectionLink
                href="/conversations"
                icon={<MessagesIcon />}
                label="Mensajes directos"
                selected={inMessages}
                unread={hasUnread}
            />
            {can.createUser && (
                <SectionLink
                    href={adminLinks[0].href}
                    icon={<SettingsIcon />}
                    label="Administrador"
                    selected={inAdmin}
                />
            )}
            <UserMenu />
        </nav>
    );
}

function AppIcon({ alt, className }: { alt: string; className: string }) {
    return <img src="/icon-192.png" alt={alt} width={192} height={192} className={`rounded-lg ${className}`} />;
}

const sectionItem =
    'group flex w-16 flex-col items-center gap-1 text-center text-xs leading-tight font-medium text-brand-100 hyphens-auto';

function SectionIcon({ selected, unread, children }: { selected: boolean; unread?: boolean; children: ReactNode }) {
    return (
        <span
            className={`relative flex size-10 items-center justify-center rounded-lg group-hover:bg-white/15 ${selected ? 'bg-white/20 text-white' : ''}`}
        >
            {children}
            {unread && (
                <span
                    role="img"
                    aria-label="Mensajes sin leer"
                    className="absolute top-1 right-1 size-2.5 rounded-full bg-red-600 ring-2 ring-brand-950"
                />
            )}
        </span>
    );
}

function SectionLink({ href, icon, label, selected, unread }: NavLinkProps & { selected: boolean; unread?: boolean }) {
    const current = useCurrentPath() === href;

    return (
        <Link href={href} aria-current={current ? 'page' : undefined} className={sectionItem}>
            <SectionIcon selected={selected} unread={unread}>
                {icon}
            </SectionIcon>
            {label}
        </Link>
    );
}

function Sidebar({ className, children }: { className: string; children: ReactNode }) {
    const { name } = usePage().props;

    return (
        <aside className={`${className} min-w-0 flex-col bg-brand-900 text-brand-100 md:flex md:w-64 md:shrink-0`}>
            <p className="flex h-12 items-center px-4 md:h-14">
                <Logo alt={name} height={32} className="h-6 w-auto brightness-0 invert" />
            </p>
            <div className="flex flex-col gap-5 overflow-y-auto px-2 py-2">{children}</div>
        </aside>
    );
}

function SidebarLink({ href, icon, label, current }: NavLinkProps & { current: boolean }) {
    return (
        <Link
            href={href}
            aria-current={current ? 'page' : undefined}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-[15px] ${
                current ? 'bg-brand-100 font-medium text-brand-900' : 'hover:bg-white/10'
            }`}
        >
            {icon}
            {label}
        </Link>
    );
}

function SidebarSection({ heading, empty }: { heading: string; empty: string }) {
    return (
        <section className="flex flex-col gap-1 px-3">
            <h2 className="text-sm font-medium text-brand-200">{heading}</h2>
            <p className="text-sm text-brand-300">{empty}</p>
        </section>
    );
}

const menuItem =
    'flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm hover:bg-brand-700 hover:text-white md:py-1.5';

function UserMenu() {
    const { auth } = usePage().props;
    const menu = useRef<HTMLDivElement>(null);
    const closeMenu = () => menu.current?.hidePopover();

    return (
        <>
            <button type="button" popoverTarget="user-menu" className={`${sectionItem} md:mt-auto`}>
                <Avatar name={auth.user?.name} className="size-10 group-hover:ring-2 group-hover:ring-white/40" />
                <span className="md:sr-only">Tú</span>
            </button>
            <div
                id="user-menu"
                ref={menu}
                popover="auto"
                className="inset-auto right-2 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-2 m-0 w-auto rounded-lg border border-zinc-200 bg-white p-2 text-zinc-900 shadow-xl md:right-auto md:bottom-3 md:left-20 md:w-64"
            >
                <div className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={auth.user?.name} className="size-9" />
                    <div className="min-w-0">
                        <p className="truncate font-semibold">{auth.user?.name}</p>
                        <p className="truncate text-sm text-zinc-500">{auth.user?.email}</p>
                    </div>
                </div>
                <hr className="my-2 border-zinc-200" />
                <Link href="/password/edit" onClick={closeMenu} className={menuItem}>
                    <KeyIcon />
                    Cambiar contraseña
                </Link>
                <Link href="/logout" method="delete" as="button" onClick={closeMenu} className={menuItem}>
                    <LogoutIcon />
                    Cerrar sesión
                </Link>
            </div>
        </>
    );
}
