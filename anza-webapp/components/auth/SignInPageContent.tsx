"use client";
import Button from "@/components/button";
import Input from "@/components/common/input";
import { useRouter } from "next/navigation";
import { gql } from "@apollo/client";
import { useState } from "react";
import client from "@/lib/apollo-client";
import { ProfileData } from "@/utils/types";
import { useDispatch, useSelector } from "react-redux";
import {  setUser } from "@/redux/store/slices/authSlices";
import { setEmail } from "@/redux/store/slices/authSlices";
import { RootState } from "@/redux/store";
import { PROFILE_QUERY } from "@/lib/graphql/apis";
import { identityVerification as IdentityVerificationEnum } from "@/utils/enum";
import { NewAnzaLogoStable } from "../icons";

interface LoginResponse {
  login: {
    user: {
      id: string;
      identityVerificationStatus: IdentityVerificationEnum;
      username: string;
    };
    requiresApproval?: boolean | null;
    approvalToken?: string | null;
    message?: string | null;
    trustedDeviceName?: string | null;
    approvalRequestedAt?: string | null;
    approvalExpiresAt?: string | null;
  };
}
// this is comment

const LOGIN = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      user {
        id
        identityVerificationStatus
        username
      }
      requiresApproval
      approvalToken
      message
      trustedDeviceName
      approvalRequestedAt
      approvalExpiresAt
    }
  }
