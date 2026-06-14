import nodemailer, { Transporter } from "nodemailer";

let transporter: Transporter;

export function getEmailTransporter(): Transporter {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: parseInt(process.env.EMAIL_PORT || "587"),
            secure: false,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
            tls: {
                rejectUnauthorized: false,
            },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 10_000,
        });
    }
    return transporter;
}

export async function sendEmail(to: string, subject: string, html: string) {
    try {
        const transporter = getEmailTransporter();

        console.log(`📧 Attempting to send email to: ${to}`);
        console.log(`📧 Using SMTP host: ${process.env.EMAIL_HOST}:${process.env.EMAIL_PORT}`);

        const result = await transporter.sendMail({
            from: `"My Anza" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html,
        });

        console.log(`✅ Email sent successfully to ${to}:`, result.messageId);
        return result;
    } catch (error: any) {
        console.error(`❌ Email sending failed:`, {
            to,
            error: error.message,
            code: error.code,
            command: error.command,
            stack: error.stack
        });
        throw error;
    }
}
