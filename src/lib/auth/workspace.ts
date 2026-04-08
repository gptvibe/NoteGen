import { db } from "@/lib/db";
import type { AuthSession } from "@/lib/shared/schemas/auth";

export async function ensureWorkspaceForSession(session: AuthSession) {
  const user = await db.user.upsert({
    where: {
      id: session.userId,
    },
    update: {
      email: session.email,
    },
    create: {
      id: session.userId,
      email: session.email,
      name: session.email.split("@")[0],
    },
  });

  const workspace = await db.workspace.upsert({
    where: {
      id: session.workspaceId,
    },
    update: {
      name: "Scaffold Workspace",
      slug: "scaffold-workspace",
    },
    create: {
      id: session.workspaceId,
      name: "Scaffold Workspace",
      slug: "scaffold-workspace",
    },
  });

  await db.membership.upsert({
    where: {
      userId_workspaceId: {
        userId: user.id,
        workspaceId: workspace.id,
      },
    },
    update: {
      role: session.role,
    },
    create: {
      userId: user.id,
      workspaceId: workspace.id,
      role: session.role,
    },
  });

  return {
    user,
    workspace,
  };
}
