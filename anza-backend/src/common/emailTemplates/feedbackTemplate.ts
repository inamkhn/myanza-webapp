export function feedbackEmailTemplate(
  username: string,
  category: string,
  message: string,
  imageUrls: string[] = []
): string {
  const imagesHtml = imageUrls
    .slice(0, 5)
    .map(
      (url) => `
      <a 
        href="${url}" 
        target="_blank" 
        rel="noopener noreferrer"
        style="margin:5px; display:inline-block; text-decoration:none;"
      >
        <img 
          src="${url}" 
          alt="Feedback Image"
          style="
            max-width:100px;
            max-height:100px;
            border-radius:6px;
            border:1px solid #e0e0e0;
            cursor:pointer;
          "
        />
      </a>
    `
    )
    .join("");

  return `
  <div style="font-family:'Helvetica Neue', Arial, sans-serif; max-width:600px; margin:0 auto; padding:30px; background:#ffffff; border-radius:8px; border:1px solid #e0e0e0;">

    <!-- Logo -->
    <div style="text-align:center; margin-bottom:20px;">
      <img src="https://myanza.com/assets/72.png" alt="My Anza" style="height:50px;" />
    </div>

    <!-- Header -->
    <h2 style="color:#333; text-align:center; font-size:22px; margin-bottom:15px;">
      New Feedback Received from <strong>${username}</strong>
    </h2>

    <!-- Category -->
    <p style="font-size:15px; color:#555; text-align:center; line-height:1.6; margin-bottom:10px;">
      <strong>Category:</strong> ${category}
    </p>

    <!-- Message -->
    <p style="font-size:15px; color:#555; line-height:1.6; margin-bottom:20px; word-wrap: break-word;">
      <strong>Message:</strong><br/>
      ${message}
    </p>

    <!-- Images -->
    ${
      imagesHtml
        ? `<div style="text-align:center; margin-bottom:20px;">${imagesHtml}</div>`
        : ""
    }

    <hr style="border:none; border-top:1px solid #e0e0e0; margin:25px 0;" />

    <!-- Footer -->
    <p style="font-size:12px; color:#999; text-align:center; line-height:1.5;">
      This feedback was submitted by a user of <strong>My Anza</strong>.<br/>
      © ${new Date().getFullYear()} My Anza. All rights reserved.
    </p>

  </div>
  `;
}
