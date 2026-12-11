import "next-auth";

declare module "next-auth" {
  interface User {
    version?: number;
  }
  interface Session {
    user?: { id: string; name: string | null; email: string | null };
  }
}
