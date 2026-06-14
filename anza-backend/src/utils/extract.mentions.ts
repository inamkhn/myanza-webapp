export function extractMentions(content: string): string[] {
    const regex = /@(\w+)/g;
    const matches = [];
    let match;
    while ((match = regex.exec(content)) !== null) {
        matches.push(match[1]);
    }
    return matches;
}
