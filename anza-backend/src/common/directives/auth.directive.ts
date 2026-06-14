    import { GraphQLError } from "graphql";

    export class AuthDirective {
        public static async resolve(
            resolve: any,
            parent: any,
            args: any,
            context: any,
            info: any
        ) {
            // Extract directive arguments from schema
            const directive = info.parentType
                ?.getFields?.()[info.fieldName]
                ?.astNode?.directives?.find((d: any) => d.name.value === "auth");

            const requiresRoles =
                directive?.arguments?.find((arg: any) => arg.name.value === "roles")
                    ?.value?.values?.map((v: any) => v.value) || [];

            const requiresPermissions =
                directive?.arguments?.find((arg: any) => arg.name.value === "permissions")
                    ?.value?.values?.map((v: any) => v.value) || [];

            const emailVerifiedRequired =
                directive?.arguments?.find((arg: any) => arg.name.value === "emailVerified")
                    ?.value?.value || false;

            // 1️⃣ Check authentication
            if (!context.user) {
                throw new GraphQLError("Unauthorized", {
                    extensions: { code: "UNAUTHENTICATED" },
                });
            }
            //    console.log(context.user);
            // 2️⃣ Check if emailVerified is required
            if (emailVerifiedRequired && !context.user.emailVerified) {
                throw new GraphQLError("Please verify your email first.", {
                    extensions: { code: "EMAIL_NOT_VERIFIED" },
                });
            }
            if (
                requiresRoles.length &&
                !context.user.roles.some((r: { name: string }) => requiresRoles.includes(r.name))
            ) {
                throw new GraphQLError("You are not authorized to perform this action.", {
                extensions: { code: "FORBIDDEN" },
                });
            }
            return resolve(parent, args, context, info);
        }
    }
