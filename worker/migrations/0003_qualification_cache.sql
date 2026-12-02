ALTER TABLE settings ADD COLUMN qualification_policy TEXT NOT NULL DEFAULT '{"enabled":false,"min_match_probability":0.8,"min_fit_score":2.0,"min_confidence":0.7}';
ALTER TABLE leads ADD COLUMN qualification TEXT NOT NULL DEFAULT '{}';
ALTER TABLE leads ADD COLUMN enrichment_status TEXT NOT NULL DEFAULT 'not_requested';
ALTER TABLE leads ADD COLUMN cache_hit BIGINT NOT NULL DEFAULT 0;
ALTER TABLE lead_lists ADD COLUMN research_policy TEXT NOT NULL DEFAULT '{}';
CREATE TABLE research_context (
 lead_id TEXT PRIMARY KEY REFERENCES leads(id),operation_id TEXT NOT NULL REFERENCES operations(id),
 interaction_id TEXT NOT NULL,notes TEXT NOT NULL,sources TEXT NOT NULL DEFAULT '[]',
 approved BIGINT NOT NULL DEFAULT 0,created_at BIGINT NOT NULL
);
CREATE TABLE lookup_cache (
 cache_key TEXT PRIMARY KEY, endpoint TEXT NOT NULL, response TEXT NOT NULL,
 observed_at BIGINT NOT NULL, expires_at BIGINT NOT NULL,
 source_operation TEXT NOT NULL REFERENCES operations(id), original_cost_micro BIGINT NOT NULL,
 has_email BIGINT NOT NULL
);
CREATE INDEX lookup_cache_expiry ON lookup_cache(expires_at);
