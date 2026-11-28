/** Where the suspicious content reached the person. */
export const SCAN_CHANNEL = {
  SMS: 'sms',
  WHATSAPP: 'whatsapp',
  EMAIL: 'email',
  SOCIAL: 'social',
  CALL: 'call',
  WEB: 'web',
  QR: 'qr',
  OTHER: 'other',
} as const;
export type ScanChannel = (typeof SCAN_CHANNEL)[keyof typeof SCAN_CHANNEL];

export const SCAN_INPUT_TYPE = {
  TEXT: 'text',
  URL: 'url',
  IMAGE: 'image',
} as const;
export type ScanInputType = (typeof SCAN_INPUT_TYPE)[keyof typeof SCAN_INPUT_TYPE];

/** Who submitted the scan: a person, an organization member, or a partner over the API. */
export const SCAN_SOURCE = {
  PERSONAL: 'personal',
  ORGANIZATION: 'organization',
  API: 'api',
} as const;
export type ScanSource = (typeof SCAN_SOURCE)[keyof typeof SCAN_SOURCE];

export const SCAN_VERDICT = {
  SAFE: 'safe',
  SUSPICIOUS: 'suspicious',
  SCAM: 'scam',
} as const;
export type ScanVerdict = (typeof SCAN_VERDICT)[keyof typeof SCAN_VERDICT];

export const THREAT_CATEGORY = {
  PHISHING: 'phishing',
  SMISHING: 'smishing',
  VISHING: 'vishing',
  CEO_FRAUD: 'ceo_fraud',
  FAKE_INVOICE: 'fake_invoice',
  PRETEXTING: 'pretexting',
  PRIZE_SCAM: 'prize_scam',
  INVESTMENT_SCAM: 'investment_scam',
  JOB_SCAM: 'job_scam',
  ROMANCE_SCAM: 'romance_scam',
  IMPERSONATION: 'impersonation',
  DEEPFAKE: 'deepfake',
  MALWARE: 'malware',
  QR_PHISHING: 'qr_phishing',
  OTHER: 'other',
  NONE: 'none',
} as const;
export type ThreatCategory = (typeof THREAT_CATEGORY)[keyof typeof THREAT_CATEGORY];

/** The psychological lever the message pulls (Cialdini-style manipulation). */
export const MANIPULATION_TECHNIQUE = {
  URGENCY: 'urgency',
  AUTHORITY: 'authority',
  FEAR: 'fear',
  GREED: 'greed',
  CURIOSITY: 'curiosity',
  TRUST: 'trust',
  SCARCITY: 'scarcity',
  SOCIAL_PROOF: 'social_proof',
  RECIPROCITY: 'reciprocity',
  SECRECY: 'secrecy',
} as const;
export type ManipulationTechnique =
  (typeof MANIPULATION_TECHNIQUE)[keyof typeof MANIPULATION_TECHNIQUE];

export const INDICATOR_TYPE = {
  DOMAIN: 'domain',
  URL: 'url',
  PHONE: 'phone',
  EMAIL: 'email',
} as const;
export type IndicatorType = (typeof INDICATOR_TYPE)[keyof typeof INDICATOR_TYPE];

export interface RedFlag {
  /** The exact excerpt from the content, so a client can highlight it. */
  excerpt: string;
  reason: string;
}

export interface ExtractedIndicator {
  type: IndicatorType;
  value: string;
}

/** A signal raised by the rule engine before (and alongside) the AI. */
export interface HeuristicSignal {
  code: string;
  label: string;
  weight: number;
  excerpt?: string;
}

export interface ScanAnalysis {
  verdict: ScanVerdict;
  risk_score: number;
  category: ThreatCategory;
  techniques: ManipulationTechnique[];
  impersonated_brand: string | null;
  summary: string;
  explanation: string;
  red_flags: RedFlag[];
  advice: string[];
  language: string;
  /** Text the model read from a screenshot; null for text input. */
  extracted_text: string | null;
}

export const SIMULATION_DIFFICULTY = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
} as const;
export type SimulationDifficulty =
  (typeof SIMULATION_DIFFICULTY)[keyof typeof SIMULATION_DIFFICULTY];

export const SECURITY_EVENTS = {
  SCAN_COMPLETED: 'security.scan.completed',
} as const;
