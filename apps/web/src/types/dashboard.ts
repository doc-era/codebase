export interface DashboardStats {
  totalDocuments: number;
  totalFolders: number;
  documentsByDepartment: { departmentName: string; count: number }[];
  recentDocuments: number;
  storageUsed: number;
  documentsWithoutDates: number;
}

export interface ImportantDate {
  id: string;
  documentId: string;
  documentName: string;
  label: string;
  date: string;
  daysUntil: number;
  resolved: boolean;
  departments: string[];
}

export interface RecentActivity {
  id: string;
  type: "document_created" | "version_uploaded" | "date_resolved";
  documentId: string;
  documentName: string;
  timestamp: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
  };
  metadata?: any;
}

export interface DashboardCharts {
  documentsPerMonth: { month: string; count: number }[];
  datesResolvedVsPending: { resolved: number; pending: number };
  documentsByType: { type: string; count: number }[];
}
