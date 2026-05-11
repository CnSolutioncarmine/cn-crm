CREATE POLICY "Employees can delete their own intervention sessions"
ON public.intervention_sessions
FOR DELETE
USING (
  employee_id IN (
    SELECT employees.id FROM employees WHERE employees.user_id = auth.uid()
  )
);