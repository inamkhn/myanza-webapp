export interface ForgotPasswordResponse {
    forgotPassword: {
      message: string;
    };
  }
  
  export interface ForgotPasswordVariables {
    email: string;
  }
  export interface VerifyEmailMutationVars {
    email: string;
    otp: string;
  }

  export interface VerifyEmailMutationResponse {
    verifyPasswordResetOtp: {
      success: boolean;
      message: string;
      resetToken: string;
    };
  }

  export interface ResetPasswordResponse {
    resetPassword: {
      success: boolean;
      message: string;
    };
  }

  export interface ResetPasswordVariables {
    token: string;
    newPassword: string;
  }
  export interface StartVerificationTokenData {
    startKYCVerification: boolean;
  }