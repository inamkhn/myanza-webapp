import { ActorType, ActivityEntityType, ActivityActionType } from "../../common/enums/entity-type.enum";
import { prisma } from "../../prisma";

export class ActivityLogRepository {
    async createActivityLog(
        actorId: string,
        actorType: ActorType,
        entityId: string,
        entityType: ActivityEntityType,
        targetId: string,
        targetType: ActivityEntityType,
        action: ActivityActionType,
        metadata: Record<string, any>
    ) {
        return await prisma.activityLog.create({
            data: {
                actorId,
                actorType,
                entityId,
                entityType,
                targetId,
                targetType,
                action,
                metadata,
            },
        });
    }
    async getActivityLogs(cursor: string, limit: number) {
        return await prisma.activityLog.findMany({
            where: {
                createdAt: {
                    lt: cursor,
                },
            },
        });
    }
}