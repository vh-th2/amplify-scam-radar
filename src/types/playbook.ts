export type AdvisoryLang = 'en' | 'zu' | 've';

export interface Playbook {
  playbook_id: string;
  title_en: string;
  status: string;
  recovery_scam_flag: boolean;
  confidence: {
    score: number;
    tier: string;
    verification_state: string;
  };
  origin: {
    primary_language: string;
    source_name: string;
    region_code: string;
  };
  corridor_mapping: {
    regional_lag_days: number;
    target_regions: string[];
  };
  indicators: string[];
  translations: Record<AdvisoryLang, { summary: string; consumer_brief: string }>;
}