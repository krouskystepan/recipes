import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";

export const adminUserSelect = {
  id: true,
  username: true,
  name: true,
  role: true,
  active: true,
  createdAt: true,
  lastLoginAt: true,
  lastSeenAt: true,
  _count: {
    select: {
      recipesCreated: true,
      favorites: true,
      visits: true,
    },
  },
} as const;

export type AdminUserRecord = {
  id: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  lastSeenAt: Date | null;
  _count: {
    recipesCreated: number;
    favorites: number;
    visits: number;
  };
};

export type AdminUserDto = {
  id: string;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  recipesCreated: number;
  favoritesCount: number;
  visitsCount: number;
};

export function parseRole(value: unknown): Role | null {
  if (value === "USER" || value === "EDITOR" || value === "ADMIN") {
    return value;
  }
  return null;
}

export function toAdminUserDto(user: AdminUserRecord): AdminUserDto {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    lastSeenAt: user.lastSeenAt?.toISOString() ?? null,
    recipesCreated: user._count.recipesCreated,
    favoritesCount: user._count.favorites,
    visitsCount: user._count.visits,
  };
}

export async function listAdminUsers() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: adminUserSelect,
  });
  return users.map(toAdminUserDto);
}

const SEEN_TOUCH_MS = 5 * 60 * 1000;

/** Update lastSeenAt at most once per 5 minutes (fire-and-forget). */
export function touchUserSeen(userId: string, lastTouchMs?: number) {
  const now = Date.now();
  if (lastTouchMs && now - lastTouchMs < SEEN_TOUCH_MS) {
    return lastTouchMs;
  }
  void prisma.user
    .update({
      where: { id: userId },
      data: { lastSeenAt: new Date(now) },
    })
    .catch(() => {});
  return now;
}
