import { pubsub } from "../../common/pubsub";
import { COMPANY } from "./company.constant";
import { CompanyService } from "./company.service";

const companyService = new CompanyService();
export const companyResolvers = {
  Query: {
    getCompany: async (_: any, { id }: any, { user }: any) => {
      return await companyService.getCompany(user.id, id);
    },
    searchMembersToInvite: async (
      _: any,
      { companyId, query, cursor, limit }: any,
      { user }: any
    ) => {
      return await companyService.searchMembersToInvite(
        user.id,
        companyId,
        query,
        cursor,
        limit
      );
    },
  },
  Mutation: {
    createCompany: async (_: any, { input }: any, { user }: any) => {
      return companyService.createCompany(user.id, input);
    },
    uploadDocuments: async (_: any,{ companyId, input }: any, ___: any) => {
      return companyService.uploadDocuments(companyId, input);
    },
    removeMedia: async (
      _: any,
      { companyId, url, type }: any,
      { user }: any
    ) => {
      return await companyService.removeMedia(user.id, companyId, url, type);
    },
    inviteMembers: async (
      _: any,
      { companyId, InviteMembers }: any,
      { user }: any
    ) => {
      return await companyService.inviteMembers(
        user.id,
        companyId,
        InviteMembers
      );
    },
    removeMember: async (
      _: any,
      { companyId, memberId }: any,
      { user }: any
    ) => {
      return await companyService.removeMember(user.id, companyId, memberId);
    },
    handleInvitation: async (
      _: any,
      { companyId, status }: any,
      { user }: any
    ) => {
      const company = await companyService.handleInvitation(
        user.id,
        companyId,
        status
      );
      return {
        status: status,
        company: company,
      };
    },
    submitForVerification: async (
      _: any,
      { companyId }: any,
      { user }: any
    ) => {
      return await companyService.submitCompanyForVerification(user.id, companyId);
    },
    changeMemberRole: async (
      _: any,
      { memberId, companyId, role }: any,
      { user }: any
    ) => {
      return await companyService.changeMemberRole(
        user.id,
        memberId,
        companyId,
        role
      );
    },
    updateCompany: async (
      _: any,
      { companyId, input }: any,
      { user }: any
    ) => {
      return await companyService.updateCompany(user.id, companyId, input);
    },
  },
  Subscription: {
    company: {
      subscribe: () => pubsub.asyncIterator(COMPANY),
      resolve: (payload: any, args: { userId: string }) => {
        if (payload.company.userId === args.userId) {
          return payload.company.company;
        }
        return null;
      },
    },
  },
};
