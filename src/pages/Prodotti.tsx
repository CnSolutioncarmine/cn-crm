import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Plus, 
  Search, 
  Package,
  Printer,
  Monitor,
  Server,
  FileText,
  MoreHorizontal,
  Trash2,
  Edit,
  Loader2,
  Image as ImageIcon,
  Sparkles,
  FileCode,
  Download,
  FileSpreadsheet,
  ExternalLink,
  ShoppingBag,
  Globe,
  Eye,
  RefreshCw,
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { 
  useProducts, 
  useCreateProduct, 
  useUpdateProduct,
  useDeleteProduct,
  type Product,
  type CreateProductData
} from "@/hooks/useProducts";
import { 
  useProductsPaginated,
  useCreateProductPaginated,
  useUpdateProductPaginated,
  useDeleteProductPaginated,
} from "@/hooks/useProductsPaginated";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ProductFormAdvanced } from "@/components/products/ProductFormAdvanced";
import { ProductAvailabilityBadge } from "@/components/products/ProductAvailabilityBadge";
import { ProductOriginBadge } from "@/components/products/ProductOriginBadge";
import { ProductsPagination } from "@/components/products/ProductsPagination";
import { BulkPricingDialog } from "@/components/products/BulkPricingDialog";
import { PRODUCT_CATEGORY_LABELS, getCategoryLabel } from "@/lib/productCategoryLabels";
import { CascadingCategorySelect } from "@/components/products/CascadingCategorySelect";
import { useDebounce } from "@/hooks/use-debounce";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const categoryConfig = {
  stampante: { label: "Stampante", icon: Printer, color: "bg-blue-500/10 text-blue-500" },
  computer: { label: "Computer", icon: Monitor, color: "bg-purple-500/10 text-purple-500" },
  server_networking: { label: "Server/Networking", icon: Server, color: "bg-orange-500/10 text-orange-500" },
  software: { label: "Software", icon: FileText, color: "bg-green-500/10 text-green-500" },
  cancelleria: { label: "Cancelleria", icon: Package, color: "bg-gray-500/10 text-gray-500" },
};

const brands = ["Konica Minolta", "Xerox", "Ricoh", "Canon", "HP", "Kyocera", "Brother", "Epson", "Sharp", "Toshiba", "Lenovo", "Dell", "ASUS", "Acer", "Microsoft", "Adobe", "Autodesk"];

type ProductCategory = "stampante" | "computer" | "server_networking" | "software" | "cancelleria";

const defaultFormData: CreateProductData = {
  name: "",
  description: "",
  sku: "",
  product_category: "stampante",
  brand: "",
  model: "",
  image_url: "",
  purchase_price: 0,
  last_purchase_price: 0,
  recommended_sale_price: 0,
  recommended_rental_fee: 0,
  machine_type: "colore",
  recommended_copy_cost_bw: 0,
  recommended_copy_cost_color: 0,
  included_copies_bw: 0,
  included_copies_color: 0,
  cpu: "",
  ram: "",
  storage: "",
  os: "",
  license_type: "",
  license_duration_months: 12,
  users_included: 1,
  is_active: true,
  notes: "",
  technical_specs: "",
  brochure_url: "",
  datasheet_url: "",
  is_manual: false,
  stock_quantity: 0,
};

