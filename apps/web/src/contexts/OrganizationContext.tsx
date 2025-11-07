"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useMemo,
} from "react";
import { useUserOrganizationsQuery } from "@/hooks/api/organizations/use-user-organizations.query";

export type Organization = {
  id: string;
  name: string;
  legalName?: string | null;
  document?: string | null;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
};

type OrganizationContextType = {
  organizations: Organization[];
  currentOrganization: Organization | null;
  currentPermissions: string[];
  setCurrentOrganization: (org: Organization | null) => void;
  hasPermission: (permission: string) => boolean;
  isLoading: boolean;
};

const OrganizationContext = createContext<OrganizationContextType | undefined>(
  undefined
);

export const CURRENT_ORG_ID_KEY = "currentOrgId";

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Fetch organizations using React Query
  const { data: organizations = [], isLoading } = useUserOrganizationsQuery();

  // Initialize currentOrgId from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedOrgId = localStorage.getItem(CURRENT_ORG_ID_KEY);
      if (savedOrgId) {
        setCurrentOrgId(savedOrgId);
      }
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
        localStorage.setItem(CURRENT_ORG_ID_KEY, org.id);
      } else {
        setCurrentOrgId(null);
        localStorage.removeItem(CURRENT_ORG_ID_KEY);
      }
    }
  };

  const hasPermission = (permission: string): boolean => {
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
        isLoading,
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
