import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { AppConfig } from "../shared/config.js";

const migrationsFolder = fileURLToPath(
  new URL("../../drizzle/", import.meta.url),
);

const createDatabase = (dbPath: AppConfig["databasePath"]) => {
  const isMemoryDatabase = dbPath === ":memory:";
  const databasePath = isMemoryDatabase ? dbPath : resolve(dbPath);

  if (!isMemoryDatabase) mkdirSync(dirname(databasePath), { recursive: true });

  const client = new DatabaseSync(databasePath);

  try {
    client.exec("PRAGMA foreign_keys = ON");

    const database = drizzle({ client });
    migrate(database, { migrationsFolder });

    return { client, database };
  } catch (err) {
    client.close();
    throw err;
  }
};

type WalletDatabase = ReturnType<typeof createDatabase>["database"];

export type { WalletDatabase };

export { createDatabase };
