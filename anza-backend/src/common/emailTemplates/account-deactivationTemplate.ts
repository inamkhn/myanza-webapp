export function accountDeactivationEmailTemplate(username: string, link: string, deleteAccount: Boolean): string {
    return `
      <div style="font-family:'Helvetica Neue', Arial, sans-serif; max-width:600px; margin:0 auto; padding:30px; background:#ffffff; border-radius:8px; border:1px solid #e0e0e0;">
  
        <!-- Logo -->
        <div style="text-align:center; margin-bottom:20px;">
          <img 
            src="https://myanza.com/assets/72.png" 
            alt="My Anza" 
            style="height:50px;"
          />
        </div>
  
        <!-- Header -->
        <h2 style="color:#333; text-align:center; font-size:22px; margin-bottom:15px;">
          Confirm Your ${deleteAccount ? "Account Deletion" : "Account Deactivation"}
        </h2>
  
        <!-- Greeting -->
        <p style="font-size:15px; color:#555; text-align:center; line-height:1.6; margin-bottom:25px;">
          Hi <strong>${username}</strong>,<br/>
          You recently requested to ${deleteAccount ? "delete" : "deactivate"} your account. If this was you, please confirm by clicking the button below.
        </p>
  
        <!-- Confirm Button -->
        <div style="text-align:center; margin-bottom:15px;">
          <a href="${link}" 
             style="display:inline-block; padding:14px 30px; background:#0078D4; color:#fff; font-size:16px; font-weight:bold; border-radius:6px; text-decoration:none;">
            ${deleteAccount ? "Confirm Deletion" : "Confirm Deactivation"}
          </a>
        </div>
  
        <!-- Note -->
        <p style="font-size:13px; color:#777; text-align:center; line-height:1.5; margin-bottom:20px;">
          ${deleteAccount ? "Once confirmed, your account will be permanently deleted." : "Once confirmed, your account will be deactivated but your data will be preserved during a 30-day grace period.  After this period, your data will be permanently anonymized."}
        </p>
  
        <hr style="border:none; border-top:1px solid #e0e0e0; margin:25px 0;" />
  
        <!-- Footer -->
        <p style="font-size:12px; color:#999; text-align:center; line-height:1.5;">
          If you did not request account deactivation, you can safely ignore this email or click Cancel above.<br/>
          © ${new Date().getFullYear()} My Anza. All rights reserved.
        </p>
  
      </div>
    `;
  }
  