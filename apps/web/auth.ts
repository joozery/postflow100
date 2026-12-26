import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { apiInternal } from "@/lib/server-api";

const credentials = z.object({ email: z.email(), password: z.string().min(1).max(128) });

declare module "next-auth" {
  interface Session {
    sessionId: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(input) {
        const parsed = credentials.safeParse(input);
        if (!parsed.success) return null;
        const response = await apiInternal("/auth/login", parsed.data);
        if (!response.ok) return null;
        const user = (await response.json()) as { userId: string; sessionId: string; name: string; email: string };
        return { id: user.userId, name: user.name, email: user.email, sessionId: user.sessionId };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.sessionId = (user as { sessionId?: string }).sessionId;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.sessionId = String(token.sessionId ?? "");
      return session;
    },
  },
});
