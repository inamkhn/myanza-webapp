import { IOtpService } from "./IOtpService";
import { sendEmail } from "../../common/mailer";
import { otpEmailTemplate } from "../../common/emailTemplates/optTemplate";
import { otpEmailTemplateForEmailChange } from "../../common/emailTemplates/emailChangeOtpTemplate";
import { resetPasswordOtpEmailTemplate } from "../../common/emailTemplates/resetPasswordOtpTemplate";
import { accountDeactivationEmailTemplate } from "../../common/emailTemplates/account-deactivationTemplate";
import { feedbackEmailTemplate } from "../../common/emailTemplates/feedbackTemplate";
import { identityVerificationSubmittedTemplate } from "../../common/emailTemplates/identity-verification-submitted";
export class EmailOtpService implements IOtpService {
  async sendOtp(to: string, otp: string): Promise<void> {
    const subject = "Your OTP Code for Verification";
    const html = otpEmailTemplate(otp);
    await sendEmail(to, subject, html);
    console.log(`✅ Email OTP sent successfully to ${to}`);
  }
  async sendEmailChangeOtp(
    to: string,
    otp: string,
    newEmail: string
  ): Promise<void> {
    const subject = "Confirm Your New Email Address";
    const html = otpEmailTemplateForEmailChange(otp, newEmail);
    await sendEmail(to, subject, html);
    console.log(`✅ Email OTP sent successfully to ${to}`);
  }
  async sendResetPasswordOtp(to: string, otp: string): Promise<void> {
    const subject = "Reset Your Password";
    const html = resetPasswordOtpEmailTemplate(otp);
    await sendEmail(to, subject, html);
    console.log(`✅ Reset password email OTP sent successfully to ${to}`);
  } 
  async sendAccountDeactivationLink(to: string, username: string, link: string, deleteAccount: boolean): Promise<void> {
    console.log("deleteAccount", deleteAccount);
    const subject = `Confirm Your Account ${deleteAccount ? "Deletion" : "Deactivation"}`;
    const html = accountDeactivationEmailTemplate(username, link, deleteAccount);
    await sendEmail(to, subject, html);
    console.log(`✅ Account deactivation link sent successfully to ${to}`);
  }
  async sendFeedback(username: string, category: string, feedback: string, images: any[]): Promise<void> {
    const subject = "New Feedback Received";
    const html = feedbackEmailTemplate(username, category, feedback, images);
    await sendEmail(process.env.FEEDBACK_EMAIL as string, subject, html);
    console.log(`✅ Feedback sent successfully to ${process.env.FEEDBACK_EMAIL}`);
  }
  async identityVerificationSubmitted(to: string, username: string, email: string, link: string): Promise<void> {
    const subject = "New Identity Verification Request";
    const html = identityVerificationSubmittedTemplate(username, email, new Date().toISOString(), link);
    await sendEmail(to, subject, html);
    console.log(`✅ Identity verification submitted email sent successfully to ${to}`);
  }
}
