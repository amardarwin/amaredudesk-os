import {
  Apparatus,
  Purchase,
  UsageRecord,
  BrokenRecord,
  User,
  RecordStatus,
  SchoolSettings,
  Category,
  Unit,
  UsageType,
} from '../types';
import { loadLocalState, pushCloudSection } from '../../services/cloudSync';
import { getCurrentSession } from '../utils/session';

export const API_BASE = '';

interface LabStoreState {
  apparatus: Apparatus[];
  purchases: Purchase[];
  usage: UsageRecord[];
  broken: BrokenRecord[];
  settings: SchoolSettings;
}

const DEFAULT_APPARATUS: Apparatus[] = [
  { id: 'app_1', schoolCode: 'GHS-AMAREDUDESK', name: 'Beaker (250 ml Borosilicate)', category: Category.CHEMISTRY, specification: 'Borosil 250ml Graduated', totalQuantity: 24, unit: Unit.PIECES, minQuantity: 6, location: 'Almirah A-1' },
  { id: 'app_2', schoolCode: 'GHS-AMAREDUDESK', name: 'Test Tubes (15×125 mm)', category: Category.CHEMISTRY, specification: 'Hard Glass Borosilicate', totalQuantity: 48, unit: Unit.PIECES, minQuantity: 12, location: 'Almirah A-2' },
  { id: 'app_3', schoolCode: 'GHS-AMAREDUDESK', name: 'Dilute Hydrochloric Acid (HCl)', category: Category.CHEMISTRY, specification: '500 ml Reagent Bottle', totalQuantity: 4, unit: Unit.BOTTLES, minQuantity: 2, location: 'Acid Cabinet' },
  { id: 'app_4', schoolCode: 'GHS-AMAREDUDESK', name: 'Litmus Paper (Red & Blue)', category: Category.CHEMISTRY, specification: '100 Strips / Box', totalQuantity: 8, unit: Unit.BOXES, minQuantity: 3, location: 'Drawer C-1' },
  { id: 'app_5', schoolCode: 'GHS-AMAREDUDESK', name: 'Concave Mirror (f = 15 cm)', category: Category.PHYSICS, specification: '50 mm Diameter Optical Glass', totalQuantity: 12, unit: Unit.PIECES, minQuantity: 4, location: 'Optics Rack B-1' },
  { id: 'app_6', schoolCode: 'GHS-AMAREDUDESK', name: 'Convex Lens (f = 20 cm)', category: Category.PHYSICS, specification: '50 mm Optical Glass', totalQuantity: 10, unit: Unit.PIECES, minQuantity: 4, location: 'Optics Rack B-1' },
  { id: 'app_7', schoolCode: 'GHS-AMAREDUDESK', name: 'Digital Multimeter / Ammeter', category: Category.PHYSICS, specification: '0–5A DC / Dual Range', totalQuantity: 6, unit: Unit.PIECES, minQuantity: 2, location: 'Physics Shelf P-2' },
  { id: 'app_8', schoolCode: 'GHS-AMAREDUDESK', name: 'Compound Microscope (Student)', category: Category.BIOLOGY, specification: '10× / 45× Objectives', totalQuantity: 5, unit: Unit.PIECES, minQuantity: 2, location: 'Bio Cabinet M-1' },
  { id: 'app_9', schoolCode: 'GHS-AMAREDUDESK', name: 'Prepared Slides Set (Mitosis/Stomata)', category: Category.BIOLOGY, specification: '25 Permanent Slides Box', totalQuantity: 3, unit: Unit.BOXES, minQuantity: 1, location: 'Bio Cabinet M-2' },
];

const DEFAULT_USAGE: UsageRecord[] = [
  {
    id: 'use_1',
    schoolCode: 'GHS-AMAREDUDESK',
    date: new Date().toISOString().slice(0, 10),
    className: '10',
    chapter: 'Ch 2: Acids, Bases and Salts',
    activity: 'Testing pH & Litmus reaction with Dilute HCl',
    apparatusUsed: [
      { apparatusId: 'app_2', quantity: 6 },
      { apparatusId: 'app_4', quantity: 1 },
    ],
    usageType: UsageType.CONSUMABLE,
    status: RecordStatus.SUBMITTED,
    createdBy: 'u1',
    teacherName: 'Amarjeet Singh',
  },
];

