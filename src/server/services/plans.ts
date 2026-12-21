import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/server/db";
import { plans } from "@/server/db/schema";

export const listPlans = () => db.select().from(plans).orderBy(asc(plans.sortOrder));
