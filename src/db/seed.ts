import "dotenv/config";
import { seedDatabase } from "./seed-data";
import { pool } from "./index";

async function main() {
  const result = await seedDatabase();
  if (result.seeded) {
    console.log("Seeded Reputation & Feedback Intelligence Engine:", result.counts);
  } else {
    console.log("Database already seeded — skipped.");
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
