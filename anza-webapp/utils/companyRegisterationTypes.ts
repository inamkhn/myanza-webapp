// Step 1 Types
export interface CreateCompanyInput {
    name: string;
    displayName: string;
    email: string;
    type: string ;
    website: string | null;
    location: string;
    logo: string | null;
    description: string;
  }
  // ---------- RESPONSE TYPES ----------
  export interface CreateCompanyResponse {
    createCompany: {
      id: string;
      name: string;
      displayName: string | null;
      email: string | null;
      description: string | null;
      handle: string | null;
      location: string | null;
      website: string | null;
      logo: string | null;
      __typename: string;
      type: string
      employees: {
        id: string;
        role: string;
        user: {
          id: string;
          name: string;
          profileImage: string | null;
          username: string;
          verified: boolean;
        };
      }[];
    };
  }
  
//   Step 2 Types

export const DocumentTypes = {
    REGISTRATION_CERTIFICATE: "REGISTRATION_CERTIFICATE",
    TAX_REGISTRATION_CERTIFICATE: "TAX_REGISTRATION_CERTIFICATE",
    ADDRESS_PROOF_CERTIFICATE: "ADDRESS_PROOF_CERTIFICATE",
  } as const;
  
  export type DocumentType =
    (typeof DocumentTypes)[keyof typeof DocumentTypes];

export interface UploadDocumentInput {
  document: File;
  name: DocumentType;
}
// Response
export interface UploadedDocument {
    id: string;
    registrationCertificate?: string | null;
    taxRegistration?: string | null;
    addressProof?: string | null;
    otherDocuments?: string[] | null;
  }
  
  export interface UploadDocumentsResponse {
    uploadDocuments: UploadedDocument;
  }
  
  // Variables for Apollo
  export interface UploadDocumentsVariables {
    companyId: string;
    input: UploadDocumentInput;
  }

//   Step 3
// ---------------------------
// Search Member Query Types
// ---------------------------

// Single member returned
export interface SearchMember {
    id: string;
    name: string;
    profileImage: string | null;
    username: string;
    verified: boolean;
  }
  
  // Response shape from API
  export interface SearchMembersResponse {
    searchMembersToInvite: {
      hasMore: boolean;
      members: SearchMember[];
      nextCursor: string | null;
    };
  }
  
  // Variables required by API
  export interface SearchMembersVariables {
    companyId: string;
    query?: string;
    cursor?: string;
    limit?: number;
  }

  // invite member input
export interface InviteMemberInput {
    userId: string;
    role: string;
  }
  
  // mutation response
  export interface InviteMembersResponse {
    inviteMembers: {
      members: {
        id: string;
        role: string;
        status: string;
        user: {
          profileImage: string | null;
          username: string;
          verified: boolean;
        };
      }[];
    };
  }
  
  export interface InviteMembersVariables {
    companyId: string;
    inviteMembers: InviteMemberInput[];
  }
//   Submit
export interface SubmitCompanyResponse {
    submitCompanyForApproval: {
      message: string;
      success: boolean;
    };
  }
  
  export interface SubmitCompanyVariables {
    companyId: string;
  }

  // Variables for the subscription
export interface CompanyRegistrationSubscriptionVariables {
  userId?: string;
}

// Response for the subscription
export interface CompanyRegistrationSubscriptionResponse {
  company: {
    displayName: string | null;
    name: string;
    logo: string | null;
    verified: boolean;
    id: string
    status: string
  } | null;
}


// Get company Detail Typess
export interface CompanyEmployeeUser {
  id: string;
  name: string;
  profileImage: string | null;
  username: string;
  verified: boolean;
}

export interface CompanyEmployee {
  id: string;
  role: string;
  status: string;
  user: CompanyEmployeeUser;
}

export interface CompanyMedia {
  id: string;
  addressProof: string | null;
  registrationCertificate: string | null;
  taxRegistration: string | null;
}

export interface GetCompanyResponse {
  getCompany: {
    id: string;
    name: string;
    displayName: string;
    email: string;
    description: string | null;
    location: string | null;
    logo: string | null;
    type: string;
    website: string | null;
    status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED" | "INPROGRESS";
    employees: CompanyEmployee[];
    companyMedia: CompanyMedia[];
  };
}

export interface GetCompanyVars {
  getCompanyId: string;
}

// types for remove media mutation
export interface RemoveCompanyMediaResponse {
  removeMedia: {
    registrationCertificate?: string | null;
    taxRegistration?: string | null;
    addressProof?: string | null;
    otherDocuments?: string[] | null;
    id: string;
  };
}

export interface RemoveCompanyMediaVariables {
  companyId: string;
  url: string;
  type?: "REGISTRATION_CERTIFICATE" | "TAX_REGISTRATION_CERTIFICATE" | "ADDRESS_PROOF_CERTIFICATE";
}


  
  