import { freshDatabase } from "./test-db";

export default async function setup() {
  const { stop } = await freshDatabase("test");
  return stop;
}
