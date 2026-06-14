import { prisma } from "../../prisma";
import {
  EntityReport,
  EntityType,
  ReportEntityType,
} from "../../common/enums/entity-type.enum";

export class ReportRepository {
  async reportEntity(
    reporterId: string,
    reporterType: EntityReport,
    entityId: string,
    entityType: EntityReport,
    categoryId: string | null,
    subCategoryId: string | null
  ) {
    return await prisma.entityReport.create({
      data: {
        reporterEntityType: reporterType,
        reporterEntityId: reporterId,
        reportedEntityType: entityType,
        reportedEntityId: entityId,
        category: categoryId ? { connect: { id: categoryId } } : undefined,
        subCategory: subCategoryId
          ? { connect: { id: subCategoryId } }
          : undefined,
      },
    });
  }
  async findEntityExistingReport(
    reporterId: string,
    reporterType: EntityReport,
    entityId: string,
    entityType: EntityReport
  ) {
    const report = await prisma.entityReport.findFirst({
      where: {
        reporterEntityId: reporterId,
        reporterEntityType: reporterType,
        reportedEntityId: entityId,
        reportedEntityType: entityType,
      },
    });
    return report;
  }
  async findExistingReport(
    entityId: string,
    entityType: EntityType,
    postId: string
  ) {
    const report = await prisma.report.findFirst({
      where: {
        postId,
        ...(entityType === EntityType.COMPANY
          ? { reporterCompanyId: entityId }
          : { reporterId: entityId }),
      },
    });
    return report;
  }
  async findCategoryById(reasonId: string) {
    const category = await prisma.reportCategory.findUnique({
      where: { id: reasonId },
    });
    return category;
  }
  async findSubCategoryById(reasonId: string) {
    const subCategory = await prisma.reportSubCategory.findUnique({
      where: { id: reasonId },
    });
    return subCategory;
  }
  async reportPost(
    entityId: string,
    entityType: EntityType,
    postId: string,
    categoryId: string | null,
    subCategoryId: string | null
  ) {
    const data: any = {
      reporter:
        entityType === EntityType.USER
          ? { connect: { id: entityId } }
          : undefined,
      reporterCompany:
        entityType === EntityType.COMPANY
          ? { connect: { id: entityId } }
          : undefined,
      post: { connect: { id: postId } },
    };
    if (categoryId) data.category = { connect: { id: categoryId } };
    if (subCategoryId) data.subCategory = { connect: { id: subCategoryId } };

    const report = await prisma.report.create({ data });
    return report;
  }
  async getReportCategory(entityType: ReportEntityType) {
    const reportCategories = await prisma.reportCategory.findMany({
      include: { subcategories: true },
    });

    const filtered = reportCategories.filter(
      (cat) =>
        cat.entityTypes.length === 0 || cat.entityTypes.includes(entityType)
    );
    return filtered;
  }
}
