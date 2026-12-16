import { db } from "./lib/db";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      console.info("[database] Testing connection...");

      // Test actual database connection with query
      await db.$queryRaw`SELECT NOW()`;

      console.info("[database] Connected successfully.");
    } catch (error) {
      console.error(
        "[database] Connection failed:",
        error instanceof Error ? error.message : String(error)
      );
      process.exit(1);
    } finally {
      await db.$disconnect();
    }
  }
}
