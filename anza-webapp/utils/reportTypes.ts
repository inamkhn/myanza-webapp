export interface ReportSubcategory {
  id: string;
  name: string;
}

export interface ReportCategory {
  id: string;
  name: string;
  subcategories: ReportSubcategory[];
}

export interface GetReportDataVars {
  entityType: "USER" | "COMPANY" | "POST" | "COMMENT";
}

export interface GetReportData {
  getReportCategory: ReportCategory[];
}

// reportPost Mutation Types
export interface ReportPostResponse {
  reportPost: {
    message: string;
  };
}

export interface ReportPostVariables {
  postId: string;
  reasonId: string;
}

export interface NotInterestedPostResponse {
  notInterestedPost: {
    postId: string;
    success: boolean;
  };
}

export interface NotInterestedPostVariables {
  postId: string;
}