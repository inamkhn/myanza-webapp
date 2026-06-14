import { NotificationChannel } from "../common/enums/entity-type.enum";
import { prisma } from "../prisma";
import { verifyAccessToken } from "../utils/jwt";

export async function resolveUserFromToken(token: string) {
        try {
          const decoded = (await verifyAccessToken(token)) as {
            userId: string;
            email: string;
            tokenVersion?: number;
            app?: NotificationChannel;
          };
          const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
              id: true,
              username: true,
              email: true,
              emailVerified: true,
              profileImage: true,
              tokenVersion: true,
              RBACRoles: {
                include: {
                  role: {
                    include: {
                      permissions: {
                        include: {
                          permission: true,
                        },
                      },
                    },
                  },
                },
              },
              groups: {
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
                },
              },
            },
          });

          if (!user) return null;

          if (
            decoded.tokenVersion !== undefined &&
            decoded.tokenVersion !== user.tokenVersion
          ) {
            return null;
          }


          const rbacRoles = user?.RBACRoles.map((ur) => ({
            id: ur.role.id,
            name: ur.role.name,
            permissions: ur.role.permissions
              .map((rp) => rp.permission)
              .filter((p) => p !== null),
          }));
          
          // Flatten group roles
          const groupRoles = user?.groups.flatMap((g) =>
            g.roles.map((role) => ({
              id: role.id,
              name: role.name,
              permissions: role.permissions
                .map((rp) => rp.permission)
                .filter((p) => p !== null),
            }))
          );
          const allRoles = [...rbacRoles as any, ...groupRoles as any];
          const { RBACRoles, groups, ...userData } = user;

          return {
            user: {
              ...userData,
              roles: allRoles,
              scope: decoded.app,
            }, 
            tokenVersion: decoded.tokenVersion,
          };
        } catch (err) {
          return null
        }
}