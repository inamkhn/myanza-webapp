import { RbacService } from "./rbac.service";
const rbacService = new RbacService();



export const rbacResolvers = {
  Query: {
    rbacRoles: async (_: any, { cursor, limit }: any, ___: any) => {
      return await rbacService.getRBACRoles(cursor, limit);
    },
    rbacPermissions: async (_: any, ___: any, { user }: any) => {
      return await rbacService.getRBACPermissions();
    },
    RBACTeams: async (_: any, { cursor, limit }: any, { user }: any) => {
      return await rbacService.getRBACTeams(cursor, limit);
    },

    // Permission Category Queries
    permissionCategories: async (_: any, ___: any, { user }: any) => {
      return await rbacService.getPermissionCategories();
    },
    permissionCategory: async (_: any, { id }: any, { user }: any) => {
      return await rbacService.getPermissionCategoryById(id);
    },
    permissionsByCategory: async (_: any, { categoryId }: any, { user }: any) => {
      return await rbacService.getPermissionsByCategory(categoryId);
    },
    uncategorizedPermissions: async (_: any, ___: any, { user }: any) => {
      return await rbacService.getUncategorizedPermissions();
    },
  },
  Mutation: {
    createRBACRole: async (_: any, { name, permissionsIds }: any, { user }: any) => {
      const role = await rbacService.createRBACRole(name, permissionsIds);
      return role;
    },
    deleteRBACRole: async (_: any, { id }: any, { user }: any) => {
      return await rbacService.deleteRBACRole(id);
    },
    createRBACTeam: async (_: any, { name, rolesIds, membersIds }: any, { user }: any) => {
      return await rbacService.createRBACTeam(name, rolesIds, membersIds);
    },
    deleteRBACTeam: async (_: any, { id }: any, { user }: any) => {
      return await rbacService.deleteRBACTeam(id);
    },
    removeRBACTeamMember: async (_: any, { teamId, memberId }: any, { user }: any) => {
      return await rbacService.removeRBACTeamMember(teamId, memberId);
    },
    attachRBACRole: async (_: any, { roleId, memberId }: any, { user }: any) => {
      return await rbacService.attachRBACRole(roleId, memberId);
    },

    // Permission Category Mutations
    createPermissionCategory: async (_: any, { name, description }: any, { user }: any) => {
      return await rbacService.createPermissionCategory(name, description);
    },
    updatePermissionCategory: async (_: any, { id, name, description }: any, { user }: any) => {
      return await rbacService.updatePermissionCategory(id, name, description);
    },
    deletePermissionCategory: async (_: any, { id }: any, { user }: any) => {
      return await rbacService.deletePermissionCategory(id);
    },
    assignPermissionToCategory: async (_: any, { permissionIds, categoryId }: any, { user }: any) => {
      return await rbacService.assignPermissionToCategory(permissionIds, categoryId);
    },
    removePermissionFromCategory: async (_: any, { permissionId }: any, { user }: any) => {
      return await rbacService.removePermissionFromCategory(permissionId);
    },
  },
};