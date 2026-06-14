import { prisma } from "../../../prisma";
import 'dotenv/config';
import * as bcrypt from "bcrypt";
import { UsersElasticRepository } from "../../user/es.user";



export async function seedRoles() {

  console.log(`🌱 Seeding roles...`);
  const usersElasticRepository = new UsersElasticRepository();

  const ROLES = [
    // Tech & Programming
    { name: "SUPER_ADMIN",permissions: []},
    { name: "ADMIN", permissions: [
      { name: "USER_MANAGE", description: "Full access to user management section", module: "USER" },
    ]},
    { name: "USER", permissions: []},
  ];

  // Create roles only if they don't exist
  for (const role of ROLES) {
    const existingRole = await prisma.rBACRole.findUnique({
      where: { name: role.name },
    });

    if (!existingRole) {
      await prisma.rBACRole.create({
        data: {
          name: role.name,
          permissions: {
            create: role.permissions.map((permission) => ({
              permission: {
                connectOrCreate: {
                  where: { name: permission.name },
                  create: { name: permission.name, description: permission.description, module: permission.module },
                },
              },
            })),
          },
        },
      });
      console.log(`✅ Created role: ${role.name}`);
    } else {
      console.log(`⏭️  Role already exists: ${role.name}`);
    }
  }
  
  const userRoles = await prisma.rBACRole.findMany();
  const users = await prisma.user.findMany();
  
  // Assign USER role to users who don't have it
  const userRole = userRoles.find((role) => role.name === "USER");
  if (userRole) {
    for (const user of users) {
      const existingUserRole = await prisma.userRole.findUnique({
        where: { userId_roleId: { userId: user.id, roleId: userRole.id } },
      });

      if (!existingUserRole) {
        await prisma.userRole.create({
          data: {
            userId: user.id,
            roleId: userRole.id,
          },
        });
        console.log(`✅ Assigned USER role to user: ${user.id}`);
      }
    }
  }

  const superAdminPassword = await bcrypt.hash("Password123@", 10);
  const superAdminEmail = "support@myanza.com";
  const superAdminName = "My Anza";
  const superAdminBio = "My Anza is a platform for trusted social connections.";
  const superAdminUsername = "myanza";

  const superAdminUser = await prisma.user.upsert({
    where: { username: superAdminUsername },
    update: {
      email: superAdminEmail,
      name: superAdminName,
      bio: superAdminBio,
      emailVerified: true,
      verified: true,
    },
    create: {
      username: superAdminUsername,
      name: superAdminName,
      email: superAdminEmail,
      bio: superAdminBio,
      emailVerified: true,
      password: superAdminPassword,
      verified: true,
    },
  });

  const superAdminRole = userRoles.find((role) => role.name === "SUPER_ADMIN");
  if (superAdminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: superAdminUser.id, roleId: superAdminRole.id } },
      update: {},
      create: {
        userId: superAdminUser.id,
        roleId: superAdminRole.id,
      },
    });
  }

  try {
    const userForEs = await prisma.user.findUnique({
      where: { id: superAdminUser.id },
      include: {
        _count: { select: { followers: true, following: true, posts: true } },
        userVerification: { select: { status: true } },
        RBACRoles: {
          select: {
            role: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });
    if (userForEs) {
      await usersElasticRepository.indexUserToES(userForEs);
    }
  } catch (err: any) {
    console.error("❌ Failed to index super admin user to Elasticsearch:", err?.message ?? err);
  }
  
  console.log(`✅ Seeded roles successfully.`);
}
