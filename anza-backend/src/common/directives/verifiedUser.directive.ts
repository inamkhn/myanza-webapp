import { GraphQLError } from "graphql";
import { prisma } from "../../prisma";
import { UserVerificationStatus } from "@prisma/client";

export class VerifiedUserDirective {
  public static async resolve(
    resolve: any,
    parent: any,
    args: any,
    context: any,
    info: any
  ) {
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

    const verification = await prisma.userVerification.findFirst({
      where: { userId: context.user.id , status: UserVerificationStatus.VERIFIED},
      orderBy: { createdAt: "desc" },
      select: { status: true },
    });

    if (!verification || verification.status !== UserVerificationStatus.VERIFIED) {
      throw new GraphQLError("You are not verified. Please verify your identity to continue.", {
        extensions: { code: "USER_NOT_VERIFIED" },
      });
    }
    return resolve(parent, args, context, info);
  }
}


