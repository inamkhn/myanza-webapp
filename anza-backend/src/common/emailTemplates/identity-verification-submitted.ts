export function identityVerificationSubmittedTemplate(
    username: string,
    userEmail: string,
    submittedAt: string,
    reviewLink: string
  ): string {
    return `
      <div style="font-family:'Helvetica Neue', Arial, sans-serif; max-width:650px; margin:0 auto; padding:12px; background:#ffffff; border-radius:10px; border:1px solid #e6e6e6;">
  
        <!-- Logo -->
        <div style="text-align:center; margin-bottom:25px;">
           <h1 style="font-size:24px; font-weight:bold;">My Anza</h1>
        </div>
  
        <!-- Header -->
        <h2 style="color:#222; text-align:center; font-size:20px; margin-bottom:10px;">
           New Identity Verification Request
        </h2>
  
        <p style="font-size:15px; color:#555; text-align:center; line-height:1.6; margin-bottom:30px;">
          A user has submitted their identity verification documents.  
          This request is now pending review in the admin panel.
        </p>
  
        <!-- User Details Card -->
        <div style="background:#fafafa; padding:20px; border-radius:8px; border:1px solid #eee; margin-bottom:28px;">
          
          <h3 style="margin-top:0; color:#333;">User Information</h3>
  
          <p style="margin:6px 0; font-size:14px;">
            <strong>Username:</strong> ${username}
          </p>
  
          <p style="margin:6px 0; font-size:14px;">
            <strong>Email:</strong> ${userEmail}
          </p>
  
          <p style="margin:6px 0; font-size:14px;">
            <strong>Submitted At:</strong> ${submittedAt}
          </p>
  
          <p style="margin:6px 0; font-size:14px;">
            <strong>Verification Status:</strong> 
            <span style="color:#E67E22; font-weight:bold;">Pending Review</span>
          </p>
  
        </div>
  
        <!-- Action Box -->
        <div style="text-align:center; margin-bottom:25px;">
          <a href="${reviewLink}" 
             style="display:inline-block; padding:15px 34px; background:#0078D4; color:#fff; font-size:16px; font-weight:bold; border-radius:7px; text-decoration:none;">
            Review Identity Verification Request
          </a>
        </div>
  
        <!-- Instructions -->
        <div style="background:#fff4e5; border-left:5px solid #ffa502; padding:14px; border-radius:6px; margin-bottom:25px;">
          <p style="margin:0; font-size:13px; color:#666;">
            <strong>Action Required:</strong> Please review the submitted identity documents and confirm whether the user meets verification standards.  
            Approve the request to grant verified status, or reject it if the documents are invalid, unclear, or suspicious.
          </p>
        </div>
  
        <hr style="border:none; border-top:1px solid #e6e6e6; margin:28px 0;" />
  
        <!-- Footer -->
        <p style="font-size:12px; color:#999; text-align:center; line-height:1.6;">
          This is an automated security notification from the <strong>My Anza Verification System</strong>.<br/>
          Please do not reply to this email.
          <br/><br/>
          © ${new Date().getFullYear()} My Anza. All rights reserved.
        </p>
  
      </div>
    `;
  }
  