import { IOtpService } from "./IOtpService";

export class SmsOtpService implements IOtpService {
    async sendOtp(to: string, otp: string): Promise<void> {
        console.log(`📱 Sending OTP ${otp} to phone: ${to}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ SMS OTP sent successfully to ${to}`);
    }

    async sendEmailChangeOtp(to: string, otp: string, newEmail: string): Promise<void> {
        console.log(`📱 Sending email change OTP ${otp} to phone: ${to} for new email: ${newEmail}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ Email change SMS OTP sent successfully to ${to}`);
    }

    async sendResetPasswordOtp(to: string, otp: string): Promise<void> {
        console.log(`📱 Sending reset password OTP ${otp} to phone: ${to}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ Reset password SMS OTP sent successfully to ${to}`);
    }

    async sendAccountDeactivationLink(to: string, username: string, link: string, deleteAccount: boolean = false): Promise<void> {
        console.log("link sent to service", link);
        console.log(`📱 Sending account deactivation link ${link} to phone: ${to} for deleteAccount: ${deleteAccount}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ Account deactivation link sent successfully to ${to}`);
    }
    async sendFeedback(username: string, category: string, feedback: string, images: any[]): Promise<void> {
        console.log(`📱 Sending feedback from ${username} to ${process.env.FEEDBACK_EMAIL}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ Feedback sent successfully to ${process.env.FEEDBACK_EMAIL}`);
    }   
    async identityVerificationSubmitted(to: string, username: string, email: string, link: string): Promise<void> {
        console.log(`📱 Sending identity verification submitted link ${link} to phone: ${to} for username: ${username} and email: ${email}`);

        // TODO: integrate with real SMS provider like Twilio, Jazz, Telenor
        await new Promise((resolve) => setTimeout(resolve, 1000));

        console.log(`✅ Identity verification submitted link sent successfully to ${to}`);
    }
}
