import { prisma } from "../../prisma";

export class NotificationTypeRegistry {
  private parentMap = new Map<string, string | null>();

  constructor() {}

  async load() {
    const types = await prisma.notificationType.findMany({
      select: {
        key: true,
        parent: { select: { key: true } },
      },
    });

    types.forEach(t => {
      this.parentMap.set(t.key, t.parent?.key ?? null);
    });

    console.log("✅ NotificationTypeRegistry loaded");
  }

  getParent(key: string) {
    return this.parentMap.get(key) ?? null;
  }
}
