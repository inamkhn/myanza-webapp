import {
  CompanyDocumentStatus,
  CompanyEmployeeStatus,
  CompanyRole,
  CompanyStatus,
  CompanyType,
} from "@prisma/client";
import { prisma } from "../../prisma";
import { GraphQLError } from "graphql";
import { InviteStatus } from "./company.service";

enum CompanyDocumentType {
  REGISTRATION_CERTIFICATE = "REGISTRATION_CERTIFICATE",
  TAX_REGISTRATION_CERTIFICATE = "TAX_REGISTRATION_CERTIFICATE",
  ADDRESS_PROOF_CERTIFICATE = "ADDRESS_PROOF_CERTIFICATE",
  OTHER = "OTHER",
}
export class CompanyRepository {
  async deleteCompanyDocumentsByType(
    companyId: string,
    type: CompanyDocumentType,
    statuses?: CompanyDocumentStatus[]
  ) {
    return prisma.companyDocument.deleteMany({
      where: {
        companyId,
        type: type as any,
        ...(statuses && statuses.length > 0 ? { status: { in: statuses } } : {}),
      },
    });
  }
  async getBlockedCompanyDetails(companyIds: string[]) {
    return await prisma.company.findMany({
      where: {
        id: { in: companyIds }
      },
      select: {
        id: true,
        displayName: true,
        logo: true,
        name: true,
        verified: true,
        _count: {
          select: {
            followers: true,
            following: true,
          },
        },
      },
    })
  }
  async findCompaniesByCompanyNames(commentMentionedEntities: string[]) {
    return await prisma.company.findMany({
      where: {
        displayName: { in: commentMentionedEntities },
      },
      select: {
        id: true,
        displayName: true,
      },
    });
  }
  findCompanyById(entityId: string) {
    return prisma.company.findUnique({ where: { id: entityId } });
  }
  async findCompanyMember(memberId: string, companyId: string) {
    return await prisma.employee.findUnique({
      where: {
        userId_companyId: {
          userId: memberId,
          companyId: companyId,
        },
      },
    });
  }
  async chnageMemberRole(
    memberId: string,
    companyId: string,
    role: CompanyRole
  ) {
    return await prisma.employee.update({
      where: {
        userId_companyId: {
          userId: memberId,
          companyId: companyId,
        },
      },
      data: {
        role: role,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
            verified: true,
          },
        },
      },
    });
  }
  async getCompany(userId: string, companyId: string) {
    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        employees: {
          some: {
            userId,
            status: CompanyEmployeeStatus.ACCEPTED,
          },
        },
      },
      include: {
        companyDocuments: {
          orderBy: { updatedAt: "desc" },
        },
        employees: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
              },
            },
          },
        },
      },
    });
    if (!company) return null;
    return {
      ...company,
      companyDocuments: company.companyDocuments.map((d) => ({
        id: d.id,
        type: d.type,
        url: d.url,
        status: d.status,
        rejectionReason: d.rejectionReason,
        fileType: d.fileType,
        fileSize: d.fileSize,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    };
  }
  async findCompanyOwner(companyId: string) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        employees: {
          where: { role: CompanyRole.OWNER },
          include: { user: true },
        },
      },
    });

    if (!company || company.employees.length === 0) return null;
    return {
      owner: company.employees[0].user,
    };
  }
  async handleInvitation(
    userId: string,
    companyId: string,
    status: InviteStatus
  ) {
    const company = await prisma.company.update({
      where: { id: companyId },
      data: {
        employees: {
          update: {
            where: {
              userId_companyId: {
                userId: userId,
                companyId: companyId,
              },
            },
            data: {
              status: status,
            },
          },
        },
      },
      include: {
        employees: {
          where: { userId },
          include: {
            user: true,
          },
        },
      },
    });
    return company;
  }
  async removeMember(companyId: string, memberId: string) {
    return await prisma.employee.delete({
      where: {
        userId_companyId: {
          userId: memberId,
          companyId: companyId,
        },
      },
    });
  }
  async memberExists(userId: string, companyId: string) {
    return await prisma.employee.findFirst({
      where: {
        userId: userId,
        companyId: companyId,
      },
    });
  }
  async profile(userId: string, companyId: string) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        employees: {
          where: {
            userId: userId,
            status: CompanyEmployeeStatus.ACCEPTED,
          },
          include: {
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
                verified: true,
              },
            },
          },
        },
        _count: {
          select: {
            followers: true,
            following: true,
          },
        },
      },
    });
    if (!company) {
      throw new GraphQLError("Company not found", {
        extensions: { code: "BAD_REQUEST" },
      });
    }

    const {
      employees,
      _count,
      createdAt,
      updatedAt,
      ...companyData
    } = company;
    const companyMedia = await this.getCompanyDocumentsMedia(companyId);

    const result = {
      ...companyData,
      user: company?.employees?.[0]?.user || null,
      followers: company?._count?.followers,
      following: company?._count?.following,
      companyMedia,
    };
    return result;
  }
  async submitCompanyForVerification(companyId: string) {
    return await prisma.company.update({
      where: { id: companyId },
      data: { status: CompanyStatus.PENDING },
    });
  }
  async inviteMembers(
    companyId: string,
    inviteMembers: { userId: string; role: CompanyRole }[]
  ) {
    const userIds = inviteMembers.map((m) => m.userId);

    const existingEmployees = await prisma.employee.findMany({
      where: {
        companyId,
        userId: { in: userIds },
      },
      select: { userId: true },
    });

    const existingIds = new Set(existingEmployees.map((e) => e.userId));

    const newMembers = inviteMembers.filter((m) => !existingIds.has(m.userId));

    if (newMembers.length === 0) {
      return [];
    }

    await prisma.employee.createMany({
      data: newMembers.map((m) => ({
        userId: m.userId,
        companyId,
        role: m.role,
      })),
    });

    const createdEmployees = await prisma.employee.findMany({
      where: {
        userId: { in: newMembers.map((m) => m.userId) },
        companyId,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
          },
        },
      },
    });
    return createdEmployees || [];
  }
  async searchMembersToInvite(
    userId: string,
    companyId: string,
    query: string,
    cursor: string | null,
    limit: number
  ) {
    return await prisma.user.findMany({
      where: {
        AND: [
          {
            OR: [
              { username: { contains: query, mode: "insensitive" } },
              { name: { contains: query, mode: "insensitive" } },
            ],
          },
          {
            id: { not: userId },
          },
          {
            verified: true,
          },
          {
            employees: {
              none: {
                companyId,
              },
            },
          },
        ],
      },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      skip: cursor ? 1 : 0,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        name: true,
        profileImage: true,
        verified: true,
      },
    });
  }
  async removeMedia(companyId: string, type: CompanyDocumentType) {
    await prisma.companyDocument.deleteMany({
      where: {
        companyId,
        type: type as any,
      },
    });
    return this.getCompanyDocumentsMedia(companyId);
  }
  async validateCompanyOwner(userId: string, companyId: string) {
    const employee = await prisma.employee.findFirst({
      where: {
        userId,
        companyId,
        role: CompanyRole.ADMIN,
      },
    });
    return employee;
  }
  async updateCompanyDocuments(
    companyId: string,
    type: CompanyDocumentType,
    url: string,
    fileType = "application/octet-stream",
    fileSize = 0
  ) {
    return prisma.companyDocument.create({
      data: {
        companyId,
        type: type as any,
        url,
        fileType,
        fileSize,
      },
    });
  }

  async getCompanyDocumentsMedia(companyId: string) {
    const docs = await prisma.companyDocument.findMany({
      where: { companyId },
      orderBy: { updatedAt: "desc" },
      select: { type: true, url: true, status: true },
    });

    const firstDocByType = (type: CompanyDocumentType) =>
      docs.find((d) => d.type === (type as any));
    const firstByType = (type: CompanyDocumentType) =>
      firstDocByType(type)?.url ?? null;
    const firstStatusByType = (type: CompanyDocumentType) =>
      firstDocByType(type)?.status ?? null;
    const otherDocuments = docs
      .filter((d) => d.type === (CompanyDocumentType.OTHER as any))
      .map((d) => d.url);
    const otherDocumentsStatus = docs
      .filter((d) => d.type === (CompanyDocumentType.OTHER as any))
      .map((d) => d.status);

    return {
      id: companyId,
      registrationCertificate: firstByType(
        CompanyDocumentType.REGISTRATION_CERTIFICATE
      ),
      registrationCertificateStatus: firstStatusByType(
        CompanyDocumentType.REGISTRATION_CERTIFICATE
      ),
      taxRegistration: firstByType(
        CompanyDocumentType.TAX_REGISTRATION_CERTIFICATE
      ),
      taxRegistrationStatus: firstStatusByType(
        CompanyDocumentType.TAX_REGISTRATION_CERTIFICATE
      ),
      addressProof: firstByType(CompanyDocumentType.ADDRESS_PROOF_CERTIFICATE),
      addressProofStatus: firstStatusByType(
        CompanyDocumentType.ADDRESS_PROOF_CERTIFICATE
      ),
      otherDocuments: otherDocuments.length ? otherDocuments : null,
      otherDocumentsStatus: otherDocumentsStatus.length ? otherDocumentsStatus : null,
    };
  }
  async findById(companyId: string) {
    const company = await prisma.company.findUnique({
      where: {
        id: companyId,
      },
      include: {
        companyDocuments: true,
        employees: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                name: true,
                profileImage: true,
              },
            },
          },
        },
      },
    });
    return company;
  }
  async createEmployee(input: {
    userId: string;
    companyId: string;
    role: CompanyRole;
    status: CompanyEmployeeStatus | undefined;
  }) {
    return prisma.employee.create({
      data: {
        ...input,
      },
    });
  }
  async createCompany(input: {
    email: string;
    displayName: string;
    type: CompanyType;
    location: string;
    website: string;
    description: string;
    name: string;
    logo: string | null;
    coverImage: string | null;
  }) {
    return prisma.company.create({
      data: {
        ...input,
        status: CompanyStatus.INPROGRESS,
      },
    });
  }
  async updateCompany(
    companyId: string,
    data: Partial<{
      name: string;
      type: CompanyType;
      location: string | null;
      website: string | null;
      description: string;
      logo: string | null;
      coverImage: string | null;
    }>
  ) {
    return prisma.company.update({
      where: { id: companyId },
      data,
    });
  }
  async findByEmail(email: string) {
    return prisma.company.findUnique({ where: { email } });
  }
  async findByUsername(displayName: string) {
    return prisma.company.findUnique({ where: { displayName } });
  }
  async findByDisplayName(displayName: string) {
    return prisma.company.findUnique({ where: { displayName } });
  }
}
