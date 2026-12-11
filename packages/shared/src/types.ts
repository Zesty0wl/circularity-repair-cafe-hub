export type UserRole = 'super_admin' | 'admin' | 'repairer' | 'desk';

// `awaiting_return` means the repair is paused: the visitor is coming back
// with a part at a later session. `offsite` means a repairer has taken the
// item home to work on, and will bring it back. Both are open states, not
// finished ones.
export type RepairStatus =
  | 'waiting'
  | 'in_progress'
  | 'completed'
  | 'cannot_repair'
  | 'awaiting_return'
  | 'offsite'
  | 'returned';

export type EventStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';

export type ImageStage = 'check_in' | 'during_repair' | 'completed';

export interface PublicCafe {
  name: string;
  tagline: string | null;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone?: string | null;
  address: string | null;
  socialLinks: Record<string, string>;
  primaryColor: string | null;
  accentColor: string | null;
  headingFont: string | null;
  bodyFont: string | null;
}

export interface PublicEvent {
  id: string;
  name: string;
  description: string | null;
  date: string;
  startTime: string;
  endTime: string;
  status: EventStatus;
  venue: {
    name: string;
    address: string | null;
    postcode: string | null;
  };
}

export interface PublicSkillCategory {
  id: string;
  name: string;
  icon: string;
  colour: string;
  repairerCount: number;
}

export interface PublicRepairer {
  id: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  skills: string[];
  joinDate: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  avatarUrl: string | null;
}
