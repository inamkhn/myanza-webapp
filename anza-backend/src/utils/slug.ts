import { nanoid } from 'nanoid';


export function generateSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')  // replace spaces & special chars with hyphens
        .replace(/^-+|-+$/g, '');     // remove leading/trailing hyphens
}


export function generateShortSlug(content: string): string {
    const snippet = content.slice(0, 30);
    const baseSlug = generateSlug(snippet);
    const id = nanoid(5);
    return `${baseSlug}-${id}`;
}
