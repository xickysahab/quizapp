import prisma from '../config/prisma';

/** The role of a host whom an admin has deactivated. */
export const INACTIVE = 'INACTIVE';

/**
 * Whoever makes a request. A sign-in is good for a week, so a deactivated host is
 * turned away here, on every request, and not only at the next sign-in.
 */
export async function findUser(userId: string | undefined) {
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return user?.role === INACTIVE ? null : user;
}

export function canManageEvent(
  user: { id: string; role: string },
  event: { hostId: string }
): boolean {
  return user.role === 'ADMIN' || event.hostId === user.id;
}

/** True when this user may manage the event. Collapses the load-user + check pair. */
export async function canManage(
  userId: string | undefined,
  event: { hostId: string }
): Promise<boolean> {
  const user = await findUser(userId);
  return !!user && canManageEvent(user, event);
}
