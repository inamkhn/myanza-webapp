import { GraphQLError } from "graphql";
import { prisma } from "../../prisma";

export class VerificationSessionDirective {
  public static async resolve(
    resolve: any,
    parent: any,
    args: any,
    context: any,
    info: any
  ) {
    // Must be authenticated first
    if (!context.user?.id) {
      throw new GraphQLError("Unauthorized", {
        extensions: { code: "UNAUTHENTICATED" },
      });
    }

    const isSuperAdmin = Array.isArray(context.user?.roles)
      ? context.user.roles.some((r: any) => r?.name === "SUPER_ADMIN")
      : false;
    if (isSuperAdmin) {
      return resolve(parent, args, context, info);
    }

    const req = context.req;
    const deviceId = req.cookies['_host-did'];
    const sessionId = req.cookies['_host_id'];

    const identityVerificationSession = await prisma.verificationSession.findFirst({
      where: {
        userId: context.user.id,
        revokedAt: null,
        deviceId: deviceId,
        sessionId: sessionId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!identityVerificationSession) {
      throw new GraphQLError("Identity verification is required to perform this action", {
        extensions: { code: "IDENTITY_VERIFICATION_REQUIRED" },
      });
    }
    return resolve(parent, args, context, info);
  }
}


