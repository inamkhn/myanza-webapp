import "express-session";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    activeProfile?: "USER" | "COMPANY";
    activeCompanyId?: string;
  }
}
