import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { touchUserSeen } from "@/lib/admin-users";
import { prisma } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Uživatelské jméno", type: "text" },
        password: { label: "Heslo", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username;
        const password = credentials?.password;
        if (typeof username !== "string" || typeof password !== "string") {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { username: username.trim().toLowerCase() },
        });
        if (!user || !user.active) return null;

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;

        const now = new Date();
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: now, lastSeenAt: now },
        });

        return {
          id: user.id,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.role = user.role;
        token.lastSeenTouch = Date.now();
        return token;
      }

      if (typeof token.id !== "string") return token;

      // Keep role/active in sync with DB (admin promotions/demotions, deactivation).
      const dbUser = await prisma.user.findUnique({
        where: { id: token.id },
        select: { role: true, active: true },
      });
      if (!dbUser || !dbUser.active) {
        return null;
      }
      token.role = dbUser.role;
      token.lastSeenTouch = touchUserSeen(
        token.id,
        typeof token.lastSeenTouch === "number"
          ? token.lastSeenTouch
          : undefined,
      );
      return token;
    },
    async session({ session, token }) {
      if (!token.id || !token.role) {
        return session;
      }
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  trustHost: true,
});

export async function requireSession() {
  const session = await auth();
  if (!session?.user) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return session;
}

/** Delete recipes: ADMIN or EDITOR. */
export function canDeleteRecipes(role: string | undefined | null) {
  return role === "ADMIN" || role === "EDITOR";
}

/** Delete folders: same as recipes, ADMIN or EDITOR. */
export function canDeleteFolders(role: string | undefined | null) {
  return canDeleteRecipes(role);
}

/** Backups (import/export): ADMIN only. */
export function canManageBackups(role: string | undefined | null) {
  return role === "ADMIN";
}

/** User management: ADMIN only. */
export function canManageUsers(role: string | undefined | null) {
  return role === "ADMIN";
}

/** General tag catalog: ADMIN only. */
export function canManageTags(role: string | undefined | null) {
  return role === "ADMIN";
}
