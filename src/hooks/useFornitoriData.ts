import { useSuppliers, usePurchaseOrders, useCreateSupplier, useUpdateSupplier, useDeleteSupplier, useCreatePurchaseOrder, useUpdatePurchaseOrder } from './useSuppliers';

export function useFornitoriData() {
  const suppliersQuery = useSuppliers();
  const purchaseOrdersQuery = usePurchaseOrders();
  const createSupplierMutation = useCreateSupplier();
  const updateSupplierMutation = useUpdateSupplier();
  const deleteSupplierMutation = useDeleteSupplier();
  const createPurchaseOrderMutation = useCreatePurchaseOrder();
  const updatePurchaseOrderMutation = useUpdatePurchaseOrder();

  const suppliers = suppliersQuery.data || [];
  const purchaseOrders = purchaseOrdersQuery.data || [];

  const stats = {
    totalSuppliers: suppliers.length,
    activeSuppliers: suppliers.filter(s => s.is_active).length,
    totalOrders: purchaseOrders.length,
    pendingOrders: purchaseOrders.filter(o => o.status === 'inviato' || o.status === 'confermato').length,
    totalOrderValue: purchaseOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0),
  };

  return {
    suppliers,
    purchaseOrders,
    stats,
    isLoading: suppliersQuery.isLoading || purchaseOrdersQuery.isLoading,
    createSupplier: createSupplierMutation.mutate,
    updateSupplier: updateSupplierMutation.mutate,
    deleteSupplier: deleteSupplierMutation.mutate,
    createPurchaseOrder: createPurchaseOrderMutation.mutate,
    updatePurchaseOrder: updatePurchaseOrderMutation.mutate,
    isCreatingSupplier: createSupplierMutation.isPending,
    isUpdatingSupplier: updateSupplierMutation.isPending,
    isDeletingSupplier: deleteSupplierMutation.isPending,
    isCreatingOrder: createPurchaseOrderMutation.isPending,
  };
}
