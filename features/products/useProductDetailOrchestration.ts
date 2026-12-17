"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crmFieldsApi, type CrmFieldDefinition } from "lib/api/crm-fields-api";
import {
  adjustStock,
  getInventoryLevels,
  getLocations,
  transferStock,
  updateInventoryItemPolicies,
  type InventoryLevelItem,
  type LocationItem,
} from "lib/api/inventory-api";
import {
  productsApi,
  type BrandItem,
  type CategoryItem,
  type SupplierItem,
  type UnitItem,
} from "lib/api/products-api";
import { queryKeys } from "lib/api/query-keys";
import { useDialogA11y } from "lib/hooks/use-dialog-a11y";
import { useWorkspaceDefaultCurrency } from "lib/workspace/use-workspace-currency";
import {
  buildProductUpdatePayload,
  buildSupplierRelationshipPayload,
  buildVariantCreatePayload,
  buildVariantUpdatePayload,
  extractProductApiError,
  type StockModalMode,
  type StockReductionCategory,
} from "./product-detail.utils";

export function useProductDetailOrchestration(productId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { currency, symbol } = useWorkspaceDefaultCurrency();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [defaultUnitId, setDefaultUnitId] = useState("");
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [errorMsg, setErrorMsg] = useState("");

  // Variant Modal State
  const [showAddVariant, setShowAddVariant] = useState(false);
  const [editingVariant, setEditingVariant] = useState<any | null>(null);
  const [variantName, setVariantName] = useState("");
  const [variantSku, setVariantSku] = useState("");
  const [variantBarcode, setVariantBarcode] = useState("");
  const [variantSellingPrice, setVariantSellingPrice] = useState<number | "">("");
  const [variantCostPrice, setVariantCostPrice] = useState<number | "">("");
  const [variantUnitId, setVariantUnitId] = useState("");

  // Link Supplier State
  const [linkingVariantId, setLinkingVariantId] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [supplierSku, setSupplierSku] = useState("");
  const [purchasePrice, setPurchasePrice] = useState<number | "">("");
  const [minimumOrderQuantity, setMinimumOrderQuantity] = useState<number>(1);
  const [preferred, setPreferred] = useState(false);

  // Edit Supplier Relationship State
  const [editingProductSupplierId, setEditingProductSupplierId] = useState<string | null>(null);
  const [editSupplierSku, setEditSupplierSku] = useState("");
  const [editPurchasePrice, setEditPurchasePrice] = useState<number | "">("");
  const [editMinimumOrderQuantity, setEditMinimumOrderQuantity] = useState<number>(1);
  const [editPreferred, setEditPreferred] = useState(false);

  // Contextual Stock Action Modal State
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [stockModalMode, setStockModalMode] = useState<StockModalMode>("ADD");
  const [stockModalVariantId, setStockModalVariantId] = useState("");
  const [stockModalLocationId, setStockModalLocationId] = useState("");
  const [stockModalDestLocationId, setStockModalDestLocationId] = useState("");
  const [stockModalQuantity, setStockModalQuantity] = useState("");
  const [stockModalReason, setStockModalReason] = useState("");
  const [stockModalReductionCategory, setStockModalReductionCategory] =
    useState<StockReductionCategory>("SALE");
  const [stockModalOpId, setStockModalOpId] = useState("");
  const [stockModalError, setStockModalError] = useState("");
  const [stockModalSuccess, setStockModalSuccess] = useState("");

  // Queries
  const { data: productData, isLoading, error } = useQuery({
    queryKey: queryKeys.product(productId),
    queryFn: () => productsApi.getProductById(productId),
  });
  const { data: brandsData } = useQuery({
    queryKey: queryKeys.brands,
    queryFn: () => productsApi.getBrands(),
  });
  const { data: categoriesData } = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => productsApi.getCategories(),
  });
  const { data: unitsData } = useQuery({
    queryKey: queryKeys.units,
    queryFn: () => productsApi.getUnits(),
  });
  const { data: suppliersData } = useQuery({
    queryKey: queryKeys.suppliers,
    queryFn: () => productsApi.getSuppliers(),
  });
  const { data: inventoryData, isLoading: isInventoryLoading } = useQuery({
    queryKey: [...queryKeys.inventoryLevels, { productId }],
    queryFn: () => getInventoryLevels({ productId }),
  });
  const { data: locationsData } = useQuery({
    queryKey: queryKeys.locations,
    queryFn: () => getLocations({ status: "ACTIVE", limit: 100 }),
  });
  const { data: fieldDefsData } = useQuery({
    queryKey: ["crm-field-definitions", "Product"],
    queryFn: () => crmFieldsApi.getFieldDefinitions("Product"),
  });

  const product = productData?.data;
  const brands: BrandItem[] = brandsData?.data || [];
  const categories: CategoryItem[] = categoriesData?.data || [];
  const units: UnitItem[] = unitsData?.data || [];
  const suppliers: SupplierItem[] = suppliersData?.data || [];
  const inventoryLevels: InventoryLevelItem[] = inventoryData?.data || [];
  const locations: LocationItem[] = locationsData?.data || [];
  const fieldDefinitions: CrmFieldDefinition[] = fieldDefsData?.data || [];

  const resetVariantForm = () => {
    setVariantName("");
    setVariantSku("");
    setVariantBarcode("");
    setVariantSellingPrice("");
    setVariantCostPrice("");
    setVariantUnitId("");
  };

  const resetSupplierLinkForm = () => {
    setSupplierId("");
    setSupplierSku("");
    setPurchasePrice("");
    setMinimumOrderQuantity(1);
    setPreferred(false);
  };

  const openStockModal = (
    mode: StockModalMode,
    level?: InventoryLevelItem,
    defaultVariantId?: string,
  ) => {
    setStockModalError("");
    setStockModalSuccess("");
    setStockModalQuantity("");
    setStockModalReason("");
    setStockModalMode(mode);
    setStockModalReductionCategory("SALE");

    const opId =
      "op_" +
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Date.now().toString());
    setStockModalOpId(opId);

    const vId =
      level?.inventoryItemId?.productVariantId?._id ||
      defaultVariantId ||
      product?.variants?.[0]?._id ||
      "";
    setStockModalVariantId(vId);

    const lId = level?.locationId?._id || locations[0]?._id || "";
    setStockModalLocationId(lId);

    if (mode === "TRANSFER") {
      const altLoc = locations.find((l) => l._id !== lId);
      setStockModalDestLocationId(altLoc?._id || "");
    } else {
      setStockModalDestLocationId("");
    }
    setIsStockModalOpen(true);
  };

  const stockMutation = useMutation({
    mutationFn: async () => {
      if (!stockModalVariantId) throw new Error("Please select a variant");
      if (!stockModalLocationId) throw new Error("Please select a location");
      const qty = Number(stockModalQuantity);
      if (isNaN(qty) || qty <= 0) throw new Error("Quantity must be greater than zero");

      if (stockModalMode === "TRANSFER") {
        if (!stockModalDestLocationId) throw new Error("Please select a destination location");
        if (stockModalDestLocationId === stockModalLocationId) {
          throw new Error("Destination location cannot be the same as source location");
        }
        return transferStock({
          inventoryItemId: stockModalVariantId,
          sourceLocationId: stockModalLocationId,
          destinationLocationId: stockModalDestLocationId,
          quantity: qty,
          reason: stockModalReason.trim() || undefined,
          operationId: stockModalOpId || undefined,
        });
      }
      if (stockModalMode === "ADD") {
        return adjustStock({
          locationId: stockModalLocationId,
          inventoryItemId: stockModalVariantId,
          type: "RECEIPT",
          quantity: qty,
          reason: stockModalReason.trim() || undefined,
          operationId: stockModalOpId || undefined,
        });
      }
      return adjustStock({
        locationId: stockModalLocationId,
        inventoryItemId: stockModalVariantId,
        type: stockModalReductionCategory,
        quantity: qty,
        reason: stockModalReason.trim() || undefined,
        operationId: stockModalOpId || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...queryKeys.inventoryLevels, { productId }] });
      queryClient.invalidateQueries({ queryKey: queryKeys.stockMovements });
      setStockModalSuccess("Stock updated successfully!");
      setTimeout(() => {
        setIsStockModalOpen(false);
        setStockModalSuccess("");
      }, 1200);
    },
    onError: (err) => setStockModalError(extractProductApiError(err, "Failed to update stock")),
  });

  const trackQuantityMutation = useMutation({
    mutationFn: ({ id, trackQuantity }: { id: string; trackQuantity: boolean }) =>
      updateInventoryItemPolicies(id, { trackQuantity }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.inventoryLevels });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => productsApi.updateProduct(productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      setIsEditing(false);
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to update product")),
  });

  const deleteMutation = useMutation({
    mutationFn: () => productsApi.deleteProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      router.push("/products");
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to archive product")),
  });

  const createVariantMutation = useMutation({
    mutationFn: (payload: any) => productsApi.createVariant(productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
      setShowAddVariant(false);
      resetVariantForm();
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to create variant")),
  });

  const updateVariantMutation = useMutation({
    mutationFn: ({ variantId, payload }: { variantId: string; payload: any }) =>
      productsApi.updateVariant(variantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
      setEditingVariant(null);
      resetVariantForm();
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to update variant")),
  });

  const archiveVariantMutation = useMutation({
    mutationFn: (variantId: string) => productsApi.deleteVariant(variantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to archive variant")),
  });

  const linkSupplierMutation = useMutation({
    mutationFn: ({ variantId, payload }: { variantId: string; payload: any }) =>
      productsApi.linkSupplierToVariant(variantId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
      setLinkingVariantId(null);
      resetSupplierLinkForm();
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to link supplier")),
  });

  const unlinkSupplierMutation = useMutation({
    mutationFn: (productSupplierId: string) => productsApi.unlinkSupplierFromVariant(productSupplierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
    },
    onError: (err) => setErrorMsg(extractProductApiError(err, "Failed to unlink supplier")),
  });

  const updateProductSupplierMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      productsApi.updateProductSupplier(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.product(productId) });
      setEditingProductSupplierId(null);
    },
    onError: (err) =>
      setErrorMsg(extractProductApiError(err, "Failed to update supplier relationship")),
  });

  const stockDialogRef = useDialogA11y({
    isOpen: isStockModalOpen,
    onClose: () => setIsStockModalOpen(false),
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showAddVariant) setShowAddVariant(false);
        if (editingVariant) setEditingVariant(null);
        if (linkingVariantId) setLinkingVariantId(null);
        if (editingProductSupplierId) setEditingProductSupplierId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAddVariant, editingVariant, linkingVariantId, editingProductSupplierId]);

  const startEdit = () => {
    if (!product) return;
    setName(product.name);
    setDescription(product.description || "");
    setStatus(product.status);
    setBrandId(product.brandId?._id || product.brandId || "");
    setCategoryId(product.categoryId?._id || product.categoryId || "");
    setDefaultUnitId(product.defaultUnitId?._id || product.defaultUnitId || "");
    setCustomFields(product.customFields ? { ...product.customFields } : {});
    setIsEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    updateMutation.mutate(
      buildProductUpdatePayload({
        name,
        description,
        status,
        brandId,
        categoryId,
        defaultUnitId,
        customFields,
      }),
    );
  };

  const handleCreateVariant = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!variantName.trim()) {
      setErrorMsg("Variant name is required");
      return;
    }
    if (variantSellingPrice === "") {
      setErrorMsg("Selling price is required");
      return;
    }
    createVariantMutation.mutate(
      buildVariantCreatePayload({
        variantName,
        variantSellingPrice,
        variantCostPrice,
        variantSku,
        variantBarcode,
        variantUnitId,
      }),
    );
  };

  const handleUpdateVariant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;
    setErrorMsg("");
    updateVariantMutation.mutate({
      variantId: editingVariant._id,
      payload: buildVariantUpdatePayload({
        variantName,
        variantSellingPrice,
        variantCostPrice,
        variantSku,
        variantBarcode,
        variantUnitId,
      }),
    });
  };

  const handleStartEditVariant = (variant: any) => {
    setEditingVariant(variant);
    setShowAddVariant(false);
    setVariantName(variant.name);
    setVariantSku(variant.sku || "");
    setVariantBarcode(variant.barcode || "");
    setVariantSellingPrice(variant.sellingPrice);
    setVariantCostPrice(variant.costPrice || "");
    setVariantUnitId(variant.unitId?._id || "");
  };

  const handleLinkSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingVariantId) return;
    setErrorMsg("");
    if (!supplierId) {
      setErrorMsg("Please select a supplier");
      return;
    }
    linkSupplierMutation.mutate({
      variantId: linkingVariantId,
      payload: buildSupplierRelationshipPayload({
        supplierId,
        supplierSku,
        purchasePrice,
        minimumOrderQuantity,
        preferred,
      }),
    });
  };

  const handleStartEditProductSupplier = (ps: any) => {
    setEditingProductSupplierId(ps._id);
    setEditSupplierSku(ps.supplierSku || "");
    setEditPurchasePrice(ps.purchasePrice != null ? ps.purchasePrice : "");
    setEditMinimumOrderQuantity(ps.minimumOrderQuantity || 1);
    setEditPreferred(Boolean(ps.preferred));
  };

  const handleSaveProductSupplier = (e: React.FormEvent, psId: string) => {
    e.preventDefault();
    setErrorMsg("");
    updateProductSupplierMutation.mutate({
      id: psId,
      payload: buildSupplierRelationshipPayload({
        supplierSku: editSupplierSku,
        purchasePrice: editPurchasePrice,
        minimumOrderQuantity: editMinimumOrderQuantity,
        preferred: editPreferred,
      }),
    });
  };

  return {
    currency,
    symbol,
    product,
    isLoading,
    error,
    brands,
    categories,
    units,
    suppliers,
    inventoryLevels,
    isInventoryLoading,
    locations,
    fieldDefinitions,
    isEditing,
    setIsEditing,
    name,
    setName,
    description,
    setDescription,
    status,
    setStatus,
    brandId,
    setBrandId,
    categoryId,
    setCategoryId,
    defaultUnitId,
    setDefaultUnitId,
    customFields,
    setCustomFields,
    errorMsg,
    setErrorMsg,
    showAddVariant,
    setShowAddVariant,
    editingVariant,
    setEditingVariant,
    variantName,
    setVariantName,
    variantSku,
    setVariantSku,
    variantBarcode,
    setVariantBarcode,
    variantSellingPrice,
    setVariantSellingPrice,
    variantCostPrice,
    setVariantCostPrice,
    variantUnitId,
    setVariantUnitId,
    linkingVariantId,
    setLinkingVariantId,
    supplierId,
    setSupplierId,
    supplierSku,
    setSupplierSku,
    purchasePrice,
    setPurchasePrice,
    minimumOrderQuantity,
    setMinimumOrderQuantity,
    preferred,
    setPreferred,
    editingProductSupplierId,
    setEditingProductSupplierId,
    editSupplierSku,
    setEditSupplierSku,
    editPurchasePrice,
    setEditPurchasePrice,
    editMinimumOrderQuantity,
    setEditMinimumOrderQuantity,
    editPreferred,
    setEditPreferred,
    isStockModalOpen,
    setIsStockModalOpen,
    stockModalMode,
    stockModalVariantId,
    setStockModalVariantId,
    stockModalLocationId,
    setStockModalLocationId,
    stockModalDestLocationId,
    setStockModalDestLocationId,
    stockModalQuantity,
    setStockModalQuantity,
    stockModalReason,
    setStockModalReason,
    stockModalReductionCategory,
    setStockModalReductionCategory,
    stockModalError,
    stockModalSuccess,
    stockDialogRef,
    startEdit,
    handleSave,
    resetVariantForm,
    resetSupplierLinkForm,
    handleCreateVariant,
    handleUpdateVariant,
    handleStartEditVariant,
    handleLinkSupplier,
    handleStartEditProductSupplier,
    handleSaveProductSupplier,
    openStockModal,
    stockMutation,
    trackQuantityMutation,
    updateMutation,
    deleteMutation,
    createVariantMutation,
    updateVariantMutation,
    archiveVariantMutation,
    linkSupplierMutation,
    unlinkSupplierMutation,
    updateProductSupplierMutation,
  };
}
