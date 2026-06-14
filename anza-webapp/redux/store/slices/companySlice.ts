// redux/slices/companyRegistrationSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

// Employee type
export interface Employee {
  id: string;
  role: string;
  status?: string;
  user: {
    id: string;
    name: string;
    username: string;
    profileImage: string | null;
    verifiedBadge: boolean;
  };
}

// Step 2: Uploaded documents
export interface CompanyDocuments {
  id?: string;
  registrationCertificate?: string | null;
  taxRegistration?: string | null;
  addressProof?: string | null;
  otherDocuments?: string[] | null;
}

// Step 1: Company info
export interface CompanyStep1 {
    id: string;
    name: string;
    displayName: string | null;
    email: string | null;
    description: string | null;
    handle: string | null;
    location: string | null;
    website: string | null;
    logo: string | null;
    employees: Employee[]; // your type
    __typename: string; // ✅ required
    type: string
  }

// Step 3: Invited users
export interface CompanyInvites {
  id: string;
  email: string;
  role: string;
  status?: string;
}

// Slice state
interface CompanyRegistrationState {
  step1Data: CompanyStep1 | null;
  step1Completed: boolean;
  step2Documents: CompanyDocuments | null;
  step2Completed: boolean;
  step3Invites: CompanyInvites[];
  step3Completed: boolean;
  isSubmitted?: boolean
}

const initialState: CompanyRegistrationState = {
  step1Data: null,
  step1Completed: false,
  step2Documents: null,
  step2Completed: false,
  step3Invites: [],
  step3Completed: false,
  isSubmitted: false
};

const companyRegistrationSlice = createSlice({
  name: "companyRegistration",
  initialState,
  reducers: {
    // Step 1
    setStep1Data(state, action: PayloadAction<CompanyStep1>) {
      state.step1Data = action.payload;
      state.step1Completed = true;
    },
    clearStep1Data(state) {
      state.step1Data = null;
      state.step1Completed = false;
    },

    // Step 2
    setStep2Documents(state, action: PayloadAction<CompanyDocuments>) {
      state.step2Documents = action.payload;
      state.step2Completed = true;
    },
    clearStep2Documents(state) {
      state.step2Documents = null;
      state.step2Completed = false;
    },

    // Step 3
    setStep3Invites(state, action: PayloadAction<CompanyInvites[]>) {
      state.step3Invites = action.payload;
      state.step3Completed = true;
    },
    addStep3Invite(state, action: PayloadAction<CompanyInvites>) {
      state.step3Invites.push(action.payload);
    },
    setIsSubmitted(state, action){
        state.isSubmitted = action.payload
    },
    clearStep3Invites(state) {
      state.step3Invites = [];
      state.step3Completed = false;
    },

    // Clear all registration
    clearAllSteps(state) {
      state.step1Data = null;
      state.step1Completed = false;
      state.step2Documents = null;
      state.step2Completed = false;
      state.step3Invites = [];
      state.step3Completed = false;
      state.isSubmitted = false
    },
  },
});

export const {
  setStep1Data,
  clearStep1Data,
  setStep2Documents,
  clearStep2Documents,
  setStep3Invites,
  addStep3Invite,
  clearStep3Invites,
  setIsSubmitted,
  clearAllSteps,
} = companyRegistrationSlice.actions;

export default companyRegistrationSlice.reducer;
