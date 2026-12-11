import "server-only";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "./options";

export const currentIdentity = cache(async () => {
  const options = getAuthOptions();
  if (!options) return null;
  try {
    const session = await getServerSession(options);
    return session?.user?.id ? session.user : null;
  } catch {
    return null;
  }
});
