import { type ExecutionContext, createParamDecorator } from '@nestjs/common';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { TEAM_MEMBER_ROLE } from 'src/modules/identity/teams/types/team-member.type';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import type { EntityManager } from 'typeorm';

/** Global permission that lifts every helpdesk restriction (support managers). */
export const HELPDESK_MANAGE_PERMISSION = 'helpdesk:manage';

/** The authenticated user and what AuthorizationGuard resolved for them. */
export interface HelpdeskCaller {
  user: User;
  is_manager: boolean;
}

/**
 * Who is acting, for agent routes. AuthorizationGuard has already put the
 * caller's effective permissions on the request.
 */
export const Caller = createParamDecorator(
  (_data: unknown, context: ExecutionContext): HelpdeskCaller => {
    const request = context.switchToHttp().getRequest();
    const permissions = request.userPermissions as Set<string> | undefined;
    return {
      user: request.user,
      is_manager: permissions?.has(HELPDESK_MANAGE_PERMISSION) ?? false,
    };
  }
);

/** An agent's standing: managers see everything; others see their teams' tickets. */
export interface AgentScope extends HelpdeskCaller {
  team_ids: number[];
  lead_team_ids: number[];
}

export async function resolveAgentScope(
  manager: EntityManager,
  caller: HelpdeskCaller
): Promise<AgentScope> {
  const memberships = await manager.find(TeamMember, {
    where: { user_id: caller.user.id, is_active: true },
    select: ['team_id', 'role'],
  });
  return {
    ...caller,
    team_ids: memberships.map((m) => m.team_id),
    lead_team_ids: memberships
      .filter((m) => m.role === TEAM_MEMBER_ROLE.LEAD)
      .map((m) => m.team_id),
  };
}

export function canSee(
  scope: AgentScope,
  ticket: { team_id: number | null; assignee_id: number | null }
) {
  return (
    scope.is_manager ||
    ticket.assignee_id === scope.user.id ||
    (ticket.team_id !== null && scope.team_ids.includes(ticket.team_id))
  );
}

/** Work on it (reply, status, escalate): its assignee, a lead of its team, or a manager. */
export function canWork(
  scope: AgentScope,
  ticket: { team_id: number | null; assignee_id: number | null }
) {
  return (
    scope.is_manager ||
    ticket.assignee_id === scope.user.id ||
    (ticket.team_id !== null && scope.lead_team_ids.includes(ticket.team_id))
  );
}

/** Reassign within the team: a lead of its team, or a manager. */
export function canAssign(scope: AgentScope, ticket: { team_id: number | null }) {
  return (
    scope.is_manager || (ticket.team_id !== null && scope.lead_team_ids.includes(ticket.team_id))
  );
}
