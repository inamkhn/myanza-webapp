import { EntityStatus } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";

// user-anonymization.service.ts
export async function anonymizeEntity(entityId: string) {
    const user = await prisma.user.findUnique({
      where: { id: entityId },
      select: { email: true, name: true, username: true },
    });
  
    if (!user) return;
  
    const anonId = `anon-${entityId.slice(0, 8)}-${Date.now()}`;
  
    await prisma.user.update({
      where: { id: entityId },
      data: {
        username: `${anonId}-${user.username}`,
        email: `${anonId}-${user.email}`,
        password: "",
        name: `${anonId}-${user.name}`,
        bio: null,
        profileImage: null,
        coverImage: null,
        status: EntityStatus.DELETED,
        verified: false,
        emailVerified: false,
        updatedAt: new Date(),
      },
    });
  }
  