export function threadHref(conversationId: number, messageId?: number) {
    return messageId === undefined
        ? `/conversations/${conversationId}`
        : `/conversations/${conversationId}?thread=${messageId}`;
}
