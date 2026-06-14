import { ActorType, EntityType } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";

export class ActivityRepository {
  async createActivity({
    type,
    actorId,
    actorType,
    entityId,
    entityType,
    metadata,
  }: {
    type: string;
    actorId: string;
    actorType: any;
    entityId: string;
    entityType: any;
    metadata: Record<string, any>;
  }) {
    const data: any = { type, actorType, entityId, entityType, metadata };
    if (actorType === ActorType.USER) {
      data.actorUserId = actorId;
    } else if (actorType === ActorType.COMPANY) {
      data.actorCompanyId = actorId;
    }
    return await prisma.activity.create({
      data,
    });
  }
}
