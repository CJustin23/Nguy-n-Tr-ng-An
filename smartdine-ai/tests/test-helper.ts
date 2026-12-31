import { prisma } from "@/lib/db";
import { seedDatabase } from "../prisma/seed";

export async function resetAndSeedTestDb() {
  return seedDatabase(prisma);
}
