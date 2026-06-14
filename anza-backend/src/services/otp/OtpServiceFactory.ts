import { IOtpService } from "./IOtpService";
import { EmailOtpService } from "./EmailOtpService";
import { SmsOtpService } from "./SmsOtpService";

export class OtpServiceFactory {
    static getService(channel: "email" | "sms"): IOtpService {
        if (channel === "sms") {
            return new SmsOtpService();
        }
        return new EmailOtpService();
    }
}
