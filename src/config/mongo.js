import { MongoClient } from "mongodb";

let client;
let database;

export async function connectMongo(mongoUri) {
  if (!mongoUri) {
    throw new Error("Missing MongoDB URI.");
  }

  if (database) {
    return { client, database };
  }

  client = new MongoClient(mongoUri);
  await client.connect();
  database = client.db();

  return { client, database };
}

export async function closeMongo() {
  if (client) {
    await client.close();
    client = undefined;
    database = undefined;
  }
}

export function getDatabase() {
  if (!database) {
    throw new Error("MongoDB is not connected.");
  }

  return database;
}
