import { Upload } from "graphql-upload";
import { uploadService } from "../upload/upload.service";
import otpEmitter from "../../events/otpEvents";

export class FeedbackService {
  async addFeedback(username: string, category: string, feedback: string, files: Upload[]) {
    
    let processedImages: any[] = [];

    if (files && files.length > 0) {
      const resolvedFiles = await Promise.all(files);
      const limitedFiles = resolvedFiles.slice(0, 5); 
  
      // Upload one by one
      for (const file of limitedFiles) {
        try {
          const url = process.env.NODE_ENV === 'local' 
          ? 'http://localhost:4000'
          : process.env.FRONTEND_URL;
          const uploadedFile = await uploadService.handleUpload(file, "feedback");
          processedImages.push(`${url}${uploadedFile}`);
        } catch (err: any) {
          console.warn(`⚠️ Failed to upload file`, err.message);
        }
      }
    }
    otpEmitter.emit("send_feedback", {
        username,
        category,
        feedback,
        images: processedImages,
        channel: "email",
      });
    return { success: true, message: "Feedback added successfully" };
  }
}