function readStore(): LabStoreState {
  const existing = loadLocalState('scienceLabState', null);
  if (existing && Array.isArray(existing.apparatus)) {
    return existing as LabStoreState;
  }
  const initial: LabStoreState = {
    apparatus: DEFAULT_APPARATUS,
    purchases: [],
    usage: DEFAULT_USAGE,
    broken: [],
    settings: {
      schoolId: 'GHS-AMAREDUDESK',
      schoolName: 'Govt. High School (AmaЯEduDesk)',
      labName: 'Composite Science Laboratory',
      currentAcademicYear: getCurrentSession(),
      headOfSchool: 'Amarjeet Singh',
    },
  };
  pushCloudSection('scienceLabState', initial);
  return initial;
}

function writeStore(next: LabStoreState) {
  pushCloudSection('scienceLabState', next);
  window.dispatchEvent(new CustomEvent('amaredudesk-lab-updated', { detail: next }));
}

export const StorageService = {
  saveToken: () => {},
  getToken: () => 'offline-local',
  clearToken: () => {},
  isSystemInitialized: (): boolean => true,
  getCurrentUser: (): User | null => null,
  logout: () => {},

  getApparatus: async (): Promise<Apparatus[]> => {
    return readStore().apparatus;
  },

  saveApparatus: async (item: Apparatus): Promise<Apparatus> => {
    const store = readStore();
    const id = item.id || `app_${Date.now()}`;
    const record: Apparatus = { ...item, id, schoolCode: item.schoolCode || store.settings.schoolId };
    const idx = store.apparatus.findIndex((a) => a.id === id);
    if (idx >= 0) store.apparatus[idx] = record;
    else store.apparatus.unshift(record);
    writeStore(store);
    return record;
  },

  updateApparatus: async (id: string, updates: Partial<Apparatus>): Promise<Apparatus | null> => {
    const store = readStore();
    const idx = store.apparatus.findIndex((a) => a.id === id);
    if (idx < 0) return null;
    store.apparatus[idx] = { ...store.apparatus[idx], ...updates, id };
    writeStore(store);
    return store.apparatus[idx];
  },

  deleteApparatus: async (id: string): Promise<void> => {
    const store = readStore();
    store.apparatus = store.apparatus.filter((a) => a.id !== id);
    writeStore(store);
  },

  getPurchases: async (): Promise<Purchase[]> => {
    return readStore().purchases;
  },

  addPurchase: async (purchase: Purchase): Promise<void> => {
    const store = readStore();
    const id = purchase.id || `pur_${Date.now()}`;
    const rec: Purchase = { ...purchase, id, schoolCode: purchase.schoolCode || store.settings.schoolId };
    store.purchases.unshift(rec);
    // Auto-increment inventory stock
    const item = store.apparatus.find((a) => a.id === rec.apparatusId);
    if (item) {
      item.totalQuantity = (Number(item.totalQuantity) || 0) + (Number(rec.quantity) || 0);
    }
    writeStore(store);
  },

  deletePurchase: async (id: string): Promise<void> => {
    const store = readStore();
    store.purchases = store.purchases.filter((p) => p.id !== id);
    writeStore(store);
  },

  getUsage: async (filterByUserId?: string): Promise<UsageRecord[]> => {
    const list = readStore().usage;
    if (filterByUserId) return list.filter((u) => u.createdBy === filterByUserId);
    return list;
  },

  addUsage: async (usage: UsageRecord): Promise<void> => {
    const store = readStore();
    const id = usage.id || `use_${Date.now()}`;
    const rec: UsageRecord = {
      ...usage,
      id,
      schoolCode: usage.schoolCode || store.settings.schoolId,
      status: usage.status || RecordStatus.DRAFT,
    };
    store.usage.unshift(rec);
    writeStore(store);
  },

  updateUsageStatus: async (
    id: string,
    status: RecordStatus,
    actor: User,
    remarks?: string,
    auditNote?: string
  ): Promise<void> => {
    const store = readStore();
    const idx = store.usage.findIndex((u) => u.id === id);
    if (idx < 0) return;
    const prev = store.usage[idx];
    const updated: UsageRecord = { ...prev, status };
    if (status === RecordStatus.VERIFIED) {
      updated.verifiedBy = actor.name;
      updated.verifiedAt = new Date().toISOString();
      if (remarks) updated.verificationRemarks = remarks;
    } else if (status === RecordStatus.APPROVED || status === RecordStatus.REJECTED) {
      updated.approvedBy = actor.name;
      updated.approvedAt = new Date().toISOString();
      if (remarks) updated.approvalRemarks = remarks;
      if (auditNote) {
        updated.isSelfApproved = true;
        updated.auditNote = auditNote;
      }
      // Deduct consumable stock once when approved
      if (status === RecordStatus.APPROVED && prev.status !== RecordStatus.APPROVED && prev.usageType === UsageType.CONSUMABLE) {
        prev.apparatusUsed.forEach((u) => {
          const item = store.apparatus.find((a) => a.id === u.apparatusId);
          if (item) item.totalQuantity = Math.max(0, (Number(item.totalQuantity) || 0) - (Number(u.quantity) || 0));
        });
      }
    }
    store.usage[idx] = updated;
    writeStore(store);
  },

  getBroken: async (): Promise<BrokenRecord[]> => {
    return readStore().broken;
  },

  addBroken: async (record: BrokenRecord): Promise<void> => {
    const store = readStore();
    const id = record.id || `brk_${Date.now()}`;
    const rec: BrokenRecord = {
      ...record,
      id,
      schoolCode: record.schoolCode || store.settings.schoolId,
      status: record.status || RecordStatus.SUBMITTED,
    };
    store.broken.unshift(rec);
    writeStore(store);
  },

  updateBrokenStatus: async (id: string, status: RecordStatus, actor: User): Promise<void> => {
    const store = readStore();
    const idx = store.broken.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const prev = store.broken[idx];
    const updated: BrokenRecord = { ...prev, status };
    if (status === RecordStatus.VERIFIED) {
      updated.verifiedBy = actor.name;
      updated.verifiedAt = new Date().toISOString();
    } else if (status === RecordStatus.APPROVED || status === RecordStatus.REJECTED) {
      updated.approvedBy = actor.name;
      updated.approvedAt = new Date().toISOString();
      // Deduct non-repairable stock only upon final School Head approval
      if (status === RecordStatus.APPROVED && prev.status !== RecordStatus.APPROVED && !prev.repairable) {
        const item = store.apparatus.find((a) => a.id === prev.apparatusId);
        if (item) item.totalQuantity = Math.max(0, (Number(item.totalQuantity) || 0) - (Number(prev.quantity) || 0));
      }
    }
    store.broken[idx] = updated;
    writeStore(store);
  },

  deleteBroken: async (id: string): Promise<void> => {
    const store = readStore();
    store.broken = store.broken.filter((b) => b.id !== id);
    writeStore(store);
  },

  getSettings: async (): Promise<SchoolSettings> => {
    return readStore().settings;
  },

  saveSettings: async (settings: SchoolSettings): Promise<void> => {
    const store = readStore();
    store.settings = { ...store.settings, ...settings };
    writeStore(store);
  },

  exportFullBackup: (): LabStoreState => readStore(),
  importFullBackup: (payload: Partial<LabStoreState>) => {
    const store = readStore();
    writeStore({
      apparatus: payload.apparatus || store.apparatus,
      purchases: payload.purchases || store.purchases,
      usage: payload.usage || store.usage,
      broken: payload.broken || store.broken,
      settings: payload.settings || store.settings,
    });
  },
};
