import { v4 as uuidv4 } from "uuid";
import { resolveUserFromToken } from "./resolveUserFromToken";
import { GraphQLError } from "graphql";
import { NotificationChannel } from "../common/enums/entity-type.enum";

export interface AuthUser {
  id: number;
  email: string;
}

export const appMiddleware = async (req: any, res: any) => {
  const token = req.cookies?.['access-token'];

  if (!token) {
    let guestId = req.cookies?.guestId;
    if (!guestId) {
      guestId = uuidv4();
      res.cookie("guestId", guestId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
        sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
        domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
        maxAge: 24 * 60 * 60 * 1000,
        path: "/",
      });
    }
  } else {
    const { user, tokenVersion } = await resolveUserFromToken(token) ?? {};
    if(!user){
      return null
    }
    if (user && user.scope && user.scope !== NotificationChannel.APP) {
      throw new GraphQLError("You are not authorized to access this resource.", {
        extensions: { code: "UNAUTHENTICATED" },
      });
    }
    if(tokenVersion !== user?.tokenVersion){
      throw new GraphQLError("Session expired. Please login again.", {
        extensions: { code: "UNAUTHENTICATED" },
      });
    }
    if (user) {
      return user;
    }
    return null;
  }
  return null;
};
