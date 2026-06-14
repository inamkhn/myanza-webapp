import { identityVerification } from "@/utils/enum";
import { createSlice } from "@reduxjs/toolkit";

// ------------------------------
// COMPANY ITEM FOR USER
// ------------------------------
export interface UserCompanyItem {
  displayName: string;
  id: string;
  logo: string;
  name: string;
  verifiedBadge: boolean;
  status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED" | "INPROGRESS";
}

// ------------------------------
// MAIN USER PROFILE FROM REDUX
// ------------------------------
export interface UserProfile {
  blocked: boolean;
  identityVerificationStatus: identityVerification;
  displayName: string | undefined;
  __typename?: "UserProfile";
  id: string;
  username: string;
  name: string;
  email: string;
  profileImage: string | null;
  coverImage: string | null;
  bio: string | null;
  website: string | null;
  location: string | null;
  verifiedBadge: boolean;
  followers: number;
  following: number;
  createdAt: string;

  // IMPORTANT
  companies: UserCompanyItem[];
}

// ------------------------------
// COMPANY PROFILE FROM REDUX
// ------------------------------
export interface CompanyProfile {
  blocked: boolean;
  __typename?: "CompanyProfile";
  id: string;
  name: string;
  email: string;
  bio?: string | null;
  displayName: string;
  verifiedBadge: boolean;
  logo: string | null;
  coverImage: string | null;
  description: string | null;
  website: string | null;
  location: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED" | "INPROGRESS";
  followers: number;
  following: number;

  user: {
    id: string;
    name: string;
    profileImage: string | null;
    username: string;
    verifiedBadge: boolean;
  };

  username?: string;
  profileImage?: string | null;
}

// ------------------------------
// REDUX USER STATE ROOT TYPE
// ------------------------------
export interface AuthUser {
  profile: UserProfile | CompanyProfile;           // logged in user's profile
  companies: CompanyProfile[];    // user's owned companies
}

// ------------------------------
// REDUX STATE
// ------------------------------
interface NewMessageUser {
  name: string;
  username: string;
  profileImage: string;
  verifiedBadge: boolean;
}

interface AuthState {
  user: AuthUser | null;  // 🔥 FIXED: NOT ProfileResponse
  email: string;
  emailFrom: string;
  route: string;
  messageRequestUser: NewMessageUser | null;
}

const initialState: AuthState = {
  user: null,
  email: "",
  emailFrom: "",
  route: "",
  messageRequestUser: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
    },
    setEmail(state, action) {
      state.email = action.payload;
    },
    setEmailFrom(state, action) {
      state.emailFrom = action.payload;
    },
    setRoute(state, action) {
      state.route = action.payload;
    },
    setMessageUser(state, action) {
      state.messageRequestUser = action.payload;
    },

    clearUser(state) {
      state.user = null;
      state.email = "";
      state.route = "";
      state.messageRequestUser = null;
      state.emailFrom = "";
    },
    
  },
});

export const { setUser, clearUser, setEmail, setRoute, setMessageUser, setEmailFrom } =
  authSlice.actions;

export default authSlice.reducer;
