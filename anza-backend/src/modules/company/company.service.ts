import { GraphQLError } from "graphql";
import { CompanyRepository } from "./company.repository";
import { createCompanySchema, updateCompanySchema } from "./company.validation";
import { suggestCompanyDisplayNames } from "../../utils/username";
import { UserRepository } from "../user/user.repository";
import { uploadService } from "../upload/upload.service";
import { CompanyDocumentStatus, CompanyRole, CompanyStatus } from "@prisma/client";
import { Notification } from "../../common/notification";
import { NotificationRepository } from "../notification/notification.repository";
import { pubsub } from "../../common/pubsub";
import { COMPANY } from "./company.constant";
import { CompanyEmployeeRole, CompanyEmployeeStatus } from "../../common/enums/entity-type.enum";

enum CompanyDocumentType {
  REGISTRATION_CERTIFICATE = "REGISTRATION_CERTIFICATE",
  TAX_REGISTRATION_CERTIFICATE = "TAX_REGISTRATION_CERTIFICATE",
  ADDRESS_PROOF_CERTIFICATE = "ADDRESS_PROOF_CERTIFICATE",
  OTHER = "OTHER",
}
export enum InviteStatus {
  ACCEPTED = "ACCEPTED",
  REJECTED = "REJECTED",
}
export class CompanyService {
  private companyRepo = new CompanyRepository();
  private userRepo = new UserRepository();
  private notificationRepo = new NotificationRepository();
  private notification = new Notification();

