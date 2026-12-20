CREATE TABLE IF NOT EXISTS "Product" (
  "ProductId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Name" VARCHAR(255) NOT NULL,
  "Description" TEXT,
  "Owner" VARCHAR(255),
  "Status" VARCHAR(50) NOT NULL,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Attribute" (
  "AttributeId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Name" VARCHAR(255) NOT NULL,
  "Description" TEXT,
  "BusinessImpact" VARCHAR(100),
  "Priority" INTEGER,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Component" (
  "ComponentId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Name" VARCHAR(255) NOT NULL,
  "Description" TEXT,
  "ComponentType" VARCHAR(100),
  "Criticality" VARCHAR(100),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Capability" (
  "CapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Name" VARCHAR(255) NOT NULL,
  "Description" TEXT,
  "CapabilityType" VARCHAR(100),
  "ExpectedOutcome" TEXT,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Risk" (
  "RiskId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Title" VARCHAR(255) NOT NULL,
  "Description" TEXT,
  "Likelihood" VARCHAR(100) NOT NULL,
  "Impact" INTEGER,
  "BusinessImpact" TEXT,
  "Rationale" TEXT,
  "Status" VARCHAR(50) NOT NULL,
  "Owner" VARCHAR(255),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "ProductAttribute" (
  "ProductAttributeId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ProductId" UUID NOT NULL CONSTRAINT fk_productattribute_productid REFERENCES "Product" ("ProductId"),
  "AttributeId" UUID NOT NULL CONSTRAINT fk_productattribute_attributeid REFERENCES "Attribute" ("AttributeId"),
  "Priority" INTEGER,
  "Rationale" TEXT,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "ProductComponent" (
  "ProductComponentId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ProductId" UUID NOT NULL CONSTRAINT fk_productcomponent_productid REFERENCES "Product" ("ProductId"),
  "ComponentId" UUID NOT NULL CONSTRAINT fk_productcomponent_componentid REFERENCES "Component" ("ComponentId"),
  "Priority" INTEGER,
  "Notes" TEXT,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "ProductRisk" (
  "ProductRiskId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ProductId" UUID NOT NULL CONSTRAINT fk_productrisk_productid REFERENCES "Product" ("ProductId"),
  "RiskId" UUID NOT NULL CONSTRAINT fk_productrisk_riskid REFERENCES "Risk" ("RiskId"),
  "Priority" INTEGER,
  "Status" VARCHAR(50),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "ComponentCapability" (
  "ComponentCapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ComponentId" UUID NOT NULL CONSTRAINT fk_componentcapability_componentid REFERENCES "Component" ("ComponentId"),
  "CapabilityId" UUID NOT NULL CONSTRAINT fk_componentcapability_capabilityid REFERENCES "Capability" ("CapabilityId"),
  "Importance" INTEGER,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "RiskAttribute" (
  "RiskAttributeId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "RiskId" UUID NOT NULL CONSTRAINT fk_riskattribute_riskid REFERENCES "Risk" ("RiskId"),
  "AttributeId" UUID NOT NULL CONSTRAINT fk_riskattribute_attributeid REFERENCES "Attribute" ("AttributeId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "RiskComponent" (
  "RiskComponentId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "RiskId" UUID NOT NULL CONSTRAINT fk_riskcomponent_riskid REFERENCES "Risk" ("RiskId"),
  "ComponentId" UUID NOT NULL CONSTRAINT fk_riskcomponent_componentid REFERENCES "Component" ("ComponentId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "RiskCapability" (
  "RiskCapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "RiskId" UUID NOT NULL CONSTRAINT fk_riskcapability_riskid REFERENCES "Risk" ("RiskId"),
  "CapabilityId" UUID NOT NULL CONSTRAINT fk_riskcapability_capabilityid REFERENCES "Capability" ("CapabilityId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Release" (
  "ReleaseId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "Name" VARCHAR(255) NOT NULL,
  "StartDate" DATE NOT NULL,
  "EndDate" DATE NOT NULL CHECK ("EndDate" >= "StartDate"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Mission" (
  "MissionId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ReleaseId" UUID CONSTRAINT fk_mission_releaseid REFERENCES "Release" ("ReleaseId") ON DELETE RESTRICT,
  "Goal" VARCHAR(255) NOT NULL,
  "ExplorationQuestion" TEXT NOT NULL,
  "Notes" TEXT,
  "Size" VARCHAR(3) CHECK ("Size" IS NULL OR "Size" IN ('XS', 'S', 'M', 'L', 'XL')),
  "Assumptions" TEXT,
  "SetupInstructions" TEXT,
  "Status" VARCHAR(50) NOT NULL CHECK ("Status" IN ('Draft', 'Active', 'Archived')),
  "ReviewRequired" BOOLEAN NOT NULL DEFAULT FALSE,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber"),
  CHECK ("ReleaseId" IS NOT NULL OR "Status" = 'Draft')
);

CREATE TABLE IF NOT EXISTS "MissionCapability" (
  "MissionCapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "MissionId" UUID NOT NULL CONSTRAINT fk_missioncapability_missionid REFERENCES "Mission" ("MissionId") ON DELETE RESTRICT,
  "CapabilityId" UUID NOT NULL CONSTRAINT fk_missioncapability_capabilityid REFERENCES "Capability" ("CapabilityId") ON DELETE RESTRICT,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Session" (
  "SessionId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "MissionId" UUID NOT NULL CONSTRAINT fk_session_missionid REFERENCES "Mission" ("MissionId") ON DELETE RESTRICT,
  "ReleaseIdSnapshot" UUID,
  "CharterSnapshot" JSONB NOT NULL,
  "Status" VARCHAR(50) NOT NULL CHECK ("Status" IN ('InProgress', 'Paused', 'Ended', 'Reviewed')),
  "StartedAt" TIMESTAMPTZ NOT NULL,
  "ActiveSince" TIMESTAMPTZ,
  "ElapsedMs" BIGINT NOT NULL DEFAULT 0 CHECK ("ElapsedMs" >= 0),
  "EndedAt" TIMESTAMPTZ,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber"),
  CHECK ("EndedAt" IS NULL OR "EndedAt" >= "StartedAt"),
  CHECK ("Status" NOT IN ('Ended', 'Reviewed') OR "EndedAt" IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS "Observation" (
  "ObservationId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "SessionId" UUID NOT NULL CONSTRAINT fk_observation_sessionid REFERENCES "Session" ("SessionId") ON DELETE RESTRICT,
  "Narrative" TEXT NOT NULL,
  "IsOffCharter" BOOLEAN NOT NULL DEFAULT FALSE,
  "IsDebrief" BOOLEAN NOT NULL DEFAULT FALSE,
  "DebriefFields" JSONB,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_product_logicalentity_active ON "Product" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_attribute_logicalentity_active ON "Attribute" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_component_logicalentity_active ON "Component" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_capability_logicalentity_active ON "Capability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_risk_logicalentity_active ON "Risk" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_productattribute_logicalentity_active ON "ProductAttribute" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_productcomponent_logicalentity_active ON "ProductComponent" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_productrisk_logicalentity_active ON "ProductRisk" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_componentcapability_logicalentity_active ON "ComponentCapability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskattribute_logicalentity_active ON "RiskAttribute" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskcomponent_logicalentity_active ON "RiskComponent" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskcapability_logicalentity_active ON "RiskCapability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_release_logicalentity_active ON "Release" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_mission_logicalentity_active ON "Mission" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_missioncapability_logicalentity_active ON "MissionCapability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_session_logicalentity_active ON "Session" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_observation_logicalentity_active ON "Observation" ("LogicalEntityId") WHERE "IsActive";

CREATE UNIQUE INDEX IF NOT EXISTS ux_productattribute_active ON "ProductAttribute" ("ProductId", "AttributeId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_productcomponent_active ON "ProductComponent" ("ProductId", "ComponentId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_productrisk_active ON "ProductRisk" ("ProductId", "RiskId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_componentcapability_active ON "ComponentCapability" ("ComponentId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskattribute_active ON "RiskAttribute" ("RiskId", "AttributeId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskcomponent_active ON "RiskComponent" ("RiskId", "ComponentId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_riskcapability_active ON "RiskCapability" ("RiskId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_missioncapability_active ON "MissionCapability" ("MissionId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_observation_debrief_session ON "Observation" ("SessionId") WHERE "IsDebrief";

CREATE INDEX IF NOT EXISTS ix_productattribute_productid ON "ProductAttribute" ("ProductId");
CREATE INDEX IF NOT EXISTS ix_productattribute_attributeid ON "ProductAttribute" ("AttributeId");
CREATE INDEX IF NOT EXISTS ix_productcomponent_productid ON "ProductComponent" ("ProductId");
CREATE INDEX IF NOT EXISTS ix_productcomponent_componentid ON "ProductComponent" ("ComponentId");
CREATE INDEX IF NOT EXISTS ix_productrisk_productid ON "ProductRisk" ("ProductId");
CREATE INDEX IF NOT EXISTS ix_productrisk_riskid ON "ProductRisk" ("RiskId");
CREATE INDEX IF NOT EXISTS ix_componentcapability_componentid ON "ComponentCapability" ("ComponentId");
CREATE INDEX IF NOT EXISTS ix_componentcapability_capabilityid ON "ComponentCapability" ("CapabilityId");
CREATE INDEX IF NOT EXISTS ix_riskattribute_riskid ON "RiskAttribute" ("RiskId");
CREATE INDEX IF NOT EXISTS ix_riskattribute_attributeid ON "RiskAttribute" ("AttributeId");
CREATE INDEX IF NOT EXISTS ix_riskcomponent_riskid ON "RiskComponent" ("RiskId");
CREATE INDEX IF NOT EXISTS ix_riskcomponent_componentid ON "RiskComponent" ("ComponentId");
CREATE INDEX IF NOT EXISTS ix_riskcapability_riskid ON "RiskCapability" ("RiskId");
CREATE INDEX IF NOT EXISTS ix_riskcapability_capabilityid ON "RiskCapability" ("CapabilityId");
CREATE INDEX IF NOT EXISTS ix_mission_releaseid ON "Mission" ("ReleaseId");
CREATE INDEX IF NOT EXISTS ix_missioncapability_missionid ON "MissionCapability" ("MissionId");
CREATE INDEX IF NOT EXISTS ix_missioncapability_capabilityid ON "MissionCapability" ("CapabilityId");
CREATE INDEX IF NOT EXISTS ix_session_missionid ON "Session" ("MissionId");
CREATE INDEX IF NOT EXISTS ix_observation_sessionid ON "Observation" ("SessionId");

CREATE INDEX IF NOT EXISTS ix_product_createdby ON "Product" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_product_lasteditedby ON "Product" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_attribute_createdby ON "Attribute" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_attribute_lasteditedby ON "Attribute" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_component_createdby ON "Component" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_component_lasteditedby ON "Component" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_capability_createdby ON "Capability" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_capability_lasteditedby ON "Capability" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_risk_createdby ON "Risk" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_risk_lasteditedby ON "Risk" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_productattribute_createdby ON "ProductAttribute" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_productattribute_lasteditedby ON "ProductAttribute" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_productcomponent_createdby ON "ProductComponent" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_productcomponent_lasteditedby ON "ProductComponent" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_productrisk_createdby ON "ProductRisk" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_productrisk_lasteditedby ON "ProductRisk" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_componentcapability_createdby ON "ComponentCapability" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_componentcapability_lasteditedby ON "ComponentCapability" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_riskattribute_createdby ON "RiskAttribute" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_riskattribute_lasteditedby ON "RiskAttribute" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_riskcomponent_createdby ON "RiskComponent" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_riskcomponent_lasteditedby ON "RiskComponent" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_riskcapability_createdby ON "RiskCapability" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_riskcapability_lasteditedby ON "RiskCapability" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_release_createdby ON "Release" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_release_lasteditedby ON "Release" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_mission_createdby ON "Mission" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_mission_lasteditedby ON "Mission" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_missioncapability_createdby ON "MissionCapability" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_missioncapability_lasteditedby ON "MissionCapability" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_session_createdby ON "Session" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_session_lasteditedby ON "Session" ("LastEditedBy");
CREATE INDEX IF NOT EXISTS ix_observation_createdby ON "Observation" ("CreatedBy");
CREATE INDEX IF NOT EXISTS ix_observation_lasteditedby ON "Observation" ("LastEditedBy");

CREATE OR REPLACE FUNCTION set_row_version()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."CreatedDate" IS DISTINCT FROM OLD."CreatedDate"
    OR NEW."CreatedBy" IS DISTINCT FROM OLD."CreatedBy" THEN
    RAISE EXCEPTION 'CreatedDate and CreatedBy are immutable';
  END IF;

  IF NEW."LogicalEntityId" IS DISTINCT FROM OLD."LogicalEntityId"
    OR NEW."VersionNumber" IS DISTINCT FROM OLD."VersionNumber" THEN
    RAISE EXCEPTION 'LogicalEntityId and VersionNumber are immutable';
  END IF;

  NEW."RowVersion" := OLD."RowVersion" + 1;
  NEW."LastEditedDate" := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_product_rowversion ON "Product";
DROP TRIGGER IF EXISTS tr_attribute_rowversion ON "Attribute";
DROP TRIGGER IF EXISTS tr_component_rowversion ON "Component";
DROP TRIGGER IF EXISTS tr_capability_rowversion ON "Capability";
DROP TRIGGER IF EXISTS tr_risk_rowversion ON "Risk";
DROP TRIGGER IF EXISTS tr_productattribute_rowversion ON "ProductAttribute";
DROP TRIGGER IF EXISTS tr_productcomponent_rowversion ON "ProductComponent";
DROP TRIGGER IF EXISTS tr_productrisk_rowversion ON "ProductRisk";
DROP TRIGGER IF EXISTS tr_componentcapability_rowversion ON "ComponentCapability";
DROP TRIGGER IF EXISTS tr_riskattribute_rowversion ON "RiskAttribute";
DROP TRIGGER IF EXISTS tr_riskcomponent_rowversion ON "RiskComponent";
DROP TRIGGER IF EXISTS tr_riskcapability_rowversion ON "RiskCapability";
DROP TRIGGER IF EXISTS tr_release_rowversion ON "Release";
DROP TRIGGER IF EXISTS tr_mission_rowversion ON "Mission";
DROP TRIGGER IF EXISTS tr_missioncapability_rowversion ON "MissionCapability";
DROP TRIGGER IF EXISTS tr_session_rowversion ON "Session";
DROP TRIGGER IF EXISTS tr_observation_rowversion ON "Observation";

CREATE TRIGGER tr_product_rowversion BEFORE UPDATE ON "Product" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_attribute_rowversion BEFORE UPDATE ON "Attribute" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_component_rowversion BEFORE UPDATE ON "Component" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_capability_rowversion BEFORE UPDATE ON "Capability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_risk_rowversion BEFORE UPDATE ON "Risk" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_productattribute_rowversion BEFORE UPDATE ON "ProductAttribute" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_productcomponent_rowversion BEFORE UPDATE ON "ProductComponent" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_productrisk_rowversion BEFORE UPDATE ON "ProductRisk" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_componentcapability_rowversion BEFORE UPDATE ON "ComponentCapability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_riskattribute_rowversion BEFORE UPDATE ON "RiskAttribute" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_riskcomponent_rowversion BEFORE UPDATE ON "RiskComponent" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_riskcapability_rowversion BEFORE UPDATE ON "RiskCapability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_release_rowversion BEFORE UPDATE ON "Release" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_mission_rowversion BEFORE UPDATE ON "Mission" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_missioncapability_rowversion BEFORE UPDATE ON "MissionCapability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_session_rowversion BEFORE UPDATE ON "Session" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_observation_rowversion BEFORE UPDATE ON "Observation" FOR EACH ROW EXECUTE FUNCTION set_row_version();

CREATE OR REPLACE VIEW "ActiveProductAttribute" AS
SELECT r.*
FROM "ProductAttribute" r
JOIN "Product" p ON p."ProductId" = r."ProductId"
JOIN "Attribute" a ON a."AttributeId" = r."AttributeId"
WHERE r."IsActive" AND p."IsActive" AND a."IsActive";

CREATE OR REPLACE VIEW "ActiveProductComponent" AS
SELECT r.*
FROM "ProductComponent" r
JOIN "Product" p ON p."ProductId" = r."ProductId"
JOIN "Component" c ON c."ComponentId" = r."ComponentId"
WHERE r."IsActive" AND p."IsActive" AND c."IsActive";

CREATE OR REPLACE VIEW "ActiveProductRisk" AS
SELECT r.*
FROM "ProductRisk" r
JOIN "Product" p ON p."ProductId" = r."ProductId"
JOIN "Risk" k ON k."RiskId" = r."RiskId"
WHERE r."IsActive" AND p."IsActive" AND k."IsActive";

CREATE OR REPLACE VIEW "ActiveComponentCapability" AS
SELECT r.*
FROM "ComponentCapability" r
JOIN "Component" c ON c."ComponentId" = r."ComponentId"
JOIN "Capability" a ON a."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND c."IsActive" AND a."IsActive";

CREATE OR REPLACE VIEW "ActiveRiskAttribute" AS
SELECT r.*
FROM "RiskAttribute" r
JOIN "Risk" k ON k."RiskId" = r."RiskId"
JOIN "Attribute" a ON a."AttributeId" = r."AttributeId"
WHERE r."IsActive" AND k."IsActive" AND a."IsActive";

CREATE OR REPLACE VIEW "ActiveRiskComponent" AS
SELECT r.*
FROM "RiskComponent" r
JOIN "Risk" k ON k."RiskId" = r."RiskId"
JOIN "Component" c ON c."ComponentId" = r."ComponentId"
WHERE r."IsActive" AND k."IsActive" AND c."IsActive";

CREATE OR REPLACE VIEW "ActiveRiskCapability" AS
SELECT r.*
FROM "RiskCapability" r
JOIN "Risk" k ON k."RiskId" = r."RiskId"
JOIN "Capability" c ON c."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND k."IsActive" AND c."IsActive";

CREATE OR REPLACE VIEW "ActiveMissionCapability" AS
SELECT r.*
FROM "MissionCapability" r
JOIN "Mission" m ON m."MissionId" = r."MissionId"
JOIN "Capability" c ON c."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND m."IsActive" AND c."IsActive";

ALTER TABLE "Capability" ADD COLUMN IF NOT EXISTS "ExpectedOutcome" TEXT;
ALTER TABLE "Risk" ALTER COLUMN "Likelihood" TYPE VARCHAR(100) USING "Likelihood"::VARCHAR(100);
ALTER TABLE "Risk" ALTER COLUMN "Impact" DROP NOT NULL;
ALTER TABLE "Risk" ADD COLUMN IF NOT EXISTS "BusinessImpact" TEXT;
ALTER TABLE "Risk" ADD COLUMN IF NOT EXISTS "Rationale" TEXT;
ALTER TABLE "Mission" ADD COLUMN IF NOT EXISTS "ReviewRequired" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "ActiveSince" TIMESTAMPTZ;
ALTER TABLE "Session" ADD COLUMN IF NOT EXISTS "ElapsedMs" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "Observation" ADD COLUMN IF NOT EXISTS "DebriefFields" JSONB;

CREATE TABLE IF NOT EXISTS "WorkspaceRevision" (
  "Scope" VARCHAR(32) NOT NULL,
  "WorkspaceId" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  PRIMARY KEY ("Scope", "WorkspaceId")
);

CREATE TABLE IF NOT EXISTS "CapabilityPlacement" (
  "CapabilityPlacementId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "AttributeId" UUID NOT NULL REFERENCES "Attribute" ("AttributeId"),
  "ComponentId" UUID NOT NULL REFERENCES "Component" ("ComponentId"),
  "CapabilityId" UUID NOT NULL REFERENCES "Capability" ("CapabilityId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "ObservationCapability" (
  "ObservationCapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "ObservationId" UUID NOT NULL REFERENCES "Observation" ("ObservationId"),
  "CapabilityId" UUID NOT NULL REFERENCES "Capability" ("CapabilityId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "Feedback" (
  "FeedbackId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "SessionId" UUID NOT NULL REFERENCES "Session" ("SessionId"),
  "Headline" TEXT NOT NULL,
  "BusinessImpact" TEXT,
  "SuggestedImprovement" TEXT,
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "FeedbackCapability" (
  "FeedbackCapabilityId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "FeedbackId" UUID NOT NULL REFERENCES "Feedback" ("FeedbackId"),
  "CapabilityId" UUID NOT NULL REFERENCES "Capability" ("CapabilityId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE TABLE IF NOT EXISTS "FeedbackObservation" (
  "FeedbackObservationId" UUID PRIMARY KEY,
  "LogicalEntityId" UUID NOT NULL,
  "VersionNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("VersionNumber" > 0),
  "FeedbackId" UUID NOT NULL REFERENCES "Feedback" ("FeedbackId"),
  "ObservationId" UUID NOT NULL REFERENCES "Observation" ("ObservationId"),
  "IsActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "CreatedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "CreatedBy" UUID NOT NULL,
  "LastEditedDate" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "LastEditedBy" UUID NOT NULL,
  "RowVersion" BIGINT NOT NULL DEFAULT 1 CHECK ("RowVersion" > 0),
  "ChangeSource" VARCHAR(32) NOT NULL CHECK ("ChangeSource" IN ('anonymous', 'client', 'system', 'migration')),
  "ChangeReason" TEXT,
  UNIQUE ("LogicalEntityId", "VersionNumber")
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_capabilityplacement_logicalentity_active ON "CapabilityPlacement" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_capabilityplacement_active ON "CapabilityPlacement" ("AttributeId", "ComponentId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_observationcapability_logicalentity_active ON "ObservationCapability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_observationcapability_active ON "ObservationCapability" ("ObservationId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedback_logicalentity_active ON "Feedback" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedbackcapability_logicalentity_active ON "FeedbackCapability" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedbackcapability_active ON "FeedbackCapability" ("FeedbackId", "CapabilityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedbackobservation_logicalentity_active ON "FeedbackObservation" ("LogicalEntityId") WHERE "IsActive";
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedbackobservation_active ON "FeedbackObservation" ("FeedbackId", "ObservationId") WHERE "IsActive";

DROP TRIGGER IF EXISTS tr_capabilityplacement_rowversion ON "CapabilityPlacement";
DROP TRIGGER IF EXISTS tr_observationcapability_rowversion ON "ObservationCapability";
DROP TRIGGER IF EXISTS tr_feedback_rowversion ON "Feedback";
DROP TRIGGER IF EXISTS tr_feedbackcapability_rowversion ON "FeedbackCapability";
DROP TRIGGER IF EXISTS tr_feedbackobservation_rowversion ON "FeedbackObservation";

CREATE TRIGGER tr_capabilityplacement_rowversion BEFORE UPDATE ON "CapabilityPlacement" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_observationcapability_rowversion BEFORE UPDATE ON "ObservationCapability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_feedback_rowversion BEFORE UPDATE ON "Feedback" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_feedbackcapability_rowversion BEFORE UPDATE ON "FeedbackCapability" FOR EACH ROW EXECUTE FUNCTION set_row_version();
CREATE TRIGGER tr_feedbackobservation_rowversion BEFORE UPDATE ON "FeedbackObservation" FOR EACH ROW EXECUTE FUNCTION set_row_version();

CREATE OR REPLACE VIEW "ActiveCapabilityPlacement" AS
SELECT r.*
FROM "CapabilityPlacement" r
JOIN "Attribute" a ON a."AttributeId" = r."AttributeId"
JOIN "Component" c ON c."ComponentId" = r."ComponentId"
JOIN "Capability" p ON p."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND a."IsActive" AND c."IsActive" AND p."IsActive";

CREATE OR REPLACE VIEW "ActiveObservationCapability" AS
SELECT r.*
FROM "ObservationCapability" r
JOIN "Observation" o ON o."ObservationId" = r."ObservationId"
JOIN "Capability" c ON c."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND o."IsActive" AND c."IsActive";

CREATE OR REPLACE VIEW "ActiveFeedbackCapability" AS
SELECT r.*
FROM "FeedbackCapability" r
JOIN "Feedback" f ON f."FeedbackId" = r."FeedbackId"
JOIN "Capability" c ON c."CapabilityId" = r."CapabilityId"
WHERE r."IsActive" AND f."IsActive" AND c."IsActive";

CREATE OR REPLACE VIEW "ActiveFeedbackObservation" AS
SELECT r.*
FROM "FeedbackObservation" r
JOIN "Feedback" f ON f."FeedbackId" = r."FeedbackId"
JOIN "Observation" o ON o."ObservationId" = r."ObservationId"
WHERE r."IsActive" AND f."IsActive" AND o."IsActive";

CREATE INDEX IF NOT EXISTS ix_feedback_sessionid ON "Feedback" ("SessionId");
CREATE INDEX IF NOT EXISTS ix_observationcapability_observationid ON "ObservationCapability" ("ObservationId");
CREATE INDEX IF NOT EXISTS ix_feedbackcapability_feedbackid ON "FeedbackCapability" ("FeedbackId");
CREATE INDEX IF NOT EXISTS ix_feedbackobservation_feedbackid ON "FeedbackObservation" ("FeedbackId");
