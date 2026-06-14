import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";



export const guestMiddleware = (req: Request, res: Response, next: NextFunction) => {

  if (res.locals.guestId) {
    return next();
  }

  let guestId = req.cookies?.guestId;

  if (!guestId) {
    guestId = uuidv4();

    res.cookie("guestId", guestId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
      sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
      domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
      path: "/",
      maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year
    });
  }
  res.locals.guestId = guestId;

  req.cookies = req.cookies || {};
  req.cookies.guestId = guestId;

  next();
};