  async changeMemberRole(
    userId: string,
    memberId: string,
    companyId: string,
    role: CompanyRole
  ) {
    const company = await this.companyRepo.findById(companyId);
    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const owner = await this.companyRepo.validateCompanyOwner(
      userId,
      companyId
    );
    if (!owner) {
      throw new GraphQLError("You are not authorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const memberExists = await this.companyRepo.findCompanyMember(
      memberId,
      companyId
    );
    if (!memberExists) {
      throw new GraphQLError("This user is not a member of this company", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const employee = await this.companyRepo.chnageMemberRole(
      memberId,
      companyId,
      role
    );
    await this.notification.companyMemberRoleChangeNotification(
      userId,
      companyId,
      memberId,
      role
    );
    return employee;
  }
  async handleInvitation(
    userId: string,
    companyId: string,
    status: InviteStatus
  ) {
    const companyExists = await this.companyRepo.findById(companyId);

    if (!companyExists) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const company = await this.companyRepo.handleInvitation(
      userId,
      companyId,
      status
    );
    const updateInvitationStatus =
      await this.notificationRepo.updateInvitationStatus(
        userId,
        companyId,
        status
      );
    // send notification
    await this.notification.companyInviteAction(
      userId,
      companyId,
      status,
      company?.employees?.[0]?.role ?? null
    );

    status === InviteStatus.ACCEPTED &&
      (await pubsub.publish(COMPANY, {
        company: {
          company: {
            id: company.id,
            name: company.name,
            displayName: company.displayName,
            logo: company.logo,
            verified: company.verified,
            status: company.status,
          },
          userId,
          status,
        },
      }));
    return company;
  }
  async findPendingInvites(companyId: string) {}
  async removeMember(userId: string, companyId: string, memberId: string) {
    const company = await this.companyRepo.findById(companyId);

    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const employee = await this.companyRepo.validateCompanyOwner(
      userId,
      company.id
    );
    if (!employee) {
      throw new GraphQLError("You are not authorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const memberExists = await this.companyRepo.memberExists(
      memberId,
      company.id
    );
    if (!memberExists) {
      throw new GraphQLError("This user is not a member of this company", {
        extensions: { code: "UNh" },
      });
    }

    const removedMember = await this.companyRepo.removeMember(
      company.id,
      memberId
    );
    if (removedMember) {
      return {
        success: true,
        message: "Member removed successfully",
      };
    } else {
      return {
        success: false,
        message: "Failed to remove member",
      };
    }
  }
  async profile(userId: string, companyId: string) {
    return await this.companyRepo.profile(userId, companyId);
  }
  async submitCompanyForVerification(userId: string, companyId: string) {
    const company = await this.companyRepo.findById(companyId);

    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const employee = await this.companyRepo.validateCompanyOwner(
      userId,
      company.id
    );
    if (!employee) {
      throw new GraphQLError("You are not authorized to perform this action", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }

    const requiredTypes = [
      CompanyDocumentType.REGISTRATION_CERTIFICATE,
      CompanyDocumentType.TAX_REGISTRATION_CERTIFICATE,
      CompanyDocumentType.ADDRESS_PROOF_CERTIFICATE,
    ];
    const typeLabel: Record<CompanyDocumentType, string> = {
      [CompanyDocumentType.REGISTRATION_CERTIFICATE]:
        "Registration Certificate",
      [CompanyDocumentType.TAX_REGISTRATION_CERTIFICATE]:
        "Tax Registration Certificate",
      [CompanyDocumentType.ADDRESS_PROOF_CERTIFICATE]:
        "Address Proof Certificate",
      [CompanyDocumentType.OTHER]: "Other Document",
    };

    const docs = [...(company.companyDocuments ?? [])].sort(
      (a: any, b: any) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    const latestByType = new Map<string, any>();
    for (const d of docs) {
      if (!latestByType.has(d.type)) latestByType.set(d.type, d);
    }

    const missingRequired = requiredTypes.filter((t) => !latestByType.get(t));
    if (missingRequired.length > 0) {
      throw new GraphQLError(
        `Please upload all required documents: ${missingRequired
          .map((t) => typeLabel[t])
          .join(", ")}`,
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }

    const rejectedRequired = requiredTypes.filter(
      (t) => latestByType.get(t)?.status === CompanyDocumentStatus.REJECTED
    );
    if (rejectedRequired.length > 0) {
      throw new GraphQLError(
        `Please re-upload rejected documents before submission: ${rejectedRequired
          .map((t) => typeLabel[t])
          .join(", ")}`,
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }

    if (
      company.status === CompanyStatus.APPROVED ||
      company.status === CompanyStatus.BLOCKED
    ) {
      throw new GraphQLError(
        "Company cannot be submitted in the current status",
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }
    const submittedCompany = await this.companyRepo.submitCompanyForVerification(
      company.id
    );
    if (submittedCompany) {
      return {
        success: true,
        message: "Company submitted for verification",
      };
    } else {
      return {
        success: false,
        message: "Failed to submit company for verification",
      };
    }
  }
  async inviteMembers(
    userId: string,
    companyId: string,
    inviteMembers: { userId: string; role: CompanyRole }[]
  ) {
    const company = await this.companyRepo.findById(companyId);

    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const employee = await this.companyRepo.validateCompanyOwner(
      userId,
      company.id
    );
    if (!employee) {
      throw new GraphQLError("You are not authorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }
    const invitedMembers = await this.companyRepo.inviteMembers(
      company.id,
      inviteMembers
    );
    //  send notification to invited users
    for (const m of invitedMembers) {
      // send notification
      await this.notification.companyInviteNotification(
        userId,
        company.id,
        m.userId,
        m.role,
        "PENDING"
      );
    }
    return {
      members: Array.isArray(invitedMembers) ? invitedMembers : [],
    };
  }
  async searchMembersToInvite(
    userId: string,
    companyId: string,
    query: string,
    cursor: string | null,
    limit: number
  ) {
    const members = await this.companyRepo.searchMembersToInvite(
      userId,
      companyId,
      query,
      cursor,
      limit
    );
    let nextCursor: string | null = null;
    let hasMore = false;

    if (members.length > limit) {
      const nextItem = members.pop();
      nextCursor = nextItem?.id || null;
      hasMore = true;
    }
    return {
      members,
      nextCursor,
      hasMore,
    };
  }
  async getCompany(userId: string, companyId: string) {
    const company = await this.companyRepo.getCompany(userId, companyId);
    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    return company;
  }
  async removeMedia(
    id: string,
    companyId: string,
    url: string,
    type: CompanyDocumentType
  ) {
    const company = await this.companyRepo.findById(companyId);
    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const employee = await this.companyRepo.validateCompanyOwner(
      id,
      company.id
    );

    if (!employee) {
      throw new GraphQLError(
        "Only company owner/admin can perform this action",
        {
          extensions: { code: "FORBIDDEN" },
        }
      );
    }

    const deletedMedia = await this.companyRepo.removeMedia(company.id, type);
    if (deletedMedia) {
      await uploadService.deleteFile(url);
    }
    return deletedMedia;
  }
  async uploadDocuments(companyId: string, input: any) {
    const { document, name } = input;

    const company = await this.companyRepo.findById(companyId);

    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const existingDocsForType = (company.companyDocuments ?? [])
      .filter((d: any) => d.type === name)
      .sort(
        (a: any, b: any) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    const latest = existingDocsForType[0];

    if (latest?.status === CompanyDocumentStatus.APPROVED) {
      throw new GraphQLError(
        `${name} is already approved and cannot be re-uploaded.`,
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }

    if (
      latest &&
      (latest.status === CompanyDocumentStatus.PENDING ||
        latest.status === CompanyDocumentStatus.REJECTED)
    ) {
      for (const doc of existingDocsForType) {
        if (doc?.url) {
          await uploadService.deleteFile(doc.url);
        }
      }
      await this.companyRepo.deleteCompanyDocumentsByType(company.id, name, [
        CompanyDocumentStatus.PENDING,
        CompanyDocumentStatus.REJECTED,
      ]);
    }

    const normalizedDoc = await uploadService.normalizeUploads(document);

    const resolvedDoc = await Promise.all(normalizedDoc);

    if (!resolvedDoc || resolvedDoc.length === 0) {
      throw new GraphQLError(`${name} required`, {
        extensions: { code: "BAD_USER_INPUT" },
      });
    }

    await uploadService.validateCompanyFileTypes(resolvedDoc, name);
    const fileUrl = await uploadService.handleCompanyDocumentUpload(
      resolvedDoc,
      name
    );
    const meta = resolvedDoc[0] ?? {};
    await this.companyRepo.updateCompanyDocuments(
      company.id,
      name,
      fileUrl.url,
      meta.mimetype ?? "application/octet-stream",
      0
    );
    return this.companyRepo.getCompanyDocumentsMedia(company.id);
  }
  async createCompany(id: string, input: any) {
    const validatedData = createCompanySchema.safeParse(input);
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        {
          extensions: { code: "BAD_USER_INPUT" },
        }
      );
    }


    const data: any = validatedData.data;
    const displayName = data.companyName.toLowerCase().replace(/\s+/g, "_");

    let logoUrl = null;
    let coverImageUrl = null;

    const [logoFile, coverImageFile] = await Promise.all([
      data.logo ? Promise.resolve(data.logo) : Promise.resolve(null),
      data.coverImage ? Promise.resolve(data.coverImage) : Promise.resolve(null),
    ]);

    if (logoFile) {
      if(
        data.logoCropWidth === undefined ||
        data.logoCropHeight === undefined
      ) {
        throw new GraphQLError("Logo requires crop width and height", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      logoUrl = await uploadService.handleUpload(
        logoFile,
        `company/${displayName}`,
        {
          type: "image",
          crop:
            data?.logoCropWidth && data?.logoCropHeight
              ? {
                  x: Number(data.logoCropX) || 0,
                  y: Number(data.logoCropY) || 0,
                  width: Number(data.logoCropWidth),
                  height: Number(data.logoCropHeight),
                }
              : undefined,
          forceSquare: true,
          resize: {
            width: 400,
            height: 400,
          },
        }
      );
    }
    if (coverImageFile) {
      if(
        data.coverCropWidth === undefined ||
        data.coverCropHeight === undefined
      ) {
        throw new GraphQLError("Cover image requires crop width and height", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      coverImageUrl = await uploadService.handleUpload(
        coverImageFile,
        `company/${displayName}`,
        {
          type: "image",
          crop:
            data?.coverCropWidth && data?.coverCropHeight
              ? {
                  x: Number(data.coverCropX) || 0,
                  y: Number(data.coverCropY) || 0,
                  width: Number(data.coverCropWidth),
                  height: Number(data.coverCropHeight),
                }
              : undefined,
          forceSquare: true,
          resize: {
            width: 1500,
            height: 500,
          },
        }
      );
    }
  
    const creator = await this.userRepo.findById(id);
    if (!creator) {
      throw new GraphQLError("User not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const existingUsername = await this.companyRepo.findByDisplayName(
      displayName
    );
    if (existingUsername) {
      const suggestions = await suggestCompanyDisplayNames(displayName);
      throw new GraphQLError("Company with this name already registered", {
        extensions: { code: "UNPROCESSABLE_ENTITY", suggestions },
      });
    }

    const existingCompany = await this.companyRepo.findByEmail(data.email);
    const existingUser = await this.userRepo.findByEmail(data.email);
    if (existingCompany || existingUser) {
      throw new GraphQLError("Company with this email already registered", {
        extensions: { code: "UNPROCESSABLE_ENTITY" },
      });
    }
    const companyData = {
      email: data.email,
      type: data.type,
      location: data.location,
      website: data.website,
      description: data.description,
      displayName: displayName,
      name: data.companyName,
      logo: logoUrl,
      coverImage: coverImageUrl,
    };
    const company = await this.companyRepo.createCompany(companyData);
    if (company) {
      await this.companyRepo.createEmployee({
        userId: id,
        companyId: company.id,
        role: CompanyEmployeeRole.ADMIN,
        status: CompanyEmployeeStatus.ACCEPTED,
      });
    }

    return company;
  }

  async updateCompany(userId: string, companyId: string, input: any) {
    const validatedData = updateCompanySchema.safeParse(input);
    if (!validatedData.success) {
      const issue = validatedData.error.issues[0];
      throw new GraphQLError(
        issue.message || `Invalid input for ${issue.path.join(".")}`,
        { extensions: { code: "BAD_USER_INPUT" } }
      );
    }

    const company = await this.companyRepo.findById(companyId);
    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    const employee = await this.companyRepo.validateCompanyOwner(userId, company.id);
    if (!employee) {
      throw new GraphQLError("You are not authorized", {
        extensions: { code: "UNAUTHORIZED" },
      });
    }

    const data: any = validatedData.data;
    const folderDisplayName = company.displayName;
    let logoUrl: string | null | undefined = undefined;
    let coverImageUrl: string | null | undefined = undefined;

    if (data?.logo) {
      const logoFile = await data.logo;
      if (
        data.logoCropWidth === undefined ||
        data.logoCropHeight === undefined
      ) {
        throw new GraphQLError("Logo requires crop width and height", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      logoUrl = await uploadService.handleUpload(logoFile, `company/${folderDisplayName}`, {
        type: "image",
        crop: {
          x: Number(data.logoCropX) || 0,
          y: Number(data.logoCropY) || 0,
          width: Number(data.logoCropWidth),
          height: Number(data.logoCropHeight),
        },
        forceSquare: true,
        resize: { width: 400, height: 400 },
      });
      if (company.logo) {
        await uploadService.deleteFile(company.logo);
      }
    }

    if (data?.coverImage) {
      const coverFile = await data.coverImage;
      if (
        data.coverCropWidth === undefined ||
        data.coverCropHeight === undefined
      ) {
        throw new GraphQLError("Cover image requires crop width and height", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      coverImageUrl = await uploadService.handleUpload(
        coverFile,
        `company/${folderDisplayName}`,
        {
          type: "image",
          crop: {
            x: Number(data.coverCropX) || 0,
            y: Number(data.coverCropY) || 0,
            width: Number(data.coverCropWidth),
            height: Number(data.coverCropHeight),
          },
          resize: { width: 1500, height: 500 },
        }
      );
      if (company.coverImage) {
        await uploadService.deleteFile(company.coverImage);
      }
    }

    const updatePayload: any = {};
    if (typeof data.companyName === "string") updatePayload.name = data.companyName;
    if (data.type !== undefined) updatePayload.type = data.type;
    if (data.location !== undefined) updatePayload.location = data.location;
    if (data.website !== undefined) updatePayload.website = data.website;
    if (data.description !== undefined) updatePayload.description = data.description;
    if (logoUrl !== undefined) updatePayload.logo = logoUrl;
    if (coverImageUrl !== undefined) updatePayload.coverImage = coverImageUrl;

    if (Object.keys(updatePayload).length === 0) {
      return company;
    }

    return this.companyRepo.updateCompany(company.id, updatePayload);
  }
}
