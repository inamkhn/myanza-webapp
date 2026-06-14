
export interface IOtpService {
  sendResetPasswordOtp(to: string, otp: string): Promise<void>;
  sendOtp(to: string, otp: string): Promise<void>;
  sendEmailChangeOtp(to: string, otp: string, newEmail: string): Promise<void>;
  sendAccountDeactivationLink(to: string, username: string, link: string, deleteAccount: boolean): Promise<void>;
  sendFeedback(username: string, category: string, feedback: string, images: any[]): Promise<void>;
  identityVerificationSubmitted(to: string, username: string, email: string, link: string): Promise<void>;
}
