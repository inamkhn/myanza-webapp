import { faker } from "@faker-js/faker";
import * as bcrypt from "bcrypt";
import { prisma } from "../prisma";
import 'dotenv/config';

export async function seedUsers(count: number) {
  console.log(`🌱 Seeding ${count} users...`);

  // Find the USER role
  const userRole = await prisma.rBACRole.findUnique({
    where: { name: "USER" },
  });

  if (!userRole) {
    throw new Error("USER role not found. Please seed roles first using --seedRoles");
  }

  const usersData = [];
  for (let i = 0; i < count; i++) {
    const password = await bcrypt.hash("Password123@", 10);
    usersData.push({
      username: faker.internet.username().toLowerCase(),
      name: faker.person.fullName(),
      email: faker.internet.email(),
      password,
      bio: faker.lorem.sentence(),
      profileImage: faker.image.avatar(),
      location: faker.location.city(),
      verified: faker.datatype.boolean(),
      emailVerified: faker.datatype.boolean(),
    });
  }
  
  // Create users
  await prisma.user.createMany({
    data: usersData,
    skipDuplicates: true,
  });

  // Get the created users (to assign roles)
  const createdUsers = await prisma.user.findMany({
    where: {
      email: { in: usersData.map(u => u.email) },
    },
    select: { id: true },
  });

  // Assign USER role to each created user
  const userRolesData = createdUsers.map(user => ({
    userId: user.id,
    roleId: userRole.id,
  }));

  await prisma.userRole.createMany({
    data: userRolesData,
    skipDuplicates: true,
  });

  console.log(`✅ Seeded ${count} users successfully with USER role assigned.`);
}
