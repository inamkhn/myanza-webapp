import { UserVerificationStatus, VerificationAttemptType } from "../../../common/enums/entity-type.enum";
import { prisma } from "../../../prisma";

export class ApprovalRepository {
  async getVerificationDashboardStats() {
    const result = await prisma.$queryRaw<
    {
      totalUsers: number;
      totalPending: number;
      totalRejected: number;
      totalApproved: number;
    }[]
  >`
    WITH latest_verification AS (
        SELECT DISTINCT ON ("userId")
            "userId",
            status
        FROM "UserVerification"
        ORDER BY "userId", "createdAt" DESC
    )

    SELECT
        COUNT(*) AS "totalUsers",

        COUNT(*) FILTER (WHERE status = 'PENDING'::"UserVerificationStatus")::int
            AS "totalPending",

        COUNT(*) FILTER (WHERE status = 'REJECTED'::"UserVerificationStatus")::int
            AS "totalRejected",

        COUNT(*) FILTER (WHERE status = 'VERIFIED'::"UserVerificationStatus")::int
            AS "totalApproved"

    FROM latest_verification
    WHERE status != 'INPROGRESS'::"UserVerificationStatus";
  `;
    return result[0];
  }
  async getUserVerification(verificationId: string) {
    return await prisma.userVerification.findUnique({
      where: {
        id: verificationId,
        status: { notIn: [UserVerificationStatus.INPROGRESS] },
      },
      select: { id: true, status: true, userId: true, updatedAt: true, reviewedBy: {
        select: {
          id: true,
          username: true,
          email: true,
        },
      } },
    });
  }

  async getApprovalStats() {
    // Execute user and company queries in parallel
    const [userStats, companyStats] = await Promise.all([
      // Get all user verification counts grouped by status in one query
      prisma.userVerification.groupBy({
        by: ["status"],
        _count: {
          status: true,
        },
      }),
      // Get all company counts grouped by status in one query
      prisma.company.groupBy({
        by: ["status"],
        _count: {
          status: true,
        },
      }),
    ]);

    // Extract counts from grouped results
    const pendingUsers =
      userStats.find((s) => s.status === "PENDING")?._count.status || 0;
    const totalApproved =
      userStats.find((s) => s.status === "VERIFIED")?._count.status || 0;
    const totalRejected =
      userStats.find((s) => s.status === "REJECTED")?._count.status || 0;
    const pendingCompanies =
      companyStats.find((s) => s.status === "PENDING")?._count.status || 0;

    return {
      pendingUsers,
      pendingCompanies,
      totalApproved,
      totalRejected,
    };
  }

