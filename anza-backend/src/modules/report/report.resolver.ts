import {
  EntityReport,
  EntityType,
  ReportEntityType,
} from "../../common/enums/entity-type.enum";
import { ReportService } from "./report.service";

const reportService = new ReportService();

export const reportResolvers = {
  Query: {
    getReportCategory: async (
      _: any,
      { entityType }: { entityType: ReportEntityType }
    ) => {
      return await reportService.getReportCategory(entityType);
    },
  },
  Mutation: {
    reportPost: async (
      _: any,
      { postId, reasonId }: any,
      { user, session }: any
    ) => {
      const entityId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      const entityType =
        session?.activeProfile === "COMPANY"
          ? EntityType.COMPANY
          : EntityType.USER;
      return await reportService.reportPost(
        entityId,
        entityType,
        postId,
        reasonId
      );
    },
    reportEntity: async (
      _: any,
      { entityId, entityType, reasonId }: any,
      { user, session }: any
    ) => {
      const reporterId =
        session?.activeProfile === "COMPANY" && session?.activeCompanyId
          ? session?.activeCompanyId
          : user.id;
      const reporterType =
        session?.activeProfile === "COMPANY"
          ? EntityReport.COMPANY
          : EntityReport.USER;
      return await reportService.reportEntity(
        reporterId,
        reporterType,
        entityId,
        entityType,
        reasonId
      );
    },
  },
};
