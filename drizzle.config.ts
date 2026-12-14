import { defineConfig } from "drizzle-kit";

const drizzleConfig = defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schemas/*.ts",
  out: "./drizzle",
});

export default drizzleConfig;
