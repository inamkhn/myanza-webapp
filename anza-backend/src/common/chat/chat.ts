export function generateChatKey(userA: string, userB: string) {
    return [userA, userB].sort().join('_');
}