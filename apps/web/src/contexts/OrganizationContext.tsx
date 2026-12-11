"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useMemo,
} from "react";
import type { Locale } from "@doc-era/i18n";
import type { PermissionSetSystemKey } from "@/lib/permission-sets";
import { useUserOrganizationsQuery } from "@/hooks/api/organizations/use-user-organizations.query";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useSubscriptionAccessQuery } from "@/hooks/api/organizations/subscriptions/use-subscription-access.query";
import { isAllowedWhenReadOnly } from "@/lib/read-only-permissions";
import {
  getCurrentOrgId as readStoredOrgId,
  getStoredUser,
  setCurrentOrgId as storeCurrentOrgId,
} from "@/lib/session";

export type Organization = {
  id: string;
  name: string;
  slug?: string;
  legalName?: string | null;
  document?: string | null;
  /** Language of org-wide content (customer/signer emails, portal). */
  defaultLanguage?: Locale;
  /** IANA time zone, e.g. America/Sao_Paulo. */
  timezone?: string;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    systemKey?: PermissionSetSystemKey | null;
    permissions: string[];
  }>;
};

type OrganizationContextType = {
  organizations: Organization[];
  currentOrganization: Organization | null;
  currentPermissions: string[];
  setCurrentOrganization: (org: Organization | null) => void;
  hasPermission: (permission: string) => boolean;
  /**
   * The organization can only be read (free trial over or subscription not
   * active): write permissions are reported as missing by hasPermission.
   */
  isReadOnly: boolean;
  isLoading: boolean;
  /** The organizations request failed (e.g. network error). */
  isError: boolean;
  refetch: () => void;
};

const OrganizationContext = createContext<OrganizationContextType | undefined>(
  undefined
);

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  // User id read directly from storage on mount, to tell "user not resolved
  // by useCurrentUser yet" apart from "no user" (the query is disabled in both).
  const [storedUserId, setStoredUserId] = useState<string | null>(null);
  const currentUserId = useCurrentUser()?.id ?? null;

  // Fetch organizations using React Query
  const {
    data: organizations = [],
    isLoading: isQueryLoading,
    isError,
    refetch,
  } = useUserOrganizationsQuery();
  const isLoading =
    isQueryLoading || (storedUserId !== null && currentUserId !== storedUserId);

  // Initialize currentOrgId from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedOrgId = readStoredOrgId();
      if (savedOrgId) {
        setCurrentOrgId(savedOrgId);
      }
      setStoredUserId(getStoredUser()?.id ?? null);
      setIsInitialized(true);
    }
  }, []);

  // Auto-select organization if orgId is saved and organizations are loaded
  useEffect(() => {
    if (isInitialized && !isLoading && organizations.length > 0) {
      if (currentOrgId) {
        // Check if the saved orgId exists in the fetched organizations
        const orgExists = organizations.some((org) => org.id === currentOrgId);
        if (!orgExists && organizations.length > 0) {
          // If saved org doesn't exist, select the first one
          setCurrentOrgId(organizations[0].id);
        }
      } else {
        // If no orgId is saved, select the first organization
        setCurrentOrgId(organizations[0].id);
      }
    }
  }, [isInitialized, isLoading, organizations, currentOrgId]);

  // Calculate current organization from fetched organizations
  const currentOrganization = useMemo(() => {
    if (!currentOrgId || organizations.length === 0) return null;
    return organizations.find((org) => org.id === currentOrgId) || null;
  }, [currentOrgId, organizations]);

  // Calculate current permissions
  const currentPermissions = useMemo(() => {
    if (!currentOrganization) return [];
    // Flatten all permissions from all permission sets
    const permissions = currentOrganization.permissionSets.flatMap(
      (set) => set.permissions
    );
    // Remove duplicates
    return Array.from(new Set(permissions));
  }, [currentOrganization]);

  const setCurrentOrganization = (org: Organization | null) => {
    if (typeof window !== "undefined") {
      if (org) {
        setCurrentOrgId(org.id);
        storeCurrentOrgId(org.id);
      } else {
        setCurrentOrgId(null);
        storeCurrentOrgId(null);
      }
    }
  };

  const { data: subscriptionAccess } = useSubscriptionAccessQuery(
    currentOrganization?.id
  );
  const isReadOnly = subscriptionAccess?.hasAccess === false;

  const hasPermission = (permission: string): boolean => {
    if (isReadOnly && !isAllowedWhenReadOnly(permission)) return false;
    return currentPermissions.includes(permission);
  };

  return (
    <OrganizationContext.Provider
      value={{
        organizations,
        currentOrganization,
        currentPermissions,
        setCurrentOrganization,
        hasPermission,
        isReadOnly,
        isLoading,
        isError,
        refetch: () => void refetch(),
      }}
    >
      {isInitialized ? children : null}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error(
      "useOrganization must be used within an OrganizationProvider"
    );
  }
  return context;
}
