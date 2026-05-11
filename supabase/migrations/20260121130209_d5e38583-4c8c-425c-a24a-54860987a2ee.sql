-- Step 1: Remove duplicate wear components keeping the most recent one
DELETE FROM model_wear_components a
USING model_wear_components b
WHERE a.id < b.id
  AND a.model_id = b.model_id
  AND LOWER(TRIM(a.component_name)) = LOWER(TRIM(b.component_name));

-- Step 2: Add unique constraint to prevent future duplicates
ALTER TABLE model_wear_components 
ADD CONSTRAINT model_wear_components_model_component_unique 
UNIQUE (model_id, component_name);