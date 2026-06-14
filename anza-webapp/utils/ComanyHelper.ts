export const mapCompanyToStore = (company: any) => {
    // STEP 1 DATA MAPPING
    const step1Data = {
      id: company.id,
      name: company.name,
      displayName: company.displayName ?? null,
      email: company.email ?? null,
      description: company.description ?? null,
      handle: company.username ?? null, // if you have username field
      location: company.location ?? null,
      website: company.website ?? null,
      logo: company.logo ?? null,
      employees: company.employees ?? [],
      __typename: company.__typename,
      type: company.type ?? null,
    };
  
    // STEP 2 DOCUMENTS (if exists)
    const step2Documents = {
      registrationCertificate: company.companyMedia?.registrationCertificate ?? null,
      taxRegistration: company.companyMedia?.taxRegistration ?? null,
      addressProof: company.companyMedia?.addressProof ?? null,
      otherDocuments: company.companyMedia?.otherDocuments ?? null,
    };
  
    // STEP 3 INVITES
    const step3Invites = (company.employees || []).map((emp: any) => ({
      id: emp.id,
      email: emp.user?.email ?? "",
      role: emp.role,
      status: emp.status,
    }));
  
    return { step1Data, step2Documents, step3Invites };
  };
  