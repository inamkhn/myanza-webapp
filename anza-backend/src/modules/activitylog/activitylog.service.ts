import { ActivityActionType, ActivityEntityType, ActorType } from "../../common/enums/entity-type.enum";
import { ActivityLogRepository } from "./activitylog.repository";

export class ActivityLogService {
    private activityLogRepository = new ActivityLogRepository();
    async getActivityLogs(cursor: string, limit: number) {
        return await this.activityLogRepository.getActivityLogs(cursor, limit);
    }
    async createActivityLog(
        {
            actorId,
            actorType,
            entityId,
            entityType,
            targetId,
            targetType,
            action,
            metadata
        }: {
            actorId: string,
            actorType: ActorType,
            entityId: string,
            entityType: ActivityEntityType,
            targetId: string,
            targetType: ActivityEntityType,
            action: ActivityActionType,
            metadata: Record<string, any>
        }
    ) {
        return await this.activityLogRepository.createActivityLog(
            actorId,
            actorType,
            entityId,
            entityType,
            targetId,
            targetType,
            action,
            metadata
        );
    }
}