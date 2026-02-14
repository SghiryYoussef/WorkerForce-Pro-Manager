
export type WorkerRole = 'Guardian' | 'Worker' | 'Supervisor' | 'Magasin' | 'Maintenance' | 'Geera';
export type EquipmentStatus = 'Available' | 'In Use' | 'Maintenance';

export interface Worker {
  id: string;
  name: string;
  role: WorkerRole;
  hourlyRate: number;
  createdAt: number;
}

export interface AttendanceLog {
  id: string;
  workerId: string;
  checkIn: number;
  checkOut: number | null;
  manualHours?: number; // Regular hours (e.g., 8H)
  overtimeHours?: number; // Overtime hours
  dateLabel: string; // "YYYY-MM-DD" for easy grouping and historical entry
}

export interface Equipment {
  id: string;
  name: string;
  category: string;
  status: EquipmentStatus;
  assignedToWorkerId?: string;
}

export interface Note {
  id: string;
  targetId: string; // ID of worker or equipment
  targetType: 'worker' | 'equipment';
  content: string;
  timestamp: number;
}

export interface WorkerStats {
  totalHours: number;
  totalOvertime: number;
  totalSalary: number;
  isActive: boolean;
  currentLogId: string | null;
}
