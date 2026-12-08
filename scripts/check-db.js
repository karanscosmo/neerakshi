import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { schema } from "../src/db/schema.js";

const db = drizzle(new Database("./data/app/neerakshi.db"));

// Count existing records
const fieldsCount = await db.$count(schema.fields);
const advisoriesCount = await db.$count(schema.advisories);
const irrigationEventsCount = await db.$count(schema.irrigation_events);

console.log("Existing database records:");
console.log("  fields:", fieldsCount);
console.log("  advisories:", advisoriesCount);
console.log("  irrigation_events:", irrigationEventsCount);

// Show sample records
const fields = await db.$select(schema.fields).limit(3).all();
console.log("\nFields sample:");
console.log("  ", JSON.stringify(fields, null, 2));

// Check if we can insert
console.log("\nDatabase connection OK");
process.exit(0);