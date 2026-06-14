import { FeedbackCategory } from "../common/enums/entity-type.enum";
import otpEmitter from "../events/otpEvents";
import { OtpServiceFactory } from "../services/otp/OtpServiceFactory";

export function initOtpJob() {
  otpEmitter.on(
    "send_otp",
    async (data: { to: string; otp: string; channel: "email" | "sms" }) => {
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.sendOtp(data.to, data.otp);
        console.log(`✅ OTP sent successfully via ${data.channel}`);
      } catch (err: any) {
        console.error(
          `❌ OTP sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );

  otpEmitter.on(
    "send_email_change_otp",
    async (data: {
      to: string;
      otp: string;
      newEmail: string;
      channel: "email" | "sms";
    }) => {
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.sendEmailChangeOtp(data.to, data.otp, data.newEmail);
        console.log(`✅ OTP sent successfully via ${data.channel}`);
      } catch (err: any) {
        console.error(
          `❌ OTP sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );

  otpEmitter.on(
    "send_reset_password_otp",
    async (data: { to: string; otp: string; channel: "email" | "sms" }) => {
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.sendResetPasswordOtp(data.to, data.otp);
        console.log(`✅ OTP sent successfully via ${data.channel}`);
      } catch (err: any) {
        console.error(
          `❌ OTP sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );
  otpEmitter.on(
    "send_account_deactivation_link",
    async (data: { to: string; username: string; link: string; channel: "email" | "sms"; deleteAccount: boolean }) => {
      console.log("link sent to", data.link);
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.sendAccountDeactivationLink(data.to, data.username, data.link, data.deleteAccount);
      }catch(err: any){
        console.error(
          `❌ Account deactivation link sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );
  otpEmitter.on(
    "send_feedback",
    async (data: { username: string; category: FeedbackCategory; feedback: string; images: any[]; channel: "email" | "sms" }) => {
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.sendFeedback(data.username, data.category, data.feedback, data.images);
      }catch(err: any){
        console.error(
          `❌ Feedback sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );
  otpEmitter.on(
    "identity_verification_submitted",
    async (data: { to: string; username: string; email: string; link: string; channel: "email" | "sms" }) => {
      try {
        const otpService = OtpServiceFactory.getService(data.channel);
        await otpService.identityVerificationSubmitted(data.to, data.username, data.email, data.link);
      }catch(err: any){
        console.error(
          `❌ Identity verification submitted sending failed via ${data.channel}:`,
          err.message
        );
      }
    }
  );
}
