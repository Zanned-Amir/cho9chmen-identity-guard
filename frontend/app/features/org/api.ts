import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

export interface Page<T> {
  data: T[];
  meta: { itemsPerPage: number; totalItems: number; currentPage: number; totalPages: number };
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
  status: string;
  owner_id: number;
}

export interface OrganizationMembership {
  id: number;
  organization_id: number;
  status: string;
  joined_at: string;
  organization: Organization;
  role: { id: number; name: string; label?: string } | null;
}

export interface OrganizationMember {
  id: number;
  user_id: number;
  status: string;
  joined_at: string;
  user: { id: number; full_name: string; email: string } | null;
  role: { id: number; name: string; label?: string } | null;
}

const orgHeader = (orgId: number) => ({ headers: { "x-organization-id": orgId } });

export const orgApi = {
  listMyOrganizations: () =>
    unwrap<Page<OrganizationMembership>>(api.get("/organizations/me", { params: { limit: 50 } })),
  createOrganization: (payload: { name: string; slug: string }) =>
    unwrap<Organization>(api.post("/organizations", payload)),
  listMembers: (orgId: number) =>
    unwrap<Page<OrganizationMember>>(api.get("/organizations/current/members", { params: { limit: 100 }, ...orgHeader(orgId) })),
  inviteMember: (orgId: number, email: string) =>
    unwrap<unknown>(api.post("/organizations/current/invitations", { email }, orgHeader(orgId))),
};
