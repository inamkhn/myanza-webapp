import { prisma } from "../prisma";

export async function suggestUsernames(
  username: string,
  limit = 3
): Promise<string[]> {
  const suggestions: string[] = [];
  let counter = 1;

  // Keep generating until we have enough suggestions
  while (suggestions.length < limit) {
    const suggested = `${username}${counter}`;
    const exists = await prisma.user.findUnique({
      where: { username: suggested },
      select: { id: true },
    });

    if (!exists) {
      suggestions.push(suggested);
    }
    counter++;
  }
  return suggestions;
}

export async function suggestCompanyDisplayNames(
  companyName: string,
  limit = 3
) {
  const base = (companyName ?? "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  const seed = base.length > 0 ? base : "company";
  const suggestions: string[] = [];
  let counter = 1;

  while (suggestions.length < limit) {
    const suggested = `${seed}${counter}`;
    const exists = await prisma.company.findUnique({
      where: { displayName: suggested },
      select: { id: true },
    });

    if (!exists) {
      suggestions.push(suggested);
    }
    counter++;
  }
  return suggestions;
}
