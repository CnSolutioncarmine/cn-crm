import { CarnetPresetsManager } from "./CarnetPresetsManager";
import { CarnetDefaultArticlesManager } from "./CarnetDefaultArticlesManager";

export function ContractConfigTab() {
  return (
    <div className="space-y-6">
      <CarnetPresetsManager />
      <CarnetDefaultArticlesManager />
    </div>
  );
}
