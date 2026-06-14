import { NotificationChannel } from "../common/enums/entity-type.enum";
import { resolveUserFromToken } from "./resolveUserFromToken";
import { GraphQLError } from "graphql";

export interface AuthUser {
  id: number;
  email: string;
}

export const dashboardMiddleware = async (req: any, res: any) => {
  const token = req.cookies?.['dashboard-access-token'];

  if (!token) {
    return null;
  }

  const user = await resolveUserFromToken(token);

  if (user && user.user.scope && String(user.user.scope) !== String(NotificationChannel.DASHBOARD)) {
    throw new GraphQLError("You are not authorized to access this resource.", {
      extensions: { code: "UNAUTHENTICATED" },
    });
  }
  
  return user?.user || null;
};
