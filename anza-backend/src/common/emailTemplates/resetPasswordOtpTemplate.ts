export function resetPasswordOtpEmailTemplate(otp: string): string {
  return `
<!DOCTYPE html>
<html>
  <body style="margin:0; padding:0; background-color:#f9f9f9;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td align="center" style="padding:20px;">
          <table width="600" cellpadding="0" cellspacing="0" role="presentation"
            style="background:#ffffff; border:1px solid #e0e0e0; border-radius:8px; font-family:Arial, Helvetica, sans-serif;">

            <!-- Header (TEXT ONLY – SAFE) -->
            <tr>
              <td align="center" style="padding:25px 30px 10px;">
                <p style="margin:0; font-size:20px; font-weight:bold; color:#222;">
                  My Anza
                </p>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:20px 30px; color:#333; font-size:14px; line-height:1.6;">
                <p>Hi,</p>

                <p>
                  We received a request to reset the password for your
                  <strong>My Anza</strong> account.
                </p>

                <p>
                  Please use the one-time password (OTP) below to continue.
                </p>

                <p style="text-align:center; margin:25px 0;">
                  <span style="display:inline-block; background:#f2f2f2; padding:14px 22px;
                  font-size:26px; font-weight:bold; letter-spacing:6px; border-radius:6px; color:#111;">
                    ${otp}
                  </span>
                </p>

                <p>
                  This OTP is valid for <strong>10 minutes</strong>.
                  For your security, please do not share this code with anyone.
                </p>

                <p>
                  If you did not request a password reset, you can safely ignore this email.
                </p>

                <p style="margin-top:30px;">
                  Regards,<br />
                  <strong>My Anza Team</strong>
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="padding:15px 30px; font-size:12px; color:#999;">
                © ${new Date().getFullYear()} My Anza. All rights reserved.
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}
