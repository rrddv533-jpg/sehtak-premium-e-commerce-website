import "dotenv/config";
import { open, seedEssentials } from "./seed-core";

const { db, client, name } = open();
await seedEssentials(db);
await client.end();
console.log(`Launch data is in "${name}". Prices, delivery fees and shops are intentionally empty: set them in the dashboard.`);
