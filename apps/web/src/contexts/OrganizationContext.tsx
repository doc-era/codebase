"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";

type Organization = {
  id: string;
  name: string;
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
  setOrganizations: (orgs: Organization[]) => void;
  setCurrentOrganization: (org: Organization | null) => void;
  hasPermission: (permission: string) => boolean;
};

const OrganizationContext = createContext<OrganizationContextType | undefined>(
  undefined
);

const ORGANIZATIONS_KEY = "organizations";
const CURRENT_ORG_KEY = "currentOrganization";

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const [organizations, setOrganizationsState] = useState<Organization[]>([]);
  const [currentOrganization, setCurrentOrganizationState] =
    useState<Organization | null>(null);
  const [currentPermissions, setCurrentPermissions] = useState<string[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedOrgs = localStorage.getItem(ORGANIZATIONS_KEY);
      const savedCurrentOrg = localStorage.getItem(CURRENT_ORG_KEY);

      if (savedOrgs) {
        try {
          const parsedOrgs = JSON.parse(savedOrgs);
          setOrganizationsState(parsedOrgs);
        } catch (error) {
          console.error(
            "Failed to parse organizations from localStorage",
            error
          );
        }
      }

      if (savedCurrentOrg) {
        try {
          const parsedCurrentOrg = JSON.parse(savedCurrentOrg);
          setCurrentOrganizationState(parsedCurrentOrg);
        } catch (error) {
          console.error(
            "Failed to parse current organization from localStorage",
            error
          );
        }
      }

      setIsInitialized(true);
    }
  }, []);

  // Update current permissions whenever current organization changes
  useEffect(() => {
    if (currentOrganization) {
      // Flatten all permissions from all permission sets
      const permissions = currentOrganization.permissionSets.flatMap(
        (set) => set.permissions
      );
      // Remove duplicates
      const uniquePermissions = Array.from(new Set(permissions));
      setCurrentPermissions(uniquePermissions);
    } else {
      setCurrentPermissions([]);
    }
  }, [currentOrganization]);

  const setOrganizations = (orgs: Organization[]) => {
    setOrganizationsState(orgs);
    if (typeof window !== "undefined") {
      localStorage.setItem(ORGANIZATIONS_KEY, JSON.stringify(orgs));
    }
  };

  const setCurrentOrganization = (org: Organization | null) => {
    setCurrentOrganizationState(org);
    if (typeof window !== "undefined") {
      if (org) {
        localStorage.setItem(CURRENT_ORG_KEY, JSON.stringify(org));
      } else {
        localStorage.removeItem(CURRENT_ORG_KEY);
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
        setOrganizations,
        setCurrentOrganization,
        hasPermission,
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
