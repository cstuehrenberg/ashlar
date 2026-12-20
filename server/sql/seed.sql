DO $$
BEGIN
  IF current_setting('ashlar.seed_session_id', true) IS NULL THEN
    RAISE EXCEPTION 'Set ashlar.seed_session_id before running the sample-data script';
  END IF;
END;
$$;

INSERT INTO "Product" (
  "ProductId", "LogicalEntityId", "VersionNumber", "Name", "Description", "Owner", "Status",
  "IsActive", "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES
  (
    '360df522-7d2c-4f21-9289-332a80d81ae4',
    '360df522-7d2c-4f21-9289-332a80d81ae4',
    1,
    'Stockroom',
    'Inventory and fulfillment software for warehouse and operations teams.',
    'Warehouse Operations',
    'Active',
    TRUE,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    '79be8a34-4925-44f0-9734-17f3da819eae',
    '79be8a34-4925-44f0-9734-17f3da819eae',
    1,
    'LedgerFlow',
    'A workspace for managing invoices, approvals, and payments.',
    'Finance Systems',
    'Active',
    TRUE,
    now() - INTERVAL '1 second',
    current_setting('ashlar.seed_session_id')::uuid,
    now() - INTERVAL '1 second',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    'c183033f-62a8-4cc5-b214-a70004e66283',
    'c183033f-62a8-4cc5-b214-a70004e66283',
    1,
    'Service Desk',
    'A self-service portal for customer requests and support teams.',
    'Customer Support',
    'Active',
    TRUE,
    now() - INTERVAL '2 seconds',
    current_setting('ashlar.seed_session_id')::uuid,
    now() - INTERVAL '2 seconds',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  );

INSERT INTO "Attribute" (
  "AttributeId", "LogicalEntityId", "Name", "Description", "BusinessImpact", "Priority", "IsActive",
  "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'Accuracy', 'Keeps stock counts, invoice totals, and operational reports consistent with source records.', 'Trustworthy decisions', 1, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('dda4db2e-8838-4044-b7a2-0fe927fe67f2', 'dda4db2e-8838-4044-b7a2-0fe927fe67f2', 'Reliability', 'Keeps essential workflows available and protects work from unexpected service interruptions.', 'Operational continuity', 1, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('7fa6ff52-8d8c-4df2-8dcf-d9b4c8752390', '7fa6ff52-8d8c-4df2-8dcf-d9b4c8752390', 'Ease of Use', 'Makes common tasks clear and efficient for both occasional and experienced users.', 'Staff productivity', 2, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', '231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', 'Speed', 'Returns useful results quickly during high-volume operational work.', 'Workflow efficiency', 2, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('fa76bf05-3bbf-43dd-9197-d6b23022526d', 'fa76bf05-3bbf-43dd-9197-d6b23022526d', 'Security', 'Restricts sensitive financial and customer information to authorized people.', 'Data protection', 1, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('ac1afb97-9a76-4e5c-9934-b87f7ba44ef3', 'ac1afb97-9a76-4e5c-9934-b87f7ba44ef3', 'Accessibility', 'Supports people using assistive technologies and a range of input methods.', 'Inclusive service', 1, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "Component" (
  "ComponentId", "LogicalEntityId", "Name", "Description", "ComponentType", "Criticality", "IsActive",
  "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', 'Inventory', 'Tracks on-hand quantities, stock adjustments, and storage locations.', 'Operations', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('41b5b470-598b-4f93-b473-84b4d18f938b', '41b5b470-598b-4f93-b473-84b4d18f938b', 'Order Fulfillment', 'Coordinates picking, packing, and shipment handoff for customer orders.', 'Workflow', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('cd7cb1a9-299f-49a1-bbf5-b05b00cb0f84', 'cd7cb1a9-299f-49a1-bbf5-b05b00cb0f84', 'Returns', 'Records returned goods and routes them for inspection or restocking.', 'Workflow', 'Medium', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('4fb721bf-6142-4236-8e66-6c8dba92bce2', '4fb721bf-6142-4236-8e66-6c8dba92bce2', 'Invoices', 'Captures supplier invoices and supports reconciliation against purchases.', 'Finance', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('b278325c-1509-4fd5-934c-59fe915b1de4', 'b278325c-1509-4fd5-934c-59fe915b1de4', 'Approvals', 'Routes payment requests through the appropriate review steps.', 'Workflow', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('561cd8c2-91e4-4ab0-b064-c5e5ec591abb', '561cd8c2-91e4-4ab0-b064-c5e5ec591abb', 'Payments', 'Submits approved payments and reports their processing state.', 'Finance', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('ceb8556f-017f-4d54-b31e-ee57cd53250c', 'ceb8556f-017f-4d54-b31e-ee57cd53250c', 'Request Portal', 'Collects customer requests and provides a status view for support cases.', 'Customer service', 'High', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "Capability" (
  "CapabilityId", "LogicalEntityId", "Name", "Description", "IsActive",
  "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('2b2939a8-c713-49ba-bc8a-dd75d89caed5', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', 'Adjust stock quantities', 'Record a count adjustment with a reason and make the updated quantity visible to the warehouse team.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('7683f252-b75d-49c7-911d-a442b478da3b', '7683f252-b75d-49c7-911d-a442b478da3b', 'Find items by location', 'Locate an item by warehouse, aisle, and bin before starting a pick.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('d6225de2-91d6-4496-8427-3af1b802ae11', 'd6225de2-91d6-4496-8427-3af1b802ae11', 'Allocate inventory to an order', 'Reserve available stock for an order and prevent double allocation.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('41453f7b-bff2-4e88-bd17-c399feb22cce', '41453f7b-bff2-4e88-bd17-c399feb22cce', 'Recover from a shipment delay', 'Identify delayed shipments and notify the team of the recovery plan.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('ed2d5a72-3ee8-46d2-9310-4606b2e77158', 'ed2d5a72-3ee8-46d2-9310-4606b2e77158', 'Process returned items', 'Log a return, assess the item, and route it to restock or inspection.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('3c6e31c1-f86e-45ff-819f-f342cdf4b333', '3c6e31c1-f86e-45ff-819f-f342cdf4b333', 'Reconcile inventory counts', 'Compare a physical count with the recorded quantity and resolve discrepancies.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('d6bd60a0-1062-4ceb-be3a-5eb51576c5f2', 'd6bd60a0-1062-4ceb-be3a-5eb51576c5f2', 'Review an invoice', 'Match an invoice to its purchase order and flag unexpected charges.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('58cfac2e-7a86-43c4-a58f-e0edfb4e185d', '58cfac2e-7a86-43c4-a58f-e0edfb4e185d', 'Approve a payment', 'Review the payment details and record an approval decision.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('5e941484-7851-470a-8331-657a917b42a7', '5e941484-7851-470a-8331-657a917b42a7', 'Check payment status', 'Show whether a payment is queued, submitted, settled, or needs attention.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('e97ec3f5-b2ca-47d4-b060-a264c1868572', 'e97ec3f5-b2ca-47d4-b060-a264c1868572', 'Correct an invoice', 'Record an invoice correction with a traceable explanation for the finance team.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('ea3c8405-b00f-40c3-81fc-135a5a171cb5', 'ea3c8405-b00f-40c3-81fc-135a5a171cb5', 'Submit and track support requests', 'Allow customers to submit a support request and follow its status.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "ProductAttribute" (
  "ProductAttributeId", "LogicalEntityId", "VersionNumber", "ProductId", "AttributeId",
  "Priority", "Rationale",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('770b480c-c9c0-48fa-a5fd-f1f43007b8a0', '770b480c-c9c0-48fa-a5fd-f1f43007b8a0', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 1, 'Accurate stock counts support replenishment and fulfillment decisions.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('d13ffe8d-cb1f-45bc-851b-d1b8a19d0759', 'd13ffe8d-cb1f-45bc-851b-d1b8a19d0759', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', 'dda4db2e-8838-4044-b7a2-0fe927fe67f2', 1, 'Warehouse teams depend on the inventory workflow throughout each shift.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('b4d46dae-9ac5-46a9-b85f-88d5b35471bf', 'b4d46dae-9ac5-46a9-b85f-88d5b35471bf', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', '7fa6ff52-8d8c-4df2-8dcf-d9b4c8752390', 2, 'Clear task flows reduce onboarding time for seasonal staff.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('f5c6b174-3ee5-4740-b6a8-8a4d9da6dd42', 'f5c6b174-3ee5-4740-b6a8-8a4d9da6dd42', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', '231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', 2, 'Fast lookups keep high-volume picking work moving.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('71c4cad6-d4b4-45a3-bd4d-35f03508406a', '71c4cad6-d4b4-45a3-bd4d-35f03508406a', 1, '79be8a34-4925-44f0-9734-17f3da819eae', 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 1, 'Invoice totals and approval records must reconcile with source documents.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('3ede87b5-1c41-4589-8017-24d83ce6c9b5', '3ede87b5-1c41-4589-8017-24d83ce6c9b5', 1, '79be8a34-4925-44f0-9734-17f3da819eae', 'fa76bf05-3bbf-43dd-9197-d6b23022526d', 1, 'Payment and supplier information is restricted to authorized roles.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('31d4b204-846a-42ab-b17d-cc1caff23761', '31d4b204-846a-42ab-b17d-cc1caff23761', 1, '79be8a34-4925-44f0-9734-17f3da819eae', '7fa6ff52-8d8c-4df2-8dcf-d9b4c8752390', 2, 'A straightforward approval flow helps teams resolve requests promptly.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('5ce70020-b226-4a3d-ac73-15d2cd460cdd', '5ce70020-b226-4a3d-ac73-15d2cd460cdd', 1, 'c183033f-62a8-4cc5-b214-a70004e66283', 'ac1afb97-9a76-4e5c-9934-b87f7ba44ef3', 1, 'Customers should be able to submit and track a request with assistive technology.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('4801c394-8cb5-44c6-82e7-4d8973d67f47', '4801c394-8cb5-44c6-82e7-4d8973d67f47', 1, 'c183033f-62a8-4cc5-b214-a70004e66283', '231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', 2, 'Quick status feedback reduces repeat contacts to the support team.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "ProductComponent" (
  "ProductComponentId", "LogicalEntityId", "VersionNumber", "ProductId", "ComponentId",
  "Priority", "Notes",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('0a1aa74c-f98e-4a09-9f79-0fc91fd1c54f', '0a1aa74c-f98e-4a09-9f79-0fc91fd1c54f', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', 1, 'Maintains item identity, locations, and on-hand quantities.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('198f9d71-cd2c-45de-8339-a1e220585daf', '198f9d71-cd2c-45de-8339-a1e220585daf', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', '41b5b470-598b-4f93-b473-84b4d18f938b', 1, 'Moves orders from allocation through shipment handoff.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('805f8479-cf63-482f-917e-dbec6cabac7f', '805f8479-cf63-482f-917e-dbec6cabac7f', 1, '360df522-7d2c-4f21-9289-332a80d81ae4', 'cd7cb1a9-299f-49a1-bbf5-b05b00cb0f84', 2, 'Provides a traceable path for returned and inspected items.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('f45afbb5-a095-42e0-846b-dd77d7961823', 'f45afbb5-a095-42e0-846b-dd77d7961823', 1, '79be8a34-4925-44f0-9734-17f3da819eae', '4fb721bf-6142-4236-8e66-6c8dba92bce2', 1, 'Captures and reconciles supplier invoice details.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('6c84af27-bc82-4268-a209-96830243a12f', '6c84af27-bc82-4268-a209-96830243a12f', 1, '79be8a34-4925-44f0-9734-17f3da819eae', 'b278325c-1509-4fd5-934c-59fe915b1de4', 1, 'Manages review and approval steps for finance requests.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('1d128d4a-c008-4700-b8ec-4070b4f09e11', '1d128d4a-c008-4700-b8ec-4070b4f09e11', 1, '79be8a34-4925-44f0-9734-17f3da819eae', '561cd8c2-91e4-4ab0-b064-c5e5ec591abb', 1, 'Submits approved transactions and tracks settlement status.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('18c84156-4bd8-491f-884a-915c3c3f4d6d', '18c84156-4bd8-491f-884a-915c3c3f4d6d', 1, 'c183033f-62a8-4cc5-b214-a70004e66283', 'ceb8556f-017f-4d54-b31e-ee57cd53250c', 1, 'Provides a single place for customers to submit and follow support requests.', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "ComponentCapability" (
  "ComponentCapabilityId", "LogicalEntityId", "VersionNumber", "ComponentId", "CapabilityId",
  "Importance",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('7c253064-0330-4ca7-a7be-e89c430c1c8e', '7c253064-0330-4ca7-a7be-e89c430c1c8e', 1, 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('93a6a8ff-7d0c-4771-a144-16c0af28c9f2', '93a6a8ff-7d0c-4771-a144-16c0af28c9f2', 1, 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '7683f252-b75d-49c7-911d-a442b478da3b', 4, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('e82c97af-f51f-4249-bfb2-7b5cf7f88354', 'e82c97af-f51f-4249-bfb2-7b5cf7f88354', 1, 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', 'd6225de2-91d6-4496-8427-3af1b802ae11', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('2dd08be6-2981-42ae-bf47-1c88b3731028', '2dd08be6-2981-42ae-bf47-1c88b3731028', 1, 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '3c6e31c1-f86e-45ff-819f-f342cdf4b333', 4, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('5586f363-4234-44eb-809b-10466b54f54b', '5586f363-4234-44eb-809b-10466b54f54b', 1, '41b5b470-598b-4f93-b473-84b4d18f938b', '41453f7b-bff2-4e88-bd17-c399feb22cce', 4, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('3b3a9e48-c5af-45fd-8ab3-33eeab4676ae', '3b3a9e48-c5af-45fd-8ab3-33eeab4676ae', 1, 'cd7cb1a9-299f-49a1-bbf5-b05b00cb0f84', 'ed2d5a72-3ee8-46d2-9310-4606b2e77158', 3, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('62d5a2ed-a94a-4a6e-a96e-f758b8695317', '62d5a2ed-a94a-4a6e-a96e-f758b8695317', 1, '4fb721bf-6142-4236-8e66-6c8dba92bce2', 'd6bd60a0-1062-4ceb-be3a-5eb51576c5f2', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('07fff197-8365-412d-b8f8-db0aa7547af1', '07fff197-8365-412d-b8f8-db0aa7547af1', 1, '4fb721bf-6142-4236-8e66-6c8dba92bce2', 'e97ec3f5-b2ca-47d4-b060-a264c1868572', 4, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('e5fcf9f3-f293-463a-bdd9-a71c1bd80652', 'e5fcf9f3-f293-463a-bdd9-a71c1bd80652', 1, 'b278325c-1509-4fd5-934c-59fe915b1de4', '58cfac2e-7a86-43c4-a58f-e0edfb4e185d', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('acd4b90d-67b9-4c77-8595-0204c9abc7f6', 'acd4b90d-67b9-4c77-8595-0204c9abc7f6', 1, '561cd8c2-91e4-4ab0-b064-c5e5ec591abb', '5e941484-7851-470a-8331-657a917b42a7', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('1656a01e-9043-4f2f-83ca-f3cb578607de', '1656a01e-9043-4f2f-83ca-f3cb578607de', 1, 'ceb8556f-017f-4d54-b31e-ee57cd53250c', 'ea3c8405-b00f-40c3-81fc-135a5a171cb5', 5, TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "CapabilityPlacement" (
  "CapabilityPlacementId", "LogicalEntityId", "VersionNumber", "AttributeId", "ComponentId",
  "CapabilityId", "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('06d82ba3-1781-4d7e-a67d-426418eb0849', '06d82ba3-1781-4d7e-a67d-426418eb0849', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('a753904c-25ee-449b-b860-b9ccdd6388f0', 'a753904c-25ee-449b-b860-b9ccdd6388f0', 1, '231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '7683f252-b75d-49c7-911d-a442b478da3b', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('5a33858a-201d-45a6-a8f5-b613c08dd68a', '5a33858a-201d-45a6-a8f5-b613c08dd68a', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', 'd6225de2-91d6-4496-8427-3af1b802ae11', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('9d4c1766-e6d6-4e26-a717-d0b4ba183a24', '9d4c1766-e6d6-4e26-a717-d0b4ba183a24', 1, 'dda4db2e-8838-4044-b7a2-0fe927fe67f2', '41b5b470-598b-4f93-b473-84b4d18f938b', '41453f7b-bff2-4e88-bd17-c399feb22cce', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('50f8609b-6856-44d1-82bb-26f537270bd2', '50f8609b-6856-44d1-82bb-26f537270bd2', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'cd7cb1a9-299f-49a1-bbf5-b05b00cb0f84', 'ed2d5a72-3ee8-46d2-9310-4606b2e77158', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('c4cb05dd-6186-4732-9702-37e772f67ae1', 'c4cb05dd-6186-4732-9702-37e772f67ae1', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', 'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd', '3c6e31c1-f86e-45ff-819f-f342cdf4b333', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('92e6fb7a-0f47-4e52-a560-5d28f32757cf', '92e6fb7a-0f47-4e52-a560-5d28f32757cf', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', '4fb721bf-6142-4236-8e66-6c8dba92bce2', 'd6bd60a0-1062-4ceb-be3a-5eb51576c5f2', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('b8a6c431-8d94-484d-b1ab-a00f28539c89', 'b8a6c431-8d94-484d-b1ab-a00f28539c89', 1, 'fa76bf05-3bbf-43dd-9197-d6b23022526d', 'b278325c-1509-4fd5-934c-59fe915b1de4', '58cfac2e-7a86-43c4-a58f-e0edfb4e185d', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('4455e6ae-9f22-4823-9856-82353b78d572', '4455e6ae-9f22-4823-9856-82353b78d572', 1, '231d1112-c32f-4f28-b4c8-bfca0fe1fc1f', '561cd8c2-91e4-4ab0-b064-c5e5ec591abb', '5e941484-7851-470a-8331-657a917b42a7', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('c1601186-8e12-43c5-86aa-6e8f91e89cd4', 'c1601186-8e12-43c5-86aa-6e8f91e89cd4', 1, 'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce', '4fb721bf-6142-4236-8e66-6c8dba92bce2', 'e97ec3f5-b2ca-47d4-b060-a264c1868572', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('4ae85678-ea5b-40ae-906d-7782016a1534', '4ae85678-ea5b-40ae-906d-7782016a1534', 1, 'ac1afb97-9a76-4e5c-9934-b87f7ba44ef3', 'ceb8556f-017f-4d54-b31e-ee57cd53250c', 'ea3c8405-b00f-40c3-81fc-135a5a171cb5', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "Risk" (
  "RiskId", "LogicalEntityId", "VersionNumber", "Title", "Description", "Likelihood", "Impact",
  "Status", "Owner", "IsActive", "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy",
  "ChangeSource"
)
VALUES (
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  1,
  'Stock count adjustments may be difficult to verify',
  'Two adjustments made close together could leave the displayed stock count out of date. Orders may be promised against stock that is not available. Multiple staff members receive and reconcile stock during the same shift.',
  3,
  4,
  'Assessed',
  'Warehouse Operations',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "ProductRisk" (
  "ProductRiskId", "LogicalEntityId", "VersionNumber", "ProductId", "RiskId", "Priority", "Status",
  "IsActive", "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES (
  '0b3e50c8-1a55-411a-8399-4c67f20b1d81',
  '0b3e50c8-1a55-411a-8399-4c67f20b1d81',
  1,
  '360df522-7d2c-4f21-9289-332a80d81ae4',
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  1,
  'Assessed',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "RiskAttribute" (
  "RiskAttributeId", "LogicalEntityId", "VersionNumber", "RiskId", "AttributeId", "IsActive",
  "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES (
  '4e730f0d-e871-4a25-bb17-4ca06d84472a',
  '4e730f0d-e871-4a25-bb17-4ca06d84472a',
  1,
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  'a2d628a3-16f3-43da-b4b3-8ac08cc5e5ce',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "RiskComponent" (
  "RiskComponentId", "LogicalEntityId", "VersionNumber", "RiskId", "ComponentId", "IsActive",
  "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES (
  'b7811973-892f-4380-976e-7b6a84420af0',
  'b7811973-892f-4380-976e-7b6a84420af0',
  1,
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  'fc79559e-b79f-4bb2-91bb-9900f3b8a1bd',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "RiskCapability" (
  "RiskCapabilityId", "LogicalEntityId", "VersionNumber", "RiskId", "CapabilityId", "IsActive",
  "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES (
  '7f592fa0-0048-4fe9-8235-02753a94f24d',
  '7f592fa0-0048-4fe9-8235-02753a94f24d',
  1,
  '9f65cc0a-f470-49c5-b1cd-55f0a16632b0',
  '2b2939a8-c713-49ba-bc8a-dd75d89caed5',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "Release" (
  "ReleaseId", "LogicalEntityId", "VersionNumber", "Name", "StartDate", "EndDate", "IsActive",
  "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES (
  'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
  'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
  1,
  'Warehouse Readiness - Q1 2027',
  '2026-12-01',
  '2027-03-31',
  TRUE,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  now(),
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "Mission" (
  "MissionId", "LogicalEntityId", "VersionNumber", "ReleaseId", "Goal", "ExplorationQuestion",
  "Notes", "Size", "Assumptions", "SetupInstructions", "Status", "IsActive", "CreatedDate",
  "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES
  (
    '8cc3df87-1d1b-4745-a756-1dfe68d68a2d',
    '8cc3df87-1d1b-4745-a756-1dfe68d68a2d',
    1,
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    'Trust the inventory count',
    'Can warehouse staff keep stock counts accurate during a busy receiving shift?',
    'Use a delivery with mixed stock and compare the count before and after receiving.',
    'M',
    'Staff can identify each item and enter an adjustment with its reason.',
    'Prepare a mixed delivery and record its expected quantities before receiving begins.',
    'Active',
    TRUE,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    '34d50d4d-ce66-4b54-a866-b68a39ec25fe',
    '34d50d4d-ce66-4b54-a866-b68a39ec25fe',
    1,
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    'Follow an order through fulfillment',
    'Can the team reserve stock and fulfill an order without losing track of available items?',
    'Follow one order from allocation through shipment handoff.',
    'M',
    'The order contains at least one item with available inventory.',
    'Choose a test order and record its available inventory before allocation.',
    'Active',
    TRUE,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    'd0deae65-edc4-4b4c-9bcb-36c177ca6dd7',
    'd0deae65-edc4-4b4c-9bcb-36c177ca6dd7',
    1,
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    'Understand an interrupted shipment',
    'What happens when a shipment is delayed after inventory has been allocated?',
    'Observe how the team identifies the delay and communicates a recovery plan.',
    'M',
    'A shipment may be delayed after its inventory has been allocated.',
    'Select an order with allocated stock and simulate a carrier delay.',
    'Active',
    TRUE,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  );

INSERT INTO "MissionCapability" (
  "MissionCapabilityId", "LogicalEntityId", "VersionNumber", "MissionId", "CapabilityId", "IsActive",
  "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES
  ('a9e3e3a9-9db6-4e16-a3db-6a1a1d6ac9c0', 'a9e3e3a9-9db6-4e16-a3db-6a1a1d6ac9c0', 1, '8cc3df87-1d1b-4745-a756-1dfe68d68a2d', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', TRUE, now(), current_setting('ashlar.seed_session_id')::uuid, now(), current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('e5c95bc1-9702-4c85-9063-76c7b67be23a', 'e5c95bc1-9702-4c85-9063-76c7b67be23a', 1, '8cc3df87-1d1b-4745-a756-1dfe68d68a2d', '7683f252-b75d-49c7-911d-a442b478da3b', TRUE, now(), current_setting('ashlar.seed_session_id')::uuid, now(), current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('d749ec34-b8e9-4a76-8bb9-1b9cc9fb141e', 'd749ec34-b8e9-4a76-8bb9-1b9cc9fb141e', 1, '34d50d4d-ce66-4b54-a866-b68a39ec25fe', 'd6225de2-91d6-4496-8427-3af1b802ae11', TRUE, now(), current_setting('ashlar.seed_session_id')::uuid, now(), current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('68386ed9-3637-4e56-9d61-f8b2cf22efbc', '68386ed9-3637-4e56-9d61-f8b2cf22efbc', 1, 'd0deae65-edc4-4b4c-9bcb-36c177ca6dd7', '41453f7b-bff2-4e88-bd17-c399feb22cce', TRUE, now(), current_setting('ashlar.seed_session_id')::uuid, now(), current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "Session" (
  "SessionId", "LogicalEntityId", "VersionNumber", "MissionId", "ReleaseIdSnapshot",
  "CharterSnapshot", "Status", "StartedAt", "EndedAt", "ActiveSince", "ElapsedMs", "IsActive", "CreatedDate", "CreatedBy",
  "LastEditedDate", "LastEditedBy", "ChangeSource"
)
VALUES
  (
    '65c65b43-fb38-4472-bf93-328cb8199a82',
    '65c65b43-fb38-4472-bf93-328cb8199a82',
    1,
    '8cc3df87-1d1b-4745-a756-1dfe68d68a2d',
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    jsonb_build_object(
      'productId', '360df522-7d2c-4f21-9289-332a80d81ae4',
      'missionId', '8cc3df87-1d1b-4745-a756-1dfe68d68a2d',
      'title', 'Trust the inventory count',
      'question', 'Can warehouse staff keep stock counts accurate during a busy receiving shift?',
      'notes', 'Use a delivery with mixed stock and compare the count before and after receiving.',
      'releaseNameSnapshot', 'Warehouse Readiness - Q1 2027',
      'capabilities', jsonb_build_array(
        jsonb_build_object('id', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', 'name', 'Adjust stock quantities', 'description', 'Record a count adjustment with a reason and make the updated quantity visible to the warehouse team.'),
        jsonb_build_object('id', '7683f252-b75d-49c7-911d-a442b478da3b', 'name', 'Find items by location', 'description', 'Locate an item by warehouse, aisle, and bin before starting a pick.')
      )
    ),
    'Reviewed',
    '2026-12-15T19:24:00Z',
    '2026-12-15T20:09:00Z',
    NULL,
    2700000,
    TRUE,
    '2026-12-15T19:24:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    '2026-12-15T20:09:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    '475c11a6-5964-4c5a-8d1d-1d10f5c80c8c',
    '475c11a6-5964-4c5a-8d1d-1d10f5c80c8c',
    1,
    '34d50d4d-ce66-4b54-a866-b68a39ec25fe',
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    jsonb_build_object(
      'productId', '360df522-7d2c-4f21-9289-332a80d81ae4',
      'missionId', '34d50d4d-ce66-4b54-a866-b68a39ec25fe',
      'title', 'Follow an order through fulfillment',
      'question', 'Can the team reserve stock and fulfill an order without losing track of available items?',
      'notes', 'Follow one order from allocation through shipment handoff.',
      'releaseNameSnapshot', 'Warehouse Readiness - Q1 2027',
      'capabilities', jsonb_build_array(
        jsonb_build_object('id', 'd6225de2-91d6-4496-8427-3af1b802ae11', 'name', 'Allocate inventory to an order', 'description', 'Reserve available stock for an order and prevent double allocation.')
      )
    ),
    'Ended',
    '2026-12-12T15:10:00Z',
    '2026-12-12T15:55:00Z',
    NULL,
    2700000,
    TRUE,
    '2026-12-12T15:10:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    '2026-12-12T15:55:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    'e8c43a28-55c3-4f4d-8a55-a6f1c96a0d21',
    'e8c43a28-55c3-4f4d-8a55-a6f1c96a0d21',
    1,
    'd0deae65-edc4-4b4c-9bcb-36c177ca6dd7',
    'a861c5ce-37d1-4aeb-a833-9ad9df6dc8f6',
    jsonb_build_object(
      'productId', '360df522-7d2c-4f21-9289-332a80d81ae4',
      'missionId', 'd0deae65-edc4-4b4c-9bcb-36c177ca6dd7',
      'title', 'Understand an interrupted shipment',
      'question', 'What happens when a shipment is delayed after inventory has been allocated?',
      'notes', 'Observe how the team identifies the delay and communicates a recovery plan.',
      'releaseNameSnapshot', 'Warehouse Readiness - Q1 2027',
      'capabilities', jsonb_build_array(
        jsonb_build_object('id', '41453f7b-bff2-4e88-bd17-c399feb22cce', 'name', 'Recover from a shipment delay', 'description', 'Identify delayed shipments and notify the team of the recovery plan.')
      )
    ),
    'InProgress',
    now() - INTERVAL '12 minutes',
    NULL,
    now() - INTERVAL '12 minutes',
    0,
    TRUE,
    now() - INTERVAL '12 minutes',
    current_setting('ashlar.seed_session_id')::uuid,
    now(),
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  );

INSERT INTO "Observation" (
  "ObservationId", "LogicalEntityId", "VersionNumber", "SessionId", "Narrative", "IsOffCharter",
  "IsDebrief", "DebriefFields", "IsActive", "CreatedDate", "CreatedBy", "LastEditedDate", "LastEditedBy",
  "ChangeSource"
)
VALUES
  (
    'ac21787c-cffa-4e83-8a51-ce8dc91f5634',
    'ac21787c-cffa-4e83-8a51-ce8dc91f5634',
    1,
    '65c65b43-fb38-4472-bf93-328cb8199a82',
    'The stock count stayed accurate, but the team paused to confirm that the adjustment had been saved.',
    FALSE,
    FALSE,
    NULL,
    TRUE,
    '2026-12-15T19:39:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    '2026-12-15T19:39:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    '79fc5c3c-95c3-491d-bd1f-191726737644',
    '79fc5c3c-95c3-491d-bd1f-191726737644',
    1,
    '65c65b43-fb38-4472-bf93-328cb8199a82',
    'What did you explore? Receiving mixed stock and correcting counts. What happened? Counts stayed accurate, but confirmation after saving was unclear. What should others know? The team needs an explicit confirmation that an adjustment was recorded. Business meaning: Unclear confirmation may lead to repeated work and reduce confidence in inventory accuracy. Next steps: Explore clearer save confirmation in a follow-up session.',
    FALSE,
    TRUE,
    jsonb_build_object(
      'whatExplored', 'Receiving mixed stock and correcting counts.',
      'whatHappened', 'Counts stayed accurate, but confirmation after saving was unclear.',
      'whatOthersKnow', 'The team needs an explicit confirmation that an adjustment was recorded.',
      'businessMeaning', 'Unclear confirmation may lead to repeated work and reduce confidence in inventory accuracy.',
      'nextSteps', 'Explore clearer save confirmation in a follow-up session.'
    ),
    TRUE,
    '2026-12-15T20:09:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    '2026-12-15T20:09:00Z',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  ),
  (
    '0e9ca936-8290-43dc-b4e2-7aa811912578',
    '0e9ca936-8290-43dc-b4e2-7aa811912578',
    1,
    'e8c43a28-55c3-4f4d-8a55-a6f1c96a0d21',
    'The order view still shows the original arrival window after the carrier reports a delay.',
    TRUE,
    FALSE,
    NULL,
    TRUE,
    now() - INTERVAL '4 minutes',
    current_setting('ashlar.seed_session_id')::uuid,
    now() - INTERVAL '4 minutes',
    current_setting('ashlar.seed_session_id')::uuid,
    'migration'
  );

INSERT INTO "ObservationCapability" (
  "ObservationCapabilityId", "LogicalEntityId", "VersionNumber", "ObservationId", "CapabilityId",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES
  ('39c17f32-e49e-4be6-90db-1e1abc5fa012', '39c17f32-e49e-4be6-90db-1e1abc5fa012', 1, 'ac21787c-cffa-4e83-8a51-ce8dc91f5634', '2b2939a8-c713-49ba-bc8a-dd75d89caed5', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration'),
  ('d0c77fab-b63e-4ac7-a2d5-38310d5d6109', 'd0c77fab-b63e-4ac7-a2d5-38310d5d6109', 1, '0e9ca936-8290-43dc-b4e2-7aa811912578', '41453f7b-bff2-4e88-bd17-c399feb22cce', TRUE, current_setting('ashlar.seed_session_id')::uuid, current_setting('ashlar.seed_session_id')::uuid, 'migration');

INSERT INTO "Feedback" (
  "FeedbackId", "LogicalEntityId", "VersionNumber", "SessionId", "Headline",
  "BusinessImpact", "SuggestedImprovement", "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES (
  'd547591d-c84b-47b6-9cba-59dc8b8469ec',
  'd547591d-c84b-47b6-9cba-59dc8b8469ec',
  1,
  '65c65b43-fb38-4472-bf93-328cb8199a82',
  'Save confirmation needs to be clearer',
  'Unclear confirmation may cause staff to repeat an adjustment and reduce confidence in the stock count.',
  'Show a visible confirmation after an adjustment has been recorded.',
  TRUE,
  current_setting('ashlar.seed_session_id')::uuid,
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "FeedbackCapability" (
  "FeedbackCapabilityId", "LogicalEntityId", "VersionNumber", "FeedbackId", "CapabilityId",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES (
  'b223d0c0-eb3f-4ba9-8c52-14b793e0e610',
  'b223d0c0-eb3f-4ba9-8c52-14b793e0e610',
  1,
  'd547591d-c84b-47b6-9cba-59dc8b8469ec',
  '2b2939a8-c713-49ba-bc8a-dd75d89caed5',
  TRUE,
  current_setting('ashlar.seed_session_id')::uuid,
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);

INSERT INTO "FeedbackObservation" (
  "FeedbackObservationId", "LogicalEntityId", "VersionNumber", "FeedbackId", "ObservationId",
  "IsActive", "CreatedBy", "LastEditedBy", "ChangeSource"
)
VALUES (
  '80b7beb8-2056-40a8-88b6-4263b43bdc2e',
  '80b7beb8-2056-40a8-88b6-4263b43bdc2e',
  1,
  'd547591d-c84b-47b6-9cba-59dc8b8469ec',
  'ac21787c-cffa-4e83-8a51-ce8dc91f5634',
  TRUE,
  current_setting('ashlar.seed_session_id')::uuid,
  current_setting('ashlar.seed_session_id')::uuid,
  'migration'
);
