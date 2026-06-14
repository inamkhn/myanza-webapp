import { GraphQLError } from "graphql";
import { ReportRepository } from "./report.repository";
import { PostRepository } from "../post/post.repository";
import {
  EntityReport,
  EntityType,
  ReportEntityType,
} from "../../common/enums/entity-type.enum";
import { InterestScore } from "../../common/InterestScore";
import { UserRepository } from "../user/user.repository";
import { CompanyRepository } from "../company/company.repository";

export class ReportService {
  private reportRepository = new ReportRepository();
  private postRepository = new PostRepository();
  private interestScore = new InterestScore();
  private userRepository = new UserRepository();
  private companyRepository = new CompanyRepository();
  private interestScoreService = new InterestScore();

  async reportEntity(
    reporterId: string,
    reporterType: EntityReport,
    entityId: string,
    entityType: EntityReport,
    reasonId: string
  ) {
    let categoryId: string | null = null;
    let subCategoryId: string | null = null;

    const entityExists =
      entityType === EntityReport.USER
        ? await this.userRepository.findUserById(entityId)
        : await this.companyRepository.findCompanyById(entityId);

    if (!entityExists) {
      throw new GraphQLError("Entity you are trying to report does not exist", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    // check if already reported
    const existingReport = await this.reportRepository.findEntityExistingReport(
      reporterId,
      reporterType,
      entityId,
      entityType
    );
    if (existingReport) {
      throw new GraphQLError("You have already reported this entity", {
        extensions: { code: "ALREADY_REPORTED" },
      });
    }
    const subCategory = await this.reportRepository.findSubCategoryById(
      reasonId
    );
    if (subCategory) {
      subCategoryId = subCategory.id;
      categoryId = null;
    } else {
      const category = await this.reportRepository.findCategoryById(reasonId);
      if (category) {
        categoryId = category.id;
      } else {
        throw new GraphQLError("Invalid report reason Id", {
          extensions: { code: "NOT_FOUND" },
        });
      }
    }
    const report = await this.reportRepository.reportEntity(
      reporterId,
      reporterType,
      entityId,
      entityType,
      categoryId,
      subCategoryId
    );
    if (report) {
      await this.interestScoreService.entityReported({
        actorId: reporterId,
        actorType: reporterType as unknown as EntityType,
        targetId: entityId,
        targetType: entityType as unknown as EntityType,
        extras: {},
      });
      return {
        message: "Report submitted successfully",
      };
    } else {
      throw new GraphQLError("Report could not be saved", {
        extensions: { code: "GENERAL_ERROR" },
      });
    }
  }
  async reportPost(
    entityId: string,
    entityType: EntityType,
    postId: string,
    reasonId: string
  ) {
    try {
      let categoryId: string | null = null;
      let subCategoryId: string | null = null;

      const post = await this.postRepository.findPostById(postId);
      if (!post) {
        throw new GraphQLError("Post not found", {
          extensions: { code: "NOT_FOUND" },
        });
      }

      // check if alreasdy reported
      const existingReport = await this.reportRepository.findExistingReport(
        entityId,
        entityType,
        postId
      );
      if (existingReport) {
        throw new GraphQLError("You have already reported this post", {
          extensions: { code: "ALREADY_REPORTED" },
        });
      }
      const subCategory = await this.reportRepository.findSubCategoryById(
        reasonId
      );
      if (subCategory) {
        subCategoryId = subCategory.id;
        categoryId = null;
      } else {
        const category = await this.reportRepository.findCategoryById(reasonId);
        if (category) {
          categoryId = category.id;
        } else {
          throw new GraphQLError("Invalid report reason Id", {
            extensions: { code: "NOT_FOUND" },
          });
        }
      }
      const report = await this.reportRepository.reportPost(
        entityId,
        entityType,
        postId,
        categoryId,
        subCategoryId
      );
      await this.interestScore.postReported({
        actorId: entityId,
        actorType: entityType,
        targetId: post.postedForId ?? post.authorId,
        targetType: post.postedForId ? EntityType.COMPANY : EntityType.USER,
        extras: { postId },
      });
      if (report?.id) {
        return {
          message: "Report submitted successfully",
        };
      } else {
        throw new GraphQLError("Report could not be saved", {
          extensions: { code: "GENERAL_ERROR" },
        });
      }
    } catch (error) {
      throw new GraphQLError(`Error when reporting post ${error}`, {
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }
  }

  async getReportCategory(entityType: ReportEntityType) {
    return await this.reportRepository.getReportCategory(entityType);
  }
}
