import { ReportEntityType } from "../common/enums/entity-type.enum";
import { prisma } from "../prisma";
import 'dotenv/config';


export async function seedEntityReportCategories() {
  console.log("🌱 Seeding entity report categories...");

  const categories = [
    {
      name: "User Misbehavior",
      description: "Reports about inappropriate behavior by a user.",
      entityTypes: [ReportEntityType.USER, ReportEntityType.COMPANY],
      subcategories: [
        { name: "Harassment" },
        { name: "Offensive language" },
        { name: "Spam / Unsolicited messages" },
        { name: "Fake profile / impersonation" },
      ],
    },
    {
      name: "Company Misbehavior",
      description: "Reports about inappropriate behavior by a company.",
      entityTypes: [ReportEntityType.COMPANY],
      subcategories: [
        { name: "Harassment" },
        { name: "Offensive language" },
        { name: "Spam / Unsolicited messages" },
        { name: "Fake profile / impersonation" },
      ],
    },
    {
      name: "Content Violation",
      description: "Reports related to content violations.",
      entityTypes: [ReportEntityType.USER, ReportEntityType.COMPANY],
      subcategories: [
        { name: "False information" },
        { name: "Inappropriate content" },
        { name: "Advertisement / promotional spam" },
      ],
    },
    {
      name: "Privacy Concerns",
      description:
        "Reports related to privacy breaches or sharing personal information.",
      entityTypes: [ReportEntityType.USER, ReportEntityType.COMPANY],
      subcategories: [
        { name: "Sharing personal info without consent" },
        { name: "Account hacking / unauthorized access" },
      ],
    },
    {
      name: "Other Issues",
      description: "Any other issue not covered above.",
      entityTypes: [ReportEntityType.USER, ReportEntityType.COMPANY],
      subcategories: [], // no subcategory
    },
    {
      name: "Other Issues for user entity only",
      description: "Any other issue not covered above.",
      entityTypes: [ReportEntityType.USER],
      subcategories: [], // no subcategory
    },
    {
      name: "Fake Activity",
      description:
        "Reports about fake or suspicious activity by users or companies.",
      entityTypes: [ReportEntityType.USER, ReportEntityType.COMPANY],
      subcategories: [], // no subcategory
    },
  ];

  for (const category of categories) {
    const existing = await prisma.reportCategory.findFirst({
      where: {
        name: category.name,
      },
    });

    if (!existing) {
      await prisma.reportCategory.create({
        data: {
          name: category.name,
          description: category.description,
          entityTypes: category.entityTypes,
          subcategories: {
            create: category.subcategories,
          },
        },
      });
    } else {
      console.log(
        `⚠️ Category already exists: ${
          category.name
        } (${category.entityTypes.join(", ")})`
      );
    }
  }

  console.log("✅ Seeded all entity report categories successfully.");
}