  async getUserVerifications(
    cursor: string | null,
    limit: number,
    filter: string,
    search?: string,
  ) {
    // Build where conditions for parameterized query
    // Cast string literal to enum type for PostgreSQL comparison
    const conditions: string[] = ["uv.status != 'INPROGRESS'::\"UserVerificationStatus\""];
    const params: (string | number | Date)[] = [];
    let paramIndex = 1;

    // Add status filter
    if (filter !== "ALL") {
      // Cast the parameter to UserVerificationStatus enum type for PostgreSQL
      conditions.push(`uv.status = $${paramIndex}::"UserVerificationStatus"`);
      params.push(filter);
      paramIndex++;
    }

    // Add search functionality
    if (search && search.trim()) {
      conditions.push(
        `(u.name ILIKE $${paramIndex} OR u.email ILIKE $${paramIndex})`,
      );
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Add cursor condition - optimized to avoid subquery
    let cursorDate: Date | null = null;
    if (cursor) {
      // Get cursor date in a separate efficient query
      const cursorRecord = await prisma.userVerification.findUnique({
        where: { id: cursor },
        select: { createdAt: true },
      });

      if (cursorRecord) {
        cursorDate = cursorRecord.createdAt;
        conditions.push(`uv."createdAt" < $${paramIndex}`);
        params.push(cursorDate);
        paramIndex++;
      }
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Single query to get both count and data - using parameterized query to prevent SQL injection
    const query = `
            WITH filtered_data AS (
                SELECT 
                    uv.id,
                    uv.status,
                    uv."createdAt",
                    uv."updatedAt",
                    u.id as "userId",
                    u.name as "name",
                    u.username as "username",
                    u.email as "userEmail",
                    u."profileImage" as "userProfileImage",
                    va."deviceName" as "deviceName",
                    va."attemptType" as "attemptType",
                    COUNT(*) OVER() as total_count
                FROM "UserVerification" uv
                INNER JOIN "User" u ON uv."userId" = u.id
                LEFT JOIN "VerificationAuditLog" va ON uv.id = va."userVerificationId"
                ${whereClause}
                ORDER BY uv."createdAt" DESC, uv.id DESC
                LIMIT $${paramIndex}
            )
            SELECT * FROM filtered_data
        `;

    params.push(limit + 1);

    interface RawVerificationRow {
      id: string;
      status: string;
      createdAt: Date;
      updatedAt: Date;
      userId: string;
      name: string;
      username: string;
      userEmail: string;
      userProfileImage: string | null;
      deviceName: string | null;
      attemptType: string | null;
      total_count: string;
    }

    const result = await prisma.$queryRawUnsafe<RawVerificationRow[]>(
      query,
      ...params,
    );

    const totalCount = result.length > 0 ? parseInt(result[0].total_count) : 0;
    const hasMore = result.length > limit;
    const items = hasMore ? result.slice(0, limit) : result;
    const nextCursor = hasMore ? items[items.length - 1].id : null;

    // Transform raw query results to match expected format
    const verifications = items.map((row) => ({
      id: row.id,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      user: {
        id: row.userId,
        name: row.name,
        username: row.username,
        email: row.userEmail,
        profileImage: row.userProfileImage,
      },
      deviceName: row.deviceName,
      attemptType: row.attemptType as VerificationAttemptType,
    }));

    return {
      verifications,
      nextCursor,
      hasMore,
      totalCount,
    };
  }

  async getVerificationDetails(verificationId: string) {
    const result = await prisma.userVerification.findUnique({
      where: { id: verificationId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            profileImage: true,
            location: true,
            verificationData: {
              select: {
                id: true,
                type: true,
                documentUrl: true,
                createdAt: true,
                faceImages: {
                  select: {
                    id: true,
                    angle: true,
                    url: true,
                    createdAt: true,
                  },
                },
              },
            },
          },
        },
        reviewedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            profileImage: true,
          },
        },
      },
    });

    if (!result) {
      throw new Error("Verification not found");
    }

    const allDocuments = result.user.verificationData;
    const verificationDocuments = allDocuments.filter(
      (doc: any) => doc.type !== "FACE_IMAGE",
    );
    const allFaceImages = allDocuments.flatMap((doc: any) => doc.faceImages);

    return {
      verification: result,
      documents: verificationDocuments,
      faceImages: allFaceImages,
    };
  }

  async approveVerification(
    verificationId: string,
    salt: string,
    hash: string,
    hmacLookup: string,
    reviewerId: string,
  ) {
    const updatedVerification = await prisma.userVerification.update({
      where: { id: verificationId },
      data: {
        cnicSalt: salt,
        cnicHash: hash,
        hmacLookup: hmacLookup,
        status: UserVerificationStatus.VERIFIED,
        reviewedBy: {
          connect: {
            id: reviewerId,
          },
        },
      },
    });
    console.log('updatedVerification', updatedVerification);
    return updatedVerification;
  }

  async rejectVerification(
    verificationId: string,
    rejectionReason: string,
    reviewNote: string,
    reviewerId: string,
  ) {
    return await prisma.userVerification.update({
      where: { id: verificationId },
      data: {
        status: UserVerificationStatus.REJECTED,
        rejectionReason: rejectionReason,
        reviewNote: reviewNote,
        reviewedBy: {
          connect: {
            id: reviewerId,
          },
        },
      },
    });
  }

  async getVerificationDetailsByStatus(
    verificationId: string,
    status: string,
  ) {
    // Verify the status matches
    const result = await prisma.userVerification.findUnique({
      where: { id: verificationId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            profileImage: true,
            location: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            profileImage: true,
          },
        },
        revokedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            profileImage: true,
          },
        },
      },
    });

    if (!result) {
      throw new Error("Verification not found");
    }

    // Verify status matches
    if (result.status !== status) {
      throw new Error(
        `Verification status mismatch. Expected ${result.status} but got ${status}`,
      );
    }

    return result;
  }
}
