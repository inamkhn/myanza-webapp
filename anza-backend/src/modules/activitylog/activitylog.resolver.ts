import { ActivityLogService } from "./activitylog.service";
const activityLogService = new ActivityLogService();

export const activityLogResolvers = {
    Query: {
        activityLogs: async (_: any, { cursor, limit }: any) => {
            return await activityLogService.getActivityLogs(cursor, limit);
        },
    },
}