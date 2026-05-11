import { useEcommerceCatalog, CatalogProduct } from "@/hooks/useEcommerceCatalog";
import { useEcommerceAuth } from "@/hooks/useEcommerceAuth";
import { useEcommerceCart } from "@/hooks/useEcommerceCart";
import { useCustomerHasContract } from "@/hooks/useCustomerHasContract";
import { usePixelInit, useTrackEvent } from "@/hooks/useTrackingPixels";
import { CatalogFilterSidebar } from "./CatalogFilterSidebar";
import { CatalogSearchBar } from "./CatalogSearchBar";
import { CatalogGrid } from "./CatalogGrid";
import { CartDrawer } from "./CartDrawer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { SlidersHorizontal, User } from "lucide-react";
import { toast } from "sonner";

interface CatalogPageProps {
  initialCategory?: string;
}

export function CatalogPage({ initialCategory }: CatalogPageProps) {
  // Initialize tracking pixels
  usePixelInit();
  const { trackEvent } = useTrackEvent();

  // Get e-commerce auth data for personalized pricing
  const { clientId, priceListName, isAuthenticated } = useEcommerceAuth();
  
  // Check if customer has an active contract (for contract-only products)
  const { data: hasActiveContract } = useCustomerHasContract(clientId);
  
  // Cart functionality
  const { addToCart } = useEcommerceCart();

  const {
    products,
    total,
    filters,
    pagination,
    isLoading,
    params,
    setSearch,
    setPage,
    setCategory,
    setGroup,
    setSubgroup,
    toggleFilter,
    clearFilters,
    isFilterActive,
    activeFilterCount,
  } = useEcommerceCatalog(
    { category: initialCategory },
    { clientId } // Pass clientId for personalized pricing
  );

  const handleAddToCart = (product: CatalogProduct) => {
    addToCart(product);
    toast.success(`${product.name} aggiunto al carrello`);
    trackEvent('AddToCart', {
      contentIds: [product.id],
      contentName: product.name,
      contentType: 'product',
      value: product.recommended_sale_price || product.price_ex_vat || 0,
      currency: 'EUR',
      contents: [{
        content_id: product.id,
        content_type: 'product',
        content_name: product.name,
        content_category: product.product_category || undefined,
        price: product.recommended_sale_price || product.price_ex_vat || 0,
        num_items: 1,
        brand: product.brand || undefined,
      }],
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Personalized pricing indicator */}
      {isAuthenticated && priceListName && (
        <div className="bg-primary/10 border-b border-primary/20 py-2 px-4">
          <div className="container mx-auto flex items-center gap-2 text-sm text-primary">
            <User className="w-4 h-4" />
            <span>Prezzi riservati: <strong>{priceListName}</strong></span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b p-4">
        <div className="container mx-auto flex items-center gap-4">
          {/* Mobile filter button */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="lg:hidden">
                <SlidersHorizontal className="w-4 h-4" />
                {activeFilterCount > 0 && (
                  <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-4">
              <CatalogFilterSidebar
                filters={filters}
                isFilterActive={isFilterActive}
                toggleFilter={toggleFilter}
                clearFilters={clearFilters}
                activeFilterCount={activeFilterCount}
                selectedCategory={params.category as string | undefined}
                selectedGroup={params.group as string | undefined}
                selectedSubgroup={params.subgroup as string | undefined}
                onCategoryChange={setCategory}
                onGroupChange={setGroup}
                onSubgroupChange={setSubgroup}
              />
            </SheetContent>
          </Sheet>

          {/* Search */}
          <CatalogSearchBar
            initialValue={params.search as string}
            onSearch={setSearch}
            isLoading={isLoading}
          />

          {/* Cart */}
          <CartDrawer />
        </div>
      </div>

      <div className="container mx-auto py-6">
        <div className="flex gap-6">
          {/* Desktop sidebar */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-24">
              <CatalogFilterSidebar
                filters={filters}
                isFilterActive={isFilterActive}
                toggleFilter={toggleFilter}
                clearFilters={clearFilters}
                activeFilterCount={activeFilterCount}
                selectedCategory={params.category as string | undefined}
                selectedGroup={params.group as string | undefined}
                selectedSubgroup={params.subgroup as string | undefined}
                onCategoryChange={setCategory}
                onGroupChange={setGroup}
                onSubgroupChange={setSubgroup}
              />
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 min-w-0">
            <CatalogGrid
              products={products}
              isLoading={isLoading}
              pagination={pagination}
              total={total}
              onPageChange={setPage}
              onAddToCart={handleAddToCart}
              hasActiveContract={hasActiveContract}
            />
          </main>
        </div>
      </div>
    </div>
  );
}
