import { ApprovalService } from "./approval.service";

const approvalService = new ApprovalService();

export const approvalResolvers = {
    Query: {
        approvalStats: async (_: any, __: any, { user }: any) => {
            return await approvalService.getApprovalStats();
        },

        userVerifications: async (_: any, { cursor, limit, filter, search }: any, { user }: any) => {
            return await approvalService.getUserVerifications(cursor, limit, filter, search);
        },

        verificationDashboardStats: async (_: any, __: any, { user }: any) => {
            return await approvalService.getVerificationDashboardStats();
        },

        verificationDetails: async (_: any, { verificationId }: any, { user }: any) => {
            return await approvalService.getVerificationDetails(verificationId);
        },
        verificationDetailsByStatus: async (
            _: any,
            { verificationId, status }: any,
            ____: any
        ) => {
            return await approvalService.getVerificationDetailsByStatus(
                verificationId,
                status
            );
        },
        identityExists: async (_: any, { identifier, userId }: any, { user }: any) => {
            return await approvalService.checkIdentityExists(identifier, userId);
        },
    },

    Mutation: {
        adminReviewVerification: async (
            _: any,
            { verificationId, action, rejectionReason, reviewNote, cardNumber }: any,
            { user }: any
        ) => {
            return await approvalService.adminReviewVerification(
                user.id,
                verificationId,
                cardNumber,
                action,
                rejectionReason,
                reviewNote,
            );
        },
    },
};