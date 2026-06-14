import { UserRepository } from "../../user/user.repository";
import { RbacRepository } from "./rbac.repository";
import { GraphQLError } from "graphql";

export class RbacService {
  async attachRBACRole(roleId: any, memberId: any) {
    const role = await this.rbacRepository.findRBACRoleById(roleId);
    if (!role) {
      throw new GraphQLError("Role not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const member = await this.userRepository.findUserById(memberId);
    if (!member) {
      throw new GraphQLError("Member not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    await this.rbacRepository.attachRBACRole(roleId, memberId);
    return true;
  }
  async removeRBACTeamMember(teamId: any, memberId: any) {
    const team = await this.rbacRepository.findRBACTeam(teamId);
    if (!team) {
      throw new GraphQLError("Team not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    const member = team.members.find((member: any) => member.id === memberId);
    if (!member) {
      throw new GraphQLError("Member not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    await this.rbacRepository.removeRBACTeamMember(teamId, memberId);
    return true;
  }
  async deleteRBACTeam(id: any) {
    const team = await this.rbacRepository.findRBACTeam(id);
    if (!team) {
      throw new GraphQLError("Team not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    await this.rbacRepository.deleteRBACTeam(id);
    return true;
  }
  async getRBACTeams(cursor: any, limit: any) {
    const groups = await this.rbacRepository.getRBACTeams(cursor, limit);
    const hasMore = groups.length > limit;
    const nextCursor = hasMore ? groups[limit - 1].id : null;

    const teams = groups.slice(0, limit).map((group: any) => {
      // Transform roles to match RBACRole format (flatten permissions)
      const rbacRoles = group.roles.map((role: any) => ({
        id: role.id,
        name: role.name,
        permissions: role.permissions.map((rp: any) => rp.permission).filter((p: any) => p !== null),
      }));

      // Transform members to match PublicTeamMember format
      const members = group.members.map((member: any) => ({
        id: member.id,
        username: member.username,
        name: member.name,
        profileImage: member.profileImage,
        verifiedBadge: member.userVerification?.status === "VERIFIED" || false,
      }));

      return {
        team: {
          id: group.id,
          name: group.name,
        },
        members,
        RBACRoles: rbacRoles,
      };
    });

    return {
      teams,
      nextCursor,
      hasMore,
    };
  }
  private userRepository = new UserRepository();
  async createRBACTeam(name: any, rolesIds: any, membersIds: any) {
    // check membersIds if they are valid users and filter
    let validMembersIds = [];
    for (const memberId of membersIds) {
      const user = await this.userRepository.findUserById(memberId);
      if (user) {
        validMembersIds.push(memberId);
      }
    }
    // check rolesIds if they are valid roles and filter
    let validRolesIds = [];
    for (const roleId of rolesIds) {
      const role = await this.rbacRepository.findRBACRoleById(roleId);
      if (role) {
        validRolesIds.push(roleId);
      }
    }
    const team = await this.rbacRepository.createRBACTeam(name, validRolesIds, validMembersIds);
    return team;
  }
  async deleteRBACRole(id: any) {
    const role = await this.rbacRepository.findRBACRoleById(id);
    if (!role) {
      throw new GraphQLError("Role not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }
    await this.rbacRepository.deleteRBACRole(id);
    return true;
  }
  async createRBACRole(name: string, permissionsIds: string[]) {

    let validPermissionsIds = [];
    const permissions = await this.rbacRepository.getRBACPermissions();
    for (const permissionId of permissionsIds) {
      const permission = permissions.find((permission) => permission.id === permissionId);
      if (permission) {
        validPermissionsIds.push(permissionId);
      }
    }
    const role = await this.rbacRepository.createRBACRole(name, validPermissionsIds);
    return role;
  }
  async getRBACPermissions() {
    return await this.rbacRepository.getRBACPermissions();
  }

  // Permission Category Service Methods
  async getPermissionCategories() {
    const categories = await this.rbacRepository.getPermissionCategories();

    // Transform the data to include permission count and organize permissions
    return categories.map(category => ({
      id: category.id,
      name: category.name,
      description: category.description,
      isActive: category.isActive,
      permissionCount: category._count.permissions,
      permissions: category.permissions,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    }));
  }

  async getPermissionCategoryById(id: string) {
    const category = await this.rbacRepository.getPermissionCategoryById(id);

    if (!category) {
      throw new GraphQLError("Permission category not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    return {
      id: category.id,
      name: category.name,
      description: category.description,
      isActive: category.isActive,
      permissionCount: category._count.permissions,
      permissions: category.permissions,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }

  async createPermissionCategory(name: string, description?: string) {
    // Check if category with same name already exists
    const existingCategory = await this.rbacRepository.findCategoryByName(name);

    if (existingCategory) {
      throw new GraphQLError("Permission category with this name already exists", {
        extensions: { code: "DUPLICATE_NAME" },
      });
    }

    return await this.rbacRepository.createPermissionCategory(name, description);
  }

  async updatePermissionCategory(id: string, name: string, description?: string) {
    // Check if category exists
    const existingCategory = await this.rbacRepository.getPermissionCategoryById(id);
    if (!existingCategory) {
      throw new GraphQLError("Permission category not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    // Check if another category with same name exists (excluding current one)
    if (existingCategory.name.toLowerCase() !== name.toLowerCase()) {
      const duplicateCategory = await this.rbacRepository.findCategoryByName(name);

      if (duplicateCategory && duplicateCategory.id !== id) {
        throw new GraphQLError("Permission category with this name already exists", {
          extensions: { code: "DUPLICATE_NAME" },
        });
      }
    }

    return await this.rbacRepository.updatePermissionCategory(id, name, description);
  }

  async deletePermissionCategory(id: string) {
    // Check if category exists
    const existingCategory = await this.rbacRepository.getPermissionCategoryById(id);
    if (!existingCategory) {
      throw new GraphQLError("Permission category not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    // Check if category has permissions assigned
    if (existingCategory._count.permissions > 0) {
      throw new GraphQLError(
        `Cannot delete category with ${existingCategory._count.permissions} assigned permissions. Please reassign or remove permissions first.`,
        { extensions: { code: "CATEGORY_HAS_PERMISSIONS" } }
      );
    }

    await this.rbacRepository.deletePermissionCategory(id);
    return true;
  }

  async assignPermissionToCategory(permissionIds: string[], categoryId: string) {
    // Validate category exists
    const category = await this.rbacRepository.getPermissionCategoryById(categoryId);
    if (!category) {
      throw new GraphQLError("Permission category not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    // Bulk validate permission IDs (works for 1 or many)
    const validPermissionIds = await this.rbacRepository.validatePermissionIds(permissionIds);

    if (validPermissionIds.length === 0) {
      throw new GraphQLError("No valid permissions found", {
        extensions: { code: "INVALID_PERMISSIONS" },
      });
    }

    // Single bulk update (efficient for 1 or many permissions)
    await this.rbacRepository.bulkAssignPermissionsToCategory(validPermissionIds, categoryId);

    // Fetch updated permissions to return
    const updatedPermissions = await this.rbacRepository.getRBACPermissions();
    const results = updatedPermissions.filter(p => validPermissionIds.includes(p.id));

    return {
      assignedCount: validPermissionIds.length,
      totalRequested: permissionIds.length,
      permissions: results,
    };
  }

  async removePermissionFromCategory(permissionId: string) {
    // Single indexed lookup instead of fetching all permissions
    const permission = await this.rbacRepository.findPermissionById(permissionId);
    if (!permission) {
      throw new GraphQLError("Permission not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    return await this.rbacRepository.removePermissionFromCategory(permissionId);
  }

  async getPermissionsByCategory(categoryId: string) {
    // Validate category exists
    const category = await this.rbacRepository.getPermissionCategoryById(categoryId);
    if (!category) {
      throw new GraphQLError("Permission category not found", {
        extensions: { code: "NOT_FOUND" },
      });
    }

    // Return permissions we already fetched instead of querying again
    return category.permissions;
  }

  async getUncategorizedPermissions() {
    return await this.rbacRepository.getUncategorizedPermissions();
  }

  private rbacRepository = new RbacRepository();


  async getRBACRoles(cursor: string, limit: number) {
    const roles = await this.rbacRepository.getRBACRoles(cursor, limit);
    const hasMore = roles.length > limit;
    const nextCursor = hasMore ? roles[limit - 1].id : null;
    return {
      roles: roles.slice(0, limit),
      nextCursor,
      hasMore,
    };
  }
}