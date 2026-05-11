import { useWarehouses, useWarehouseInventory, useWarehouseMovements, useLowStockAlerts, useCreateWarehouse, useUpdateWarehouse, useCreateWarehouseMovement } from './useWarehouses';

export function useMagazzinoData(warehouseId?: string) {
  const warehousesQuery = useWarehouses();
  const inventoryQuery = useWarehouseInventory(warehouseId);
  const movementsQuery = useWarehouseMovements(warehouseId);
  const lowStockQuery = useLowStockAlerts();
  const createWarehouseMutation = useCreateWarehouse();
  const updateWarehouseMutation = useUpdateWarehouse();
  const createMovementMutation = useCreateWarehouseMovement();

  const stats = {
    totalWarehouses: warehousesQuery.data?.length || 0,
    totalItems: inventoryQuery.data?.length || 0,
    lowStockCount: lowStockQuery.data?.length || 0,
    totalValue: inventoryQuery.data?.reduce((sum, item) => sum + (item.quantity * 0), 0) || 0,
  };

  return {
    warehouses: warehousesQuery.data || [],
    inventory: inventoryQuery.data || [],
    movements: movementsQuery.data || [],
    lowStockAlerts: lowStockQuery.data || [],
    stats,
    isLoading: warehousesQuery.isLoading || inventoryQuery.isLoading || movementsQuery.isLoading,
    createWarehouse: createWarehouseMutation.mutate,
    updateWarehouse: updateWarehouseMutation.mutate,
    createMovement: createMovementMutation.mutate,
    isCreatingWarehouse: createWarehouseMutation.isPending,
    isUpdatingWarehouse: updateWarehouseMutation.isPending,
    isCreatingMovement: createMovementMutation.isPending,
  };
}