`;

interface GraphQLError {
  message: string;
  extensions?: {
    code?: string;
  };
}

interface ApolloError {
  graphQLErrors?: GraphQLError[];
  networkError?: Error;
  message?: string;
  bodyText?: string;
}

interface SignInPageContentProps {
  onLoginSuccess?: () => void;
  showSmallLogo?: boolean;
}

export default function SignInPageContent({
  onLoginSuccess,
  showSmallLogo = true,
}: SignInPageContentProps) {
  const navigate = useRouter();
  const [email, setUserEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const dispatch = useDispatch();
  const savedRoute = useSelector((state: RootState) => state.auth.route);

  // ✅ Function to proceed with login (fetch profile and redirect)
  const proceedWithLogin = async (step: string) => {
    try {
      const { data } = await client.query<ProfileData>({
        query: PROFILE_QUERY,
        fetchPolicy: "no-cache", // ✅ Ensure fresh data
      });

      if (data) {
        // ✅ Save user in Redux
        dispatch(setUser(data));
        onLoginSuccess?.();
        // ✅ Redirect to home page
        if (step === "Step 1") {
          navigate.push("/identity-verificcation");
        } else {
          // ✅ Check for saved deactivate token
          const deactivateToken = localStorage.getItem("deactivate_token");
          const deletePermanently = localStorage.getItem("delete_permanently");
          let targetRoute = savedRoute || "/";

          const deletePermanentlyValue =
            deletePermanently === "true" ? true : false;

          // If deactivate token exists, redirect to deactivate page with token
          if (deactivateToken && deletePermanently) {
            targetRoute = `/settings/deactivate?token=${deactivateToken}&deletePermanently=${deletePermanentlyValue}`;
            localStorage.removeItem("deactivate_token"); // Clear token after use
            localStorage.removeItem("delete_permanently");
          }

          // ✅ Refresh the whole app after login (only once)
          // Use window.location for full page refresh
          // Small delay to ensure Redux state is saved
          setTimeout(() => {
            window.location.href = targetRoute;
          }, 50);
        }
      } else {
        console.warn("No user data found in ME_QUERY response:", data);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
      interface GraphQLError {
        message?: string;
      }

      interface ApolloError {
        graphQLErrors?: GraphQLError[];
        message?: string;
      }

      let message: string | null = null;
      if (typeof err === "object" && err !== null) {
        const apolloError = err as ApolloError;
        if (
          "graphQLErrors" in apolloError &&
          Array.isArray(apolloError.graphQLErrors)
        ) {
          message = apolloError.graphQLErrors?.[0]?.message ?? null;
        }
        if (
          !message &&
          "message" in apolloError &&
          typeof apolloError.message === "string"
        ) {
          message = apolloError.message;
        }
      }

      if (message === "Please verify your email first.") {
        dispatch(setEmail(email));
        navigate.push("/verify-email");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      // ✅ Step 1: Perform Login Mutation
      const loginResponse = await client.mutate<LoginResponse>({
        mutation: LOGIN,
        variables: { input: { email, password } },
      });

      const loginData = loginResponse.data?.login;
      // ✅ identityVerification is inside user object, not at login level
      const userIdentityVerification =
        loginData?.user?.identityVerificationStatus ?? null;

      // If backend requires device approval, redirect to wait screen (no profile fetch yet).
      if (loginData?.requiresApproval) {
        if (loginData?.approvalToken) {
          const trustedDeviceName = loginData?.trustedDeviceName ?? "";
          const approvalRequestedAt = loginData?.approvalRequestedAt ?? "";
          const approvalExpiresAt = loginData?.approvalExpiresAt ?? "";
          navigate.push(
            `/security/wait-approval?approvalToken=${encodeURIComponent(
              loginData.approvalToken,
            )}&deviceName=${encodeURIComponent(
              trustedDeviceName,
            )}&requestedAt=${encodeURIComponent(
              approvalRequestedAt,
            )}&expiresAt=${encodeURIComponent(approvalExpiresAt)}`,
          );
          return;
        }
        setError(
          loginData?.message ||
            "This sign-in requires approval, but no approval token was provided.",
        );
        return;
      }

      // ✅ Check if identity verification is NOT_APPLICABLE
      // Convert to string for comparison to handle type mismatches
      const verificationStatus = String(userIdentityVerification);
      if (
        verificationStatus ===
          IdentityVerificationEnum.PENDING_IDENTITY_VERIFICATION ||
        verificationStatus === "PENDING_IDENTITY_VERIFICATION"
      ) {
        // Show modal for phrase verification - redirect to identity verification page
        await proceedWithLogin("Step 1");

        return; // ✅ Return early to prevent proceeding with login
      } else {
        // ✅ Step 2: Fetch Current User (ME Query) - proceed normally
        await proceedWithLogin("Step 2");
      }
    } catch (err) {
      const error = err as ApolloError;
      console.error("Apollo Error Object:", JSON.stringify(error, null, 2));

      let errorHandled = false;

      // Case 1: Normal Apollo graphQLErrors
      if (error.graphQLErrors?.length) {
        error.graphQLErrors.forEach((gqlErr: GraphQLError) => {
          const code = gqlErr.extensions?.code;
          if (code === "EMAIL_NOT_VERIFIED") {
            navigate.push("/verify-email");
            errorHandled = true;
          } else if (code === "UNAUTHENTICATED") {
            navigate.push("/verify-email");
            dispatch(setEmail(email));
            errorHandled = true;
          } else if (code === "UNAUTHORIZED") {
            // ✅ Show backend error message
            setError(gqlErr.message || "Invalid credentials");
            errorHandled = true;
          }
        });
      }
      // Case 2: Fallback when Apollo wraps it as ServerError
      if (!errorHandled && error.bodyText) {
        try {
          const parsed = JSON.parse(error.bodyText) as {
            errors?: GraphQLError[];
          };
          const gqlErrors = parsed?.errors || [];
          gqlErrors.forEach((gqlErr: GraphQLError) => {
            const code = gqlErr.extensions?.code;
            if (code === "EMAIL_NOT_VERIFIED") {
              navigate.push("/verify-email");
              errorHandled = true;
            } else if (code === "UNAUTHENTICATED") {
              navigate.push("/verify-email");
              dispatch(setEmail(email));
              errorHandled = true;
            }
          });
        } catch (parseErr) {
          console.error("Failed to parse bodyText:", parseErr);
        }
      }

      if (!errorHandled) {
        if (error?.graphQLErrors?.length) {
          setError(error.graphQLErrors[0].message); // <-- direct GraphQL error
        } else if (error?.networkError) {
          setError("Network error, please try again");
        } else {
          if (error.message === "Please verify your email first.") {
            dispatch(setEmail(email));
            setError(error.message || "Something went wrong");
            setTimeout(() => {
              navigate.push("/verify-email");
            }, 1000);
          } else {
            setError(error.message || "Something went wrong");
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="w-full flex flex-col items-stretch gap-6 md:gap-8 py-2 md:py-4 px-2 md:px-4">
        {showSmallLogo ? (
          <div className="flex flex-col items-center gap-3">
            <NewAnzaLogoStable width={56} height={56} />
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[560px] mx-auto px-1 md:p-0"
        >
          <div className="w-full flex flex-col gap-5">
          <Input
            type="email"
            name="email"
            value={email}
            placeholder="Email"
            onChange={(e) => setUserEmail(e.target.value)}
            className="text-gray-800 bg-[#EEF2FF] border-[#C6C6C6] placeholder:text-gray-400"
          />
          <Input
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="text-gray-800 bg-[#EEF2FF] border-[#C6C6C6] placeholder:text-gray-400"
          />
        </div>
        <div className="mt-1 mb-3 flex justify-end font-sans">
          <button
            onClick={() => navigate.push("/find-account")}
            type="button"
            className="text-[#3F51B5] text-sm font-medium cursor-pointer hover:underline"
          >
            Forgot password?
          </button>
        </div>
        <Button
          type="submit"
          className="w-full bg-[#3F51B5] hover:scale-105 text-white font-semibold py-2 md:py-3 px-4 rounded-[40px]"
        >
          {loading ? "Signing In..." : "Sign In"}
        </Button>
        {error && <p className="text-red-400 text-sm  mt-1">{error}</p>}
          <div className="mt-1 text-center font-sans">
            <p className="text-gray-600 text-sm">
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={() => navigate.push("/create-account")}
                className="text-[#3F51B5] hover:underline font-medium cursor-pointer"
              >
                Sign up
              </button>
            </p>
          </div>
        </form>
      </div>
    </>
  );
}
