import { useState, useCallback } from "react";
import { 
  Bank, 
  DLLCoefficient, 
  BillingType, 
  DEFAULT_DLL_BANK,
  generateBankId 
} from "@/components/contratti/types/banking";
import { toast } from "sonner";

const STORAGE_KEY = "epp_banks";

const loadBanks = (): Bank[] => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      return [{ ...DEFAULT_DLL_BANK }];
    }
  }
  return [{ ...DEFAULT_DLL_BANK }];
};

export function useBanks() {
  const [banks, setBanks] = useState<Bank[]>(loadBanks);
  const [selectedBankId, setSelectedBankId] = useState<string>(() => {
    const saved = localStorage.getItem("epp_selected_bank");
    return saved || "dll";
  });

  const selectedBank = banks.find(b => b.id === selectedBankId) || banks[0];

  const saveBanks = useCallback((newBanks: Bank[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newBanks));
    setBanks(newBanks);
  }, []);

  const selectBank = useCallback((bankId: string) => {
    setSelectedBankId(bankId);
    localStorage.setItem("epp_selected_bank", bankId);
  }, []);

  const addBank = useCallback((bank: Omit<Bank, "id">) => {
    const newBank: Bank = {
      ...bank,
      id: generateBankId(),
      isDefault: false
    };
    const newBanks = [...banks, newBank];
    saveBanks(newBanks);
    toast.success(`Banca "${bank.name}" aggiunta con successo`);
    return newBank.id;
  }, [banks, saveBanks]);

  const updateBank = useCallback((bankId: string, updates: Partial<Bank>) => {
    const newBanks = banks.map(b => 
      b.id === bankId ? { ...b, ...updates } : b
    );
    saveBanks(newBanks);
  }, [banks, saveBanks]);

  const deleteBank = useCallback((bankId: string) => {
    const bank = banks.find(b => b.id === bankId);
    if (bank?.isDefault) {
      toast.error("Non puoi eliminare la banca predefinita");
      return;
    }
    const newBanks = banks.filter(b => b.id !== bankId);
    saveBanks(newBanks);
    if (selectedBankId === bankId) {
      selectBank(newBanks[0]?.id || "dll");
    }
    toast.success("Banca eliminata");
  }, [banks, saveBanks, selectedBankId, selectBank]);

  const duplicateBank = useCallback((bankId: string, newName: string) => {
    const bank = banks.find(b => b.id === bankId);
    if (!bank) return null;

    const newBank: Bank = {
      ...bank,
      id: generateBankId(),
      name: newName,
      shortName: newName.substring(0, 3).toUpperCase(),
      isDefault: false
    };
    const newBanks = [...banks, newBank];
    saveBanks(newBanks);
    toast.success(`Banca "${newName}" creata come copia di "${bank.name}"`);
    return newBank.id;
  }, [banks, saveBanks]);

  const updateBankCoefficients = useCallback((
    bankId: string,
    billingType: BillingType,
    coefficients: DLLCoefficient[]
  ) => {
    const key = billingType === "mensile" ? "coefficientsMonthly" : "coefficientsQuarterly";
    updateBank(bankId, { [key]: coefficients });
  }, [updateBank]);

  const updateBankFees = useCallback((
    bankId: string,
    fees: Bank["fees"]
  ) => {
    updateBank(bankId, { fees });
  }, [updateBank]);

  const resetBank = useCallback((bankId: string) => {
    const bank = banks.find(b => b.id === bankId);
    if (bank?.isDefault) {
      // Reset DLL to default values
      updateBank(bankId, {
        coefficientsMonthly: [...DEFAULT_DLL_BANK.coefficientsMonthly],
        coefficientsQuarterly: [...DEFAULT_DLL_BANK.coefficientsQuarterly],
        fees: { ...DEFAULT_DLL_BANK.fees }
      });
      toast.success("Coefficienti DLL ripristinati ai valori standard");
    }
  }, [banks, updateBank]);

  const resetAllBanks = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem("epp_selected_bank");
    setBanks([{ ...DEFAULT_DLL_BANK }]);
    setSelectedBankId("dll");
    toast.success("Tutte le banche ripristinate ai valori predefiniti");
  }, []);

  return {
    banks,
    selectedBank,
    selectedBankId,
    selectBank,
    addBank,
    updateBank,
    deleteBank,
    duplicateBank,
    updateBankCoefficients,
    updateBankFees,
    resetBank,
    resetAllBanks,
    saveBanks
  };
}
