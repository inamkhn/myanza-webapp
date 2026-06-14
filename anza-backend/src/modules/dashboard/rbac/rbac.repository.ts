import { prisma } from "../../../prisma";

export class RbacRepository {
  async findDashboardRoles() {
    return await prisma.rBACRole.findMany({
      where: {
        name: {
          notIn: ["USER"],
        },
      },
    });
  }
  async findEffectiveUserRoles(userId: string) {
    return await prisma.rBACRole.findMany({
      where: {
        OR: [
          {
            userRoles: {
              some: {
                userId,
              },
            },
          },
          {
            group: {
              members: {
                some: {
                  id: userId,
                },
              },
            },
          },
        ],
      },
      distinct: ["id"],
    });
  }

  async attachRBACRole(roleId: any, memberId: any) {
    return await prisma.userRole.create({
      data: {
        roleId: roleId,
        userId: memberId,
      },
    });
  }
  async removeRBACTeamMember(teamId: any, memberId: any) {
    return await prisma.group.update({
      where: { id: teamId },
      data: {
        members: {
          disconnect: { id: memberId },
        },
      },
    });
  }
  async deleteRBACTeam(id: any) {
    return await prisma.group.delete({
      where: { id: id },
    });
  }
  async findRBACTeam(id: any) {
    return await prisma.group.findUnique({
      where: { id },
      include: {
        members: true,
      },
    });
  }
  async getRBACTeams(cursor: any, limit: any) {
    return await prisma.group.findMany({
      where: {
        name: {
          not: "SUPER_ADMIN",
        },
      },
      orderBy: { id: "desc" },
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      include: {
        roles: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
        members: {
          select: {
            id: true,
            username: true,
            name: true,
            profileImage: true,
          },
        },
      },
    });
  }
  async createRBACTeam(name: any, validRolesIds: any[], validMembersIds: any[]) {
    return await prisma.group.upsert({
      where: { name },
      create: {
        name,
        roles: { connect: validRolesIds.map((roleId) => ({ id: roleId })) },
        members: { connect: validMembersIds.map((memberId) => ({ id: memberId })) },
      },
      update: {
        roles: { connect: validRolesIds.map((roleId) => ({ id: roleId })) },
        members: { connect: validMembersIds.map((memberId) => ({ id: memberId })) },
      },
    });
  }
  async deleteRBACRole(id: any) {
    return await prisma.rBACRole.delete({
      where: { id: id },
    });
  }
  async findRBACRoleById(id: any) {
    return await prisma.rBACRole.findUnique({
      where: { id },
    });
  }
  async findRBACRoleByName(name: string) {
    return await prisma.rBACRole.findUnique({
      where: { name },
    });
  }
  async createRBACRole(name: string, permissionIds: string[]) {
    return await prisma.rBACRole.upsert({
      where: { name },
      update: {
        permissions: {
          deleteMany: {},
          create: permissionIds.map((permissionId) => ({
            permission: {
              connect: { id: permissionId },
            },
          })),
        },
      },
      create: {
        name,
        permissions: {
          create: permissionIds.map((permissionId) => ({
            permission: {
              connect: { id: permissionId },
            },
          })),
        },
      },
    });
  }
  async getRBACPermissions() {
    return await prisma.permission.findMany();
  }
  async getRBACRoles(cursor: string, limit: number) {
    let roles = await prisma.rBACRole.findMany({
      where: {
        name: {
          not: "SUPER_ADMIN",
        },
      },
      orderBy: { id: "desc" },
      cursor: cursor ? { id: cursor } : undefined,
      take: limit + 1,
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });
    const result = roles.map((role) => ({
      ...role,
      permissions: role.permissions.map((permission) => permission.permission),
    }));
    return result;
  }

  async getPermissionCategories() {
    return await prisma.permissionCategory.findMany({
      where: { isActive: true },
      include: {
        permissions: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: { permissions: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getPermissionCategoryById(id: string) {
    return await prisma.permissionCategory.findUnique({
      where: { id },
      include: {
        permissions: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: { permissions: true },
        },
      },
    });
  }

  async createPermissionCategory(name: string, description?: string) {
    return await prisma.permissionCategory.create({
      data: {
        name,
        description,
        isActive: true,
      },
    });
  }

  async updatePermissionCategory(id: string, name: string, description?: string) {
    return await prisma.permissionCategory.update({
      where: { id },
      data: {
        name,
        description,
      },
      include: {
        permissions: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: { permissions: true },
        },
      },
    });
  }

  async deletePermissionCategory(id: string) {
    // Soft delete by setting isActive to false
    return await prisma.permissionCategory.update({
      where: { id },
      data: {
        isActive: false,
      },
    });
  }

  async assignPermissionToCategory(permissionId: string, categoryId: string) {
    return await prisma.permission.update({
      where: { id: permissionId },
      data: { categoryId },
      include: { category: true }
    });
  }

  async removePermissionFromCategory(permissionId: string) {
    return await prisma.permission.update({
      where: { id: permissionId },
      data: { categoryId: null },
      include: { category: true }
    });
  }

  async getPermissionsByCategory(categoryId: string) {
    return await prisma.permission.findMany({
      where: {
        categoryId,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async getUncategorizedPermissions() {
    return await prisma.permission.findMany({
      where: {
        categoryId: null,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  // Helper method to validate permission IDs
  async validatePermissionIds(permissionIds: string[]) {
    const permissions = await prisma.permission.findMany({
      where: {
        id: { in: permissionIds },
        isActive: true,
      },
      select: { id: true },
    });
    return permissions.map(p => p.id);
  }

  // Bulk assign permissions to category
  async bulkAssignPermissionsToCategory(permissionIds: string[], categoryId: string) {
    return await prisma.permission.updateMany({
      where: {
        id: { in: permissionIds },
      },
      data: {
        categoryId,
      },
    });
  }

  // Get updated permissions after bulk assignment
  async getPermissionsByIds(permissionIds: string[]) {
    return await prisma.permission.findMany({
      where: {
        id: { in: permissionIds },
      },
      include: { category: true },
    });
  }

  // Find single permission by ID
  async findPermissionById(permissionId: string) {
    return await prisma.permission.findUnique({
      where: { id: permissionId },
      include: { category: true },
    });
  }

  // Find category by name
  async findCategoryByName(name: string) {
    return await prisma.permissionCategory.findUnique({
      where: { name },
    });
  }
}