// score.utils.ts
import { PrismaClient, ScoreEntityType } from "@prisma/client";
import { EntityType } from "../../common/enums/entity-type.enum";
const prisma = new PrismaClient();

export async function applyAuthorScore({
  actorId,
  actorType,
  targetId,
  targetType,
  weight = 0,
  key,
}: {
  actorId: string;
  actorType: EntityType;
  targetId: string;
  targetType: EntityType;
  weight: number;
  key: {
    actorId_actorType_targetId_targetType: {
      actorId: string;
      actorType: ScoreEntityType;
      targetId: string;
      targetType: ScoreEntityType;
    };
  };
}) {
  // ============ UPSERT ============
  return prisma.interestScore.upsert({
    where: key,
    create: {
      actorId,
      actorType,
      targetId,
      targetType,
      score: weight,
    },
    update: {
      score:
        weight > 0 ? { increment: weight } : { decrement: Math.abs(weight) },
    },
  });
}
