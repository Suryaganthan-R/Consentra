import "server-only";
import { env } from "@/env";

/** The policies name a real legal entity, so they are published only once one is configured. */
export function legalDetails() {
  const { LEGAL_ENTITY_NAME: name, LEGAL_ADDRESS: address, CONTACT_EMAIL: email } = env;
  return name && address && email ? { name, address, email } : null;
}
