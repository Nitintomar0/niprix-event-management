export interface FeatureSpec {
  id: string;
  category: string;
  title: string;
  description: string;
  metric: string;
  iconName: "calendar" | "ticket" | "shield" | "layers" | "sparkles" | "activity";
}

export interface DashboardEventRow {
  id: string;
  name: string;
  dateLabel: string;
  venue: string;
  capacityUsed: number;
  capacityTotal: number;
  status: "Active" | "Upcoming" | "Scheduled" | "Drafting" | "Capacity Review";
}

export interface ArchitectureLayer {
  layer: string;
  stack: string;
  responsibility: string;
  status: string;
}
