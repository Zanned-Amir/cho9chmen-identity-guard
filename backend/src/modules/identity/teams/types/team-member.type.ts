export const TEAM_MEMBER_ROLE = {
  LEAD: 'LEAD',
  MEMBER: 'MEMBER',
} as const;

export type TeamMemberRole =
  (typeof TEAM_MEMBER_ROLE)[keyof typeof TEAM_MEMBER_ROLE];
