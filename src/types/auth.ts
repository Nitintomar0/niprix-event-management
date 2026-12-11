export type OrganizationStatus = "active" | "inactive" | "suspended";

export interface AuthenticatedOrganization {
  id: string;
  organizationName: string;
  email: string;
  phone: string | null;
  description: string | null;
  logoPath: string | null;
  logoUrl: string | null;
  status: OrganizationStatus;
}

export interface AuthenticatedAccount {
  id: string;
  email: string;
  displayName: string;
}

export interface LiveOrganizerNotification {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  href?: string;
  unread: boolean;
}

export interface DashboardAuthContext {
  user: AuthenticatedAccount;
  organization: AuthenticatedOrganization;
  notifications?: LiveOrganizerNotification[];
}
