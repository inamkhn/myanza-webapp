import { prisma } from "../prisma";
import 'dotenv/config';


export async function seedPostReportCategories() {
  console.log("🌱 Seeding post report categories...");

  const categories = [
    {
      name: "Harassment or Abusive Content",
      description: "Includes threats, hate speech, or bullying.",
      entityTypes: ["POST"],
      subcategories: [
        { name: "Bullying or intimidation" },
        { name: "Hate speech" },
        { name: "Threats of violence" },
      ],
    },
    {
      name: "Spam or Misleading Content",
      description:
        "Includes scams, fake promotions, or misleading information.",
      entityTypes: ["POST"],
      subcategories: [
        { name: "Phishing or scam links" },
        { name: "Unwanted promotional content" },
      ],
    },
    {
      name: "Adult or Sexual Content",
      description: "Contains nudity or sexually suggestive material.",
      entityTypes: ["POST"],
      subcategories: [],
    },
    {
      name: "Violence or Dangerous Organizations",
      description: "Promotes harm, violence, or dangerous acts.",
      entityTypes: ["POST"],
      subcategories: [
        { name: "Graphic violence" },
        { name: "Promoting terrorism" },
      ],
    },
    {
      name: "Impersonation or Identity Misuse",
      description: "Pretending to be another person or business.",
      entityTypes: ["POST"],
      subcategories: [],
    },
  ];
  for (const category of categories) {
    const existing = await prisma.reportCategory.findFirst({
      where: { name: category.name },
    });
    if (!existing) {
      await prisma.reportCategory.create({
        data: {
          name: category.name,
          description: category.description,
          subcategories: {
            create: category.subcategories,
          },
        },
      });
    }
  }

  console.log("✅ Seeded post report categories successfully.");
}
