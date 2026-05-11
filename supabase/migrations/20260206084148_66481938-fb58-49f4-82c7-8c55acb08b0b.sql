-- Add applicable_machines JSONB column to ai_learned_solutions
ALTER TABLE ai_learned_solutions 
ADD COLUMN IF NOT EXISTS applicable_machines JSONB DEFAULT '[]'::jsonb;

-- Migrate existing data to populate applicable_machines from existing machine_brand/machine_model
UPDATE ai_learned_solutions 
SET applicable_machines = jsonb_build_array(
  jsonb_build_object('brand', machine_brand, 'model', machine_model)
)
WHERE (applicable_machines IS NULL OR applicable_machines = '[]'::jsonb)
  AND machine_brand IS NOT NULL 
  AND machine_model IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN ai_learned_solutions.applicable_machines IS 'JSON array of applicable machines: [{"brand": "KYOCERA", "model": "TASKalfa 3253ci"}, ...]';