export default function Prodotti() {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentCompany } = useCompanyContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [formOpen, setFormOpen] = useState(false);
  const [advancedFormOpen, setAdvancedFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<CreateProductData>(defaultFormData);
  const [loadingImage, setLoadingImage] = useState(false);
  const [loadingSku, setLoadingSku] = useState(false);
  const [loadingDescription, setLoadingDescription] = useState(false);
  const [loadingTechSpecs, setLoadingTechSpecs] = useState(false);
  const [loadingBrochure, setLoadingBrochure] = useState(false);
  const [refreshingAllPrices, setRefreshingAllPrices] = useState(false);
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();

  // Debounce search for better performance
  const debouncedSearch = useDebounce(searchTerm, 300);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, sourceFilter]);

  // Use paginated hook
  const { data: paginatedData, isLoading } = useProductsPaginated({
    page,
    pageSize,
    search: debouncedSearch,
    category: categoryFilter,
    source: sourceFilter,
  });

  const createProduct = useCreateProductPaginated();
  const updateProduct = useUpdateProductPaginated();
  const deleteProduct = useDeleteProductPaginated();

  const products = paginatedData?.products || [];
  const totalCount = paginatedData?.totalCount || 0;
  const totalPages = paginatedData?.totalPages || 1;

  const handleEditAdvanced = useCallback((product: Product) => {
    setEditingProduct(product);
    setAdvancedFormOpen(true);
  }, []);

  // Handle edit from navigation state (from ProductDetail page)
  useEffect(() => {
    const state = location.state as { editProductId?: string } | null;
    if (state?.editProductId && products.length > 0) {
      const productToEdit = products.find(p => p.id === state.editProductId);
      if (productToEdit) {
        handleEditAdvanced(productToEdit);
        // Clear the state to prevent re-opening on refresh
        navigate(location.pathname, { replace: true });
      }
    }
  }, [location.state, products, handleEditAdvanced, navigate, location.pathname]);

  const handleSubmitAdvanced = (data: any) => {
    if (editingProduct) {
      updateProduct.mutate({ 
        id: editingProduct.id, 
        ...data, 
        technical_specs: JSON.stringify(data.technical_specs) 
      });
    } else {
      createProduct.mutate({ 
        ...data, 
        technical_specs: JSON.stringify(data.technical_specs) 
      } as CreateProductData);
    }
    setAdvancedFormOpen(false);
    setEditingProduct(null);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description || "",
      sku: product.sku || "",
      product_category: product.product_category,
      brand: product.brand || "",
      model: product.model || "",
      image_url: product.image_url || "",
      purchase_price: product.purchase_price,
      last_purchase_price: product.last_purchase_price,
      recommended_sale_price: product.recommended_sale_price,
      recommended_rental_fee: product.recommended_rental_fee,
      machine_type: product.machine_type || "colore",
      recommended_copy_cost_bw: product.recommended_copy_cost_bw,
      recommended_copy_cost_color: product.recommended_copy_cost_color,
      included_copies_bw: product.included_copies_bw,
      included_copies_color: product.included_copies_color,
      cpu: product.cpu || "",
      ram: product.ram || "",
      storage: product.storage || "",
      os: product.os || "",
      license_type: product.license_type || "",
      license_duration_months: product.license_duration_months || 12,
      users_included: product.users_included || 1,
      is_active: product.is_active,
      requires_contract: product.requires_contract || false,
      notes: product.notes || "",
      technical_specs: product.technical_specs || "",
      brochure_url: product.brochure_url || "",
      datasheet_url: product.datasheet_url || "",
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingProduct) {
      updateProduct.mutate({ id: editingProduct.id, ...formData });
    } else {
      createProduct.mutate(formData);
    }
    handleCloseForm();
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingProduct(null);
    setFormData(defaultFormData);
  };

  const handleDelete = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo prodotto?")) {
      deleteProduct.mutate(id);
    }
  };

  const handleViewProduct = (id: string) => {
    navigate(`/prodotti/${id}`);
  };

  // Force refresh all ecommerce pricing cache
  const refreshAllEcommercePrices = async () => {
    if (!currentCompany?.id) {
      toast.error("Nessuna azienda selezionata");
      return;
    }
    setRefreshingAllPrices(true);
    
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      // Call the ecommerce-catalog with refresh=true to clear cache and recalculate
      const response = await fetch(
        `${supabaseUrl}/functions/v1/ecommerce-catalog?company_id=${currentCompany.id}&limit=1&refresh=true`
      );
      
      if (!response.ok) throw new Error("Errore API");
      
      const data = await response.json();
      toast.success(
        `Cache prezzi aggiornata! ${data.total || 0} prodotti nel catalogo e-commerce.`
      );
    } catch (err) {
      console.error("Price refresh error:", err);
      toast.error("Errore nell'aggiornamento dei prezzi");
    } finally {
      setRefreshingAllPrices(false);
    }
  };

  const fetchImageFromWeb = async () => {
    if (!formData.brand && !formData.model) {
      toast.error("Inserisci marca o modello per cercare l'immagine");
      return;
    }
    setLoadingImage(true);
    try {
      const { data, error } = await supabase.functions.invoke('search-product-image', {
        body: { 
          brand: formData.brand, 
          model: formData.model,
          category: formData.product_category
        },
      });

      if (error) {
        console.error('Error fetching image:', error);
        toast.error("Errore nella ricerca dell'immagine");
        return;
      }

      if (data?.success && data?.imageUrl) {
        setFormData(prev => ({ ...prev, image_url: data.imageUrl }));
        toast.success("Immagine trovata!");
      } else {
        toast.error(data?.error || "Nessuna immagine trovata");
      }
    } catch (err) {
      console.error('Error:', err);
      toast.error("Errore nella ricerca dell'immagine");
    } finally {
      setLoadingImage(false);
    }
  };

  const generateSku = async () => {
    if (!formData.model) {
      toast.error("Inserisci il modello per generare lo SKU");
      return;
    }
    setLoadingSku(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-product-info', {
        body: { 
          brand: formData.brand, 
          model: formData.model,
          category: formData.product_category,
          type: "sku"
        },
      });

      if (error) {
        console.error('Error generating SKU:', error);
        toast.error("Errore nella generazione dello SKU");
        return;
      }

      if (data?.success && data?.content) {
        setFormData(prev => ({ ...prev, sku: data.content }));
        toast.success("SKU generato!");
      } else {
        toast.error(data?.error || "Errore nella generazione dello SKU");
      }
    } catch (err) {
      console.error('Error:', err);
      toast.error("Errore nella generazione dello SKU");
    } finally {
      setLoadingSku(false);
    }
  };

  const generateDescription = async () => {
    if (!formData.model) {
      toast.error("Inserisci il modello per generare la descrizione");
      return;
    }
    setLoadingDescription(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-product-info', {
        body: { 
          brand: formData.brand, 
          model: formData.model,
          category: formData.product_category,
          type: "description"
        },
      });

      if (error) {
        console.error('Error generating description:', error);
        toast.error("Errore nella generazione della descrizione");
        return;
      }

      if (data?.success && data?.content) {
        setFormData(prev => ({ ...prev, description: data.content }));
        toast.success("Descrizione generata!");
      } else {
        toast.error(data?.error || "Errore nella generazione della descrizione");
      }
    } catch (err) {
      console.error('Error:', err);
      toast.error("Errore nella generazione della descrizione");
    } finally {
      setLoadingDescription(false);
    }
  };

  const generateTechnicalSpecs = async () => {
    if (!formData.model) {
      toast.error("Inserisci il modello per generare la scheda tecnica");
      return;
    }
    setLoadingTechSpecs(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-product-documents', {
        body: { 
          brand: formData.brand, 
          model: formData.model,
          category: formData.product_category,
          type: "technical_specs",
          productId: editingProduct?.id
        },
      });

      if (error) {
        console.error('Error generating tech specs:', error);
        toast.error("Errore nella generazione della scheda tecnica");
        return;
      }

      if (data?.success && data?.content) {
        setFormData(prev => ({ ...prev, technical_specs: data.content }));
        toast.success("Scheda tecnica generata!");
      } else {
        toast.error(data?.error || "Errore nella generazione della scheda tecnica");
      }
    } catch (err) {
      console.error('Error:', err);
      toast.error("Errore nella generazione della scheda tecnica");
    } finally {
      setLoadingTechSpecs(false);
    }
  };

  const downloadBrochure = async () => {
    if (!formData.model) {
      toast.error("Inserisci il modello per cercare la brochure");
      return;
    }
    setLoadingBrochure(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-product-documents', {
        body: { 
          brand: formData.brand, 
          model: formData.model,
          category: formData.product_category,
          type: "brochure",
          productId: editingProduct?.id
        },
      });

      if (error) {
        console.error('Error downloading brochure:', error);
        toast.error("Errore nel download della brochure");
        return;
      }

      if (data?.success && data?.brochureUrl) {
        setFormData(prev => ({ ...prev, brochure_url: data.brochureUrl }));
        toast.success("Brochure scaricata e salvata!");
      } else {
        toast.error(data?.error || "Nessuna brochure trovata");
      }
    } catch (err) {
      console.error('Error:', err);
      toast.error("Errore nel download della brochure");
    } finally {
      setLoadingBrochure(false);
    }
  };

  const renderCategoryFields = () => {
    switch (formData.product_category) {
      case "stampante":
        return (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipologia</Label>
                <Select 
                  value={formData.machine_type || "colore"} 
                  onValueChange={(v: "mono" | "colore" | "mfp") => setFormData(prev => ({ ...prev, machine_type: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="colore">Colore</SelectItem>
                    <SelectItem value="bianco_nero">Bianco/Nero</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Costo Copia B/N (€)</Label>
                <Input 
                  type="number" 
                  step="0.0001"
                  value={formData.recommended_copy_cost_bw} 
                  onChange={(e) => setFormData(prev => ({ ...prev, recommended_copy_cost_bw: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Costo Copia Colore (€)</Label>
                <Input 
                  type="number" 
                  step="0.0001"
                  value={formData.recommended_copy_cost_color} 
                  onChange={(e) => setFormData(prev => ({ ...prev, recommended_copy_cost_color: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Copie Incluse B/N</Label>
                <Input 
                  type="number" 
                  value={formData.included_copies_bw} 
                  onChange={(e) => setFormData(prev => ({ ...prev, included_copies_bw: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Copie Incluse Colore</Label>
                <Input 
                  type="number" 
                  value={formData.included_copies_color} 
                  onChange={(e) => setFormData(prev => ({ ...prev, included_copies_color: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>
          </>
        );
      case "computer":
      case "server_networking":
        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>CPU</Label>
              <Input 
                value={formData.cpu} 
                onChange={(e) => setFormData(prev => ({ ...prev, cpu: e.target.value }))}
                placeholder="Intel i7-12700"
              />
            </div>
            <div className="space-y-2">
              <Label>RAM</Label>
              <Input 
                value={formData.ram} 
                onChange={(e) => setFormData(prev => ({ ...prev, ram: e.target.value }))}
                placeholder="16GB DDR5"
              />
            </div>
            <div className="space-y-2">
              <Label>Storage</Label>
              <Input 
                value={formData.storage} 
                onChange={(e) => setFormData(prev => ({ ...prev, storage: e.target.value }))}
                placeholder="512GB SSD"
              />
            </div>
            <div className="space-y-2">
              <Label>Sistema Operativo</Label>
              <Input 
                value={formData.os} 
                onChange={(e) => setFormData(prev => ({ ...prev, os: e.target.value }))}
                placeholder="Windows 11 Pro"
              />
            </div>
          </div>
        );
      case "software":
        return (
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Tipo Licenza</Label>
              <Select 
                value={formData.license_type || ""} 
                onValueChange={(v) => setFormData(prev => ({ ...prev, license_type: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="perpetua">Perpetua</SelectItem>
                  <SelectItem value="subscription">Subscription</SelectItem>
                  <SelectItem value="volume">Volume</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Durata (mesi)</Label>
              <Input 
                type="number" 
                value={formData.license_duration_months} 
                onChange={(e) => setFormData(prev => ({ ...prev, license_duration_months: parseInt(e.target.value) || 12 }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Utenti Inclusi</Label>
              <Input 
                type="number" 
                value={formData.users_included} 
                onChange={(e) => setFormData(prev => ({ ...prev, users_included: parseInt(e.target.value) || 1 }))}
              />
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Mobile FAB */}
      {isMobile && (
        <Button
          onClick={() => setFormOpen(true)}
          className="fixed bottom-20 right-4 z-50 h-14 w-14 rounded-full shadow-lg"
          size="icon"
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Totale Catalogo
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{totalCount.toLocaleString('it-IT')}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Pagina
            </CardTitle>
            <Package className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-success">{products.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Manuali
            </CardTitle>
            <ShoppingBag className="h-4 w-4 text-info" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-info">
              {sourceFilter === 'manual' ? totalCount.toLocaleString('it-IT') : '-'}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Desktoo
            </CardTitle>
            <Globe className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-accent">
              {sourceFilter === 'desktoo' ? totalCount.toLocaleString('it-IT') : '-'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per nome, SKU, EAN, marca..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutte le categorie</SelectItem>
            <SelectItem value="stampante">Stampanti</SelectItem>
            <SelectItem value="computer">Computer</SelectItem>
            <SelectItem value="server_networking">Server/Networking</SelectItem>
            <SelectItem value="software">Software</SelectItem>
            <SelectItem value="cancelleria">Cancelleria</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-full sm:w-36">
            <SelectValue placeholder="Origine" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti</SelectItem>
            <SelectItem value="manual">Manuali</SelectItem>
            <SelectItem value="desktoo">Desktoo</SelectItem>
          </SelectContent>
        </Select>
        <BulkPricingDialog />
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                onClick={refreshAllEcommercePrices}
                disabled={refreshingAllPrices}
              >
                {refreshingAllPrices ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Ricalcola prezzi e-commerce (pulisce cache)</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Button variant="outline" className="gap-2" onClick={() => setAdvancedFormOpen(true)}>
          <ShoppingBag className="h-4 w-4" />
          <span className="hidden sm:inline">Prodotto Manuale</span>
          <span className="sm:hidden">Manuale</span>
        </Button>
        <Button className="gap-2" onClick={() => setFormOpen(true)}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuovo</span>
        </Button>
      </div>

      {/* Content: Cards on compact, Table on desktop */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : isCompact ? (
        /* Card view for mobile + tablet */
        <div className="space-y-3">
          {products.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nessun prodotto trovato</p>
            </div>
          ) : (
            products.map((product) => {
              const category = categoryConfig[product.product_category as ProductCategory];
              const CategoryIcon = category?.icon || Package;
              return (
                <Card
                  key={product.id}
                  className="cursor-pointer active:scale-[0.99] transition-transform"
                  onClick={() => handleViewProduct(product.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex gap-3">
                      {product.image_url ? (
                        <img src={product.image_url} alt={product.name} className="w-14 h-14 object-cover rounded-lg shrink-0" />
                      ) : (
                        <div className="w-14 h-14 bg-muted rounded-lg flex items-center justify-center shrink-0">
                          <ImageIcon className="w-6 h-6 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div className="min-w-0">
                            <h3 className="font-semibold text-sm truncate">{product.name}</h3>
                            <p className="text-xs text-muted-foreground truncate">
                              {product.brand && product.model ? `${product.brand} ${product.model}` : product.sku || "-"}
                            </p>
                          </div>
                          <Badge variant="outline" className={cn("ml-2 shrink-0 text-[10px]", category?.color)}>
                            <CategoryIcon className="h-3 w-3 mr-1" />
                            {category?.label}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <span className="font-bold text-sm text-primary">
                            € {Number(product.recommended_sale_price).toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                          </span>
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            <ProductAvailabilityBadge stockQuantity={product.stock_quantity} isManual={product.is_manual} />
                            <ProductOriginBadge isManual={product.is_manual} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
          <ProductsPagination
            currentPage={page}
            totalPages={totalPages}
            totalCount={totalCount}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          />
        </div>
      ) : (
        /* Desktop Table */
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Img</TableHead>
                  <TableHead>Codice</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Marca / Modello</TableHead>
                  <TableHead className="text-right">Acquisto + IVA</TableHead>
                  <TableHead className="text-right">Vendita + IVA</TableHead>
                  <TableHead>Disponibilità</TableHead>
                  <TableHead>Origine</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                      Nessun prodotto trovato
                    </TableCell>
                  </TableRow>
                ) : (
                  products.map((product) => {
                    const category = categoryConfig[product.product_category as ProductCategory];
                    const CategoryIcon = category?.icon || Package;
                    return (
                      <TableRow key={product.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleViewProduct(product.id)}>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {product.image_url ? (
                            <img src={product.image_url} alt={product.name} className="w-12 h-12 object-cover rounded" />
                          ) : (
                            <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
                              <ImageIcon className="w-6 h-6 text-muted-foreground" />
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{product.sku || "-"}</TableCell>
                        <TableCell className="font-medium max-w-[200px] truncate" title={product.name}>{product.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={category?.color}>
                            <CategoryIcon className="h-3 w-3 mr-1" />
                            {category?.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {product.brand && product.model ? `${product.brand} ${product.model}` : product.brand || product.model || "-"}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">€ {Number(product.purchase_price).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-medium">€ {Number(product.recommended_sale_price).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <ProductAvailabilityBadge stockQuantity={product.stock_quantity} isManual={product.is_manual} />
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <ProductOriginBadge isManual={product.is_manual} />
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleViewProduct(product.id)}>
                                <Eye className="mr-2 h-4 w-4" />
                                Dettaglio
                              </DropdownMenuItem>
                              {product.is_manual ? (
                                <DropdownMenuItem onClick={() => handleEditAdvanced(product)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Modifica Avanzato
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => handleEdit(product)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Modifica
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => handleDelete(product.id)} className="text-destructive">
                                <Trash2 className="mr-2 h-4 w-4" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>

            {/* Pagination */}
            <ProductsPagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Form Dialog / Drawer */}
      {isMobile ? (
        <Drawer open={formOpen} onOpenChange={handleCloseForm}>
          <DrawerContent className="max-h-[92vh] flex flex-col px-4 pb-4">
            <DrawerHeader className="px-0">
              <DrawerTitle>{editingProduct ? "Modifica Prodotto" : "Nuovo Prodotto"}</DrawerTitle>
            </DrawerHeader>
            <div className="flex-1 overflow-y-auto">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="font-semibold border-b pb-2">Informazioni Base</h3>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                      <Label>Categoria *</Label>
                      <CascadingCategorySelect
                        value={formData.product_category}
                        onChange={(v) => setFormData(prev => ({ ...prev, product_category: v as ProductCategory }))}
                        technicalSpecs={
                          typeof formData.technical_specs === 'object' && formData.technical_specs
                            ? formData.technical_specs as { category_name?: string; group_name?: string; subgroup_name?: string }
                            : (() => {
                                try {
                                  const parsed = typeof formData.technical_specs === 'string' && formData.technical_specs ? JSON.parse(formData.technical_specs) : {};
                                  return parsed as { category_name?: string; group_name?: string; subgroup_name?: string };
                                } catch { return {}; }
                              })()
                        }
                        onTechnicalSpecsChange={(specs) => {
                          const current = typeof formData.technical_specs === 'object' && formData.technical_specs
                            ? formData.technical_specs
                            : (() => { try { return typeof formData.technical_specs === 'string' && formData.technical_specs ? JSON.parse(formData.technical_specs) : {}; } catch { return {}; } })();
                          setFormData(prev => ({ ...prev, technical_specs: JSON.stringify({ ...current, ...specs }) }));
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>SKU</Label>
                      <div className="flex gap-2">
                        <Input 
                          value={formData.sku} 
                          onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                          placeholder="Codice prodotto"
                          className="flex-1"
                        />
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={generateSku}
                          disabled={loadingSku || !formData.model}
                          title="Genera SKU automaticamente"
                        >
                          {loadingSku ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Nome *</Label>
                      <Input 
                        value={formData.name} 
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Marca</Label>
                      <Select value={formData.brand || ""} onValueChange={(v) => setFormData(prev => ({ ...prev, brand: v }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona marca" />
                        </SelectTrigger>
                        <SelectContent>
                          {brands.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Modello</Label>
                      <Input 
                        value={formData.model} 
                        onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Immagine</Label>
                      <div className="flex gap-2">
                        <Input 
                          value={formData.image_url} 
                          onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                          placeholder="URL immagine"
                          className="flex-1"
                        />
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={fetchImageFromWeb}
                          disabled={loadingImage || !formData.brand || !formData.model}
                        >
                          {loadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                  {formData.image_url && (
                    <div className="flex justify-center">
                      <img 
                        src={formData.image_url} 
                        alt="Preview" 
                        className="max-w-48 max-h-32 object-contain rounded border"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Descrizione</Label>
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={generateDescription}
                        disabled={loadingDescription || !formData.model}
                        className="gap-1"
                      >
                        {loadingDescription ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                        Genera
                      </Button>
                    </div>
                    <Textarea 
                      value={formData.description} 
                      onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      rows={3}
                    />
                  </div>
                </div>

                {/* Category-specific fields */}
                {renderCategoryFields()}

                {/* Pricing */}
                <div className="space-y-4">
                  <h3 className="font-semibold border-b pb-2">Prezzi</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Acquisto (€ + IVA)</Label>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={formData.purchase_price} 
                        onChange={(e) => setFormData(prev => ({ ...prev, purchase_price: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Ultimo Acquisto (€ + IVA)</Label>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={formData.last_purchase_price} 
                        onChange={(e) => setFormData(prev => ({ ...prev, last_purchase_price: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Vendita (€ + IVA)</Label>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={formData.recommended_sale_price} 
                        onChange={(e) => setFormData(prev => ({ ...prev, recommended_sale_price: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Noleggio (€/mese + IVA)</Label>
                      <Input 
                        type="number" 
                        step="0.01"
                        value={formData.recommended_rental_fee} 
                        onChange={(e) => setFormData(prev => ({ ...prev, recommended_rental_fee: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>
                </div>

                {/* Status */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Switch 
                      checked={formData.is_active} 
                      onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_active: v }))}
                    />
                    <Label>Prodotto attivo</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch 
                      checked={formData.requires_contract || false} 
                      onCheckedChange={(v) => setFormData(prev => ({ ...prev, requires_contract: v }))}
                    />
                    <Label>Richiede contratto</Label>
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <Label>Note</Label>
                  <Textarea 
                    value={formData.notes} 
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    rows={2}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 pb-4">
                  <Button type="button" variant="outline" onClick={handleCloseForm}>
                    Annulla
                  </Button>
                  <Button type="submit" disabled={createProduct.isPending || updateProduct.isPending}>
                    {(createProduct.isPending || updateProduct.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {editingProduct ? "Salva" : "Crea"}
                  </Button>
                </div>
              </form>
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={formOpen} onOpenChange={handleCloseForm}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? "Modifica Prodotto" : "Nuovo Prodotto"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Info */}
              <div className="space-y-4">
                <h3 className="font-semibold border-b pb-2">Informazioni Base</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 col-span-2">
                    <Label>Categoria *</Label>
                    <CascadingCategorySelect
                      value={formData.product_category}
                      onChange={(v) => setFormData(prev => ({ ...prev, product_category: v as ProductCategory }))}
                      technicalSpecs={
                        typeof formData.technical_specs === 'object' && formData.technical_specs
                          ? formData.technical_specs as { category_name?: string; group_name?: string; subgroup_name?: string }
                          : (() => {
                              try {
                                const parsed = typeof formData.technical_specs === 'string' && formData.technical_specs ? JSON.parse(formData.technical_specs) : {};
                                return parsed as { category_name?: string; group_name?: string; subgroup_name?: string };
                              } catch { return {}; }
                            })()
                      }
                      onTechnicalSpecsChange={(specs) => {
                        const current = typeof formData.technical_specs === 'object' && formData.technical_specs
                          ? formData.technical_specs
                          : (() => { try { return typeof formData.technical_specs === 'string' && formData.technical_specs ? JSON.parse(formData.technical_specs) : {}; } catch { return {}; } })();
                        setFormData(prev => ({ ...prev, technical_specs: JSON.stringify({ ...current, ...specs }) }));
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>SKU</Label>
                    <div className="flex gap-2">
                      <Input 
                        value={formData.sku} 
                        onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                        placeholder="Codice prodotto"
                        className="flex-1"
                      />
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={generateSku}
                        disabled={loadingSku || !formData.model}
                        title="Genera SKU automaticamente"
                      >
                        {loadingSku ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCode className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Nome *</Label>
                    <Input 
                      value={formData.name} 
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Marca</Label>
                    <Select value={formData.brand || ""} onValueChange={(v) => setFormData(prev => ({ ...prev, brand: v }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona marca" />
                      </SelectTrigger>
                      <SelectContent>
                        {brands.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Modello</Label>
                    <Input 
                      value={formData.model} 
                      onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Immagine</Label>
                    <div className="flex gap-2">
                      <Input 
                        value={formData.image_url} 
                        onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                        placeholder="URL immagine"
                        className="flex-1"
                      />
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={fetchImageFromWeb}
                        disabled={loadingImage || !formData.brand || !formData.model}
                      >
                        {loadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
                {formData.image_url && (
                  <div className="flex justify-center">
                    <img 
                      src={formData.image_url} 
                      alt="Preview" 
                      className="max-w-48 max-h-32 object-contain rounded border"
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Descrizione</Label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={generateDescription}
                      disabled={loadingDescription || !formData.model}
                      className="gap-1"
                    >
                      {loadingDescription ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      Genera
                    </Button>
                  </div>
                  <Textarea 
                    value={formData.description} 
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    rows={3}
                  />
                </div>
              </div>

              {/* Category-specific fields */}
              {renderCategoryFields()}

              {/* Pricing */}
              <div className="space-y-4">
                <h3 className="font-semibold border-b pb-2">Prezzi</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>Prezzo Acquisto (€ + IVA)</Label>
                    <Input 
                      type="number" 
                      step="0.01"
                      value={formData.purchase_price} 
                      onChange={(e) => setFormData(prev => ({ ...prev, purchase_price: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Ultimo Acquisto (€ + IVA)</Label>
                    <Input 
                      type="number" 
                      step="0.01"
                      value={formData.last_purchase_price} 
                      onChange={(e) => setFormData(prev => ({ ...prev, last_purchase_price: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Prezzo Vendita (€ + IVA)</Label>
                    <Input 
                      type="number" 
                      step="0.01"
                      value={formData.recommended_sale_price} 
                      onChange={(e) => setFormData(prev => ({ ...prev, recommended_sale_price: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Canone Noleggio (€/mese + IVA)</Label>
                    <Input 
                      type="number" 
                      step="0.01"
                      value={formData.recommended_rental_fee} 
                      onChange={(e) => setFormData(prev => ({ ...prev, recommended_rental_fee: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>
              </div>

              {/* Documents Section */}
              <div className="space-y-4">
                <h3 className="font-semibold border-b pb-2">Documenti</h3>
                
                {/* Technical Specs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Scheda Tecnica</Label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={generateTechnicalSpecs}
                      disabled={loadingTechSpecs || !formData.model}
                      className="gap-1"
                    >
                      {loadingTechSpecs ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileSpreadsheet className="w-3 h-3" />}
                      Genera Scheda Tecnica
                    </Button>
                  </div>
                  <Textarea 
                    value={typeof formData.technical_specs === 'string' ? formData.technical_specs : JSON.stringify(formData.technical_specs, null, 2)} 
                    onChange={(e) => setFormData(prev => ({ ...prev, technical_specs: e.target.value }))}
                    rows={6}
                    placeholder="La scheda tecnica verrà generata automaticamente..."
                    className="font-mono text-sm"
                  />
                </div>

                {/* Brochure */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Brochure PDF</Label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={downloadBrochure}
                      disabled={loadingBrochure || !formData.model}
                      className="gap-1"
                    >
                      {loadingBrochure ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                      Cerca e Scarica Brochure
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <Input 
                      value={formData.brochure_url} 
                      onChange={(e) => setFormData(prev => ({ ...prev, brochure_url: e.target.value }))}
                      placeholder="URL brochure PDF"
                      className="flex-1"
                    />
                    {formData.brochure_url && (
                      <Button 
                        type="button" 
                        variant="outline"
                        size="icon"
                        onClick={() => window.open(formData.brochure_url, '_blank')}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  {formData.brochure_url && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      Brochure salvata
                    </p>
                  )}
                </div>
              </div>

              {/* Status */}
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={formData.is_active} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_active: v }))}
                  />
                  <Label>Prodotto attivo</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={formData.requires_contract || false} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, requires_contract: v }))}
                  />
                  <Label>Richiede contratto</Label>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label>Note</Label>
                <Textarea 
                  value={formData.notes} 
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleCloseForm}>
                  Annulla
                </Button>
                <Button type="submit" disabled={createProduct.isPending || updateProduct.isPending}>
                  {(createProduct.isPending || updateProduct.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editingProduct ? "Salva Modifiche" : "Crea Prodotto"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Advanced Form for Manual Products */}
      <ProductFormAdvanced
        open={advancedFormOpen}
        onOpenChange={(open) => {
          setAdvancedFormOpen(open);
          if (!open) setEditingProduct(null);
        }}
        product={editingProduct}
        onSubmit={handleSubmitAdvanced}
        isLoading={createProduct.isPending || updateProduct.isPending}
      />
    </div>
  );
}
