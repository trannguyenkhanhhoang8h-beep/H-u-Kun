export type SeverityLevel = 'Nghiêm trọng' | 'Trung bình' | 'Nhẹ';

export type InteractionMechanismType =
  | 'Dược động học (PK)'
  | 'Dược lực học (PD)'
  | 'Hỗn hợp (PK & PD)';

export interface PatientContext {
  age?: string;
  egfr?: string;
  notes?: string;
}

export interface StandardizedDrug {
  originalInput: string;
  genericNameEn: string;
  displayName: string;
  dosageNote?: string;
  drugClassVi: string;
  rxcui: string | null;
  fdaMatched: boolean;
  fdaPharmClass: string | null;
  fdaSetId: string | null;
  fdaInteractionExcerpt: string | null;
  fdaBoxedWarning: string | null;
}

export interface DrugInteractionItem {
  id: string;
  drugA: string;
  drugB: string;
  severity: SeverityLevel;
  mechanismType: InteractionMechanismType;
  pathwayTag: string;
  mechanism: string;
  clinicalConsequence: string;
  management: string;
  monitoringParameters: string[];
  fdaCorroborated: boolean;
  references: string[];
}

export interface AnalysisSummary {
  totalDrugs: number;
  totalPairsEvaluated: number;
  totalInteractions: number;
  majorCount: number;
  moderateCount: number;
  minorCount: number;
  overallRiskLabel: string;
  clinicalOverview: string;
}

export interface AnalysisResult {
  analyzedAt: string;
  drugs: StandardizedDrug[];
  interactions: DrugInteractionItem[];
  summary: AnalysisSummary;
  databaseSources: {
    rxNormMatchedCount: number;
    openFdaMatchedCount: number;
  };
  medicalDisclaimer: string;
}

export interface DrugSuggestion {
  name: string;
  rxCui?: string;
  strengths?: string[];
}

export interface PharmacistChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
