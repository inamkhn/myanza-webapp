import crypto from "crypto";
import { setCookie } from "../common/cookie/cookie";

export async function deviceMiddleware(req: any, res: any, next: any) {
  let hostDeviceId = req.cookies['_host-did'];
  if (!hostDeviceId) {
    hostDeviceId = crypto.randomBytes(32).toString("hex");
    const COOKIE_NAME = "_host-did"
    await setCookie(res, COOKIE_NAME, hostDeviceId, { maxAge: 365 * 24 * 60 * 60 * 1000 }); // 1 year
  }
  next();
}
