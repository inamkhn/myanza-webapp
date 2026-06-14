import { z } from "zod";

// Validation schemas for approval endpoints
export const approvalValidation = {
    getUserVerifications: z.object({
        cursor: z.string().optional(),
        limit: z.number().min(1).max(100).default(10),
        filter: z.enum(["ALL", "PENDING", "INPROGRESS", "VERIFIED", "REJECTED"]).default("ALL"),
        search: z.string().optional(),
    }),

    getVerificationDetails: z.object({
        verificationId: z.string().uuid("Invalid verification ID format"),
    }),

    adminReviewVerification: z.object({
        verificationId: z.string().uuid("Invalid verification ID format"),
        action: z.enum(["APPROVE", "REJECT"], {
            message: "Action must be APPROVE or REJECT"
        }),
        rejectionReason: z.string()
            .min(1, "Rejection reason cannot be empty")
            .max(500, "Rejection reason must be less than 500 characters")
            .optional(),
        reviewNote: z.string()
            .min(1, "Review note cannot be empty")
            .max(1000, "Review note must be less than 1000 characters")
            .optional(),
    }).refine((data) => {
        // If rejecting, require either rejection reason or review note
        if (data.action === "REJECT") {
            return data.rejectionReason || data.reviewNote;
        }
        return true;
    }, {
        message: "Rejection reason or review note is required when rejecting",
        path: ["rejectionReason"]
    }),
};