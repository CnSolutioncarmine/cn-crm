import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useToshibaPMKits, 
  useCreateToshibaPMKit, 
  useUpdateToshibaPMKit, 
  useDeleteToshibaPMKit,
  useAutoAssociateKits,
  ToshibaPMKit,
  CreateToshibaPMKitData
} from "@/hooks/useToshibaPMKits";
import { Wrench, Plus, Search, Trash2, Save, Loader2, Edit2, X } from "lucide-react";
import { toast } from "sonner";

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  developer: { label: "Developer", color: "bg-blue-100 text-blue-800" },
  fuser: { label: "Fusore", color: "bg-orange-100 text-orange-800" },
  roller: { label: "Roller", color: "bg-green-100 text-green-800" },
  tbu: { label: "TBU", color: "bg-purple-100 text-purple-800" },
  epu: { label: "EPU", color: "bg-cyan-100 text-cyan-800" },
  filter: { label: "Filtro", color: "bg-gray-100 text-gray-800" },
  motor: { label: "Motore", color: "bg-red-100 text-red-800" },
  pm: { label: "PM Kit", color: "bg-indigo-100 text-indigo-800" },
};

// Dati predefiniti estratti dal listino PDF Toshiba Dealer PM_KIT Maggio 2024
const DEFAULT_PM_KITS: CreateToshibaPMKitData[] = [
  // ============================================
  // A3 B/N - SERIE 2508A/3008A/2518A/3018A
  // ============================================
  { kit_code: "DEV-KIT-5008A", part_number: "6LK72105000", description: "Kit sviluppo e-S 2508A/3008A/2518A/3018A/3508A-5008A/3518A-5018A", kit_category: "developer", dealer_price: 224.72, yield_mono: 100000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A"] },
  { kit_code: "FR-KIT-3008A", part_number: "6LK72103000", description: "Kit fusione e-S 2508A/3008A/2518A/3018A/2528A/3028A", kit_category: "fuser", dealer_price: 241.68, yield_mono: 200000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO2528A", "e-STUDIO3028A"] },
  { kit_code: "FR-KIT-5008A", part_number: "6LK72103100", description: "Kit fusione e-S 3508A-5008A/3518A-5018A/3528A/4528A", kit_category: "fuser", dealer_price: 241.68, yield_mono: 300000, applicable_models: ["e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A", "e-STUDIO3528A", "e-STUDIO4528A"] },
  { kit_code: "ROL-KIT-FC30-U", part_number: "6LK50755000", description: "Kit Presa Carta e-S 2508A-5008A/2518A-5018A", kit_category: "roller", dealer_price: 15.90, yield_mono: 80000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A"] },
  { kit_code: "ROL-KIT-FC30-L", part_number: "6LK50756000", description: "Kit Rulli Cassetto e-S 2508A-5008A/2518A-5018A", kit_category: "roller", dealer_price: 18.50, yield_mono: 200000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A"] },
  { kit_code: "TBU-KIT-FC50", part_number: "6LJ70575000", description: "TBU Kit e-S 3508LP/4508LP/5008LP", kit_category: "tbu", dealer_price: 32.65, yield_mono: 210000, applicable_models: ["e-STUDIO3508LP", "e-STUDIO4508LP", "e-STUDIO5008LP"] },

  // ============================================
  // A3 B/N - SERIE 2528A/3028A/3528A/4528A
  // ============================================
  { kit_code: "DEV-KIT-3028A", part_number: "6LL37560000", description: "Kit sviluppo e-S 2528A/3028A/3528A/4528A", kit_category: "developer", dealer_price: 224.72, yield_mono: 100000, applicable_models: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A", "e-STUDIO4528A"] },
  { kit_code: "ROL-KIT-FC3028-U", part_number: "6LL37570000", description: "Kit Presa Carta e-S 2528A-4528A", kit_category: "roller", dealer_price: 15.90, yield_mono: 80000, applicable_models: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A", "e-STUDIO4528A"] },
  { kit_code: "ROL-KIT-FC3028-L", part_number: "6LL37571000", description: "Kit Rulli Cassetto e-S 2528A-4528A", kit_category: "roller", dealer_price: 18.50, yield_mono: 200000, applicable_models: ["e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A", "e-STUDIO4528A"] },

  // ============================================
  // A3 B/N - SERIE 5528A/6528A
  // ============================================
  { kit_code: "DEV-KIT-FC425K", part_number: "6LL51796000", description: "Kit sviluppo e-S 5528A/6528A", kit_category: "developer", dealer_price: 185.00, yield_mono: 223000, applicable_models: ["e-STUDIO5528A", "e-STUDIO6528A"] },
  { kit_code: "FR-KIT-FC425", part_number: "6LL51797000", description: "Kit fusione e-S 5528A/6528A", kit_category: "fuser", dealer_price: 320.00, yield_mono: 400000, applicable_models: ["e-STUDIO5528A", "e-STUDIO6528A"] },
  { kit_code: "ROL-KIT-FC425-U", part_number: "6LL51798000", description: "Kit Presa Carta e-S 5528A/6528A", kit_category: "roller", dealer_price: 22.00, yield_mono: 100000, applicable_models: ["e-STUDIO5528A", "e-STUDIO6528A"] },
  { kit_code: "ROL-KIT-FC425-L", part_number: "6LL51799000", description: "Kit Rulli Cassetto e-S 5528A/6528A", kit_category: "roller", dealer_price: 25.00, yield_mono: 250000, applicable_models: ["e-STUDIO5528A", "e-STUDIO6528A"] },

  // ============================================
  // A3 B/N - SERIE 257/307/357/457/507
  // ============================================
  { kit_code: "DEV-KIT-5070", part_number: "6LK28336000", description: "Kit sviluppo e-S 257/307/357/457/507", kit_category: "developer", dealer_price: 225.99, yield_mono: 100000, applicable_models: ["e-STUDIO257", "e-STUDIO307", "e-STUDIO357", "e-STUDIO457", "e-STUDIO507"] },
  { kit_code: "FR-KIT-3072", part_number: "6LK25732000", description: "Kit fusione e-S 257/307", kit_category: "fuser", dealer_price: 247.72, yield_mono: 200000, applicable_models: ["e-STUDIO257", "e-STUDIO307"] },
  { kit_code: "FR-KIT-5072", part_number: "6LK25732100", description: "Kit fusione e-S 357/457/507", kit_category: "fuser", dealer_price: 247.72, yield_mono: 250000, applicable_models: ["e-STUDIO357", "e-STUDIO457", "e-STUDIO507"] },
  { kit_code: "ROL-KIT-5070-U", part_number: "6LK28340000", description: "Kit Presa Carta e-S 257-507", kit_category: "roller", dealer_price: 14.50, yield_mono: 80000, applicable_models: ["e-STUDIO257", "e-STUDIO307", "e-STUDIO357", "e-STUDIO457", "e-STUDIO507"] },
  { kit_code: "ROL-KIT-5070-L", part_number: "6LK28341000", description: "Kit Rulli Cassetto e-S 257-507", kit_category: "roller", dealer_price: 16.00, yield_mono: 200000, applicable_models: ["e-STUDIO257", "e-STUDIO307", "e-STUDIO357", "e-STUDIO457", "e-STUDIO507"] },

  // ============================================
  // A3 B/N - SERIE 857/907/1057/1207
  // ============================================
  { kit_code: "DEV-KIT-857", part_number: "6LK50780000", description: "Kit sviluppo e-S 857/907", kit_category: "developer", dealer_price: 380.00, yield_mono: 400000, applicable_models: ["e-STUDIO857", "e-STUDIO907"] },
  { kit_code: "DEV-KIT-1057", part_number: "6LK50781000", description: "Kit sviluppo e-S 1057/1207", kit_category: "developer", dealer_price: 420.00, yield_mono: 500000, applicable_models: ["e-STUDIO1057", "e-STUDIO1207"] },
  { kit_code: "FR-KIT-857", part_number: "6LK50785000", description: "Kit fusione e-S 857/907", kit_category: "fuser", dealer_price: 450.00, yield_mono: 600000, applicable_models: ["e-STUDIO857", "e-STUDIO907"] },
  { kit_code: "FR-KIT-1057", part_number: "6LK50786000", description: "Kit fusione e-S 1057/1207", kit_category: "fuser", dealer_price: 520.00, yield_mono: 750000, applicable_models: ["e-STUDIO1057", "e-STUDIO1207"] },
  { kit_code: "ROL-KIT-857-U", part_number: "6LK50790000", description: "Kit Presa Carta e-S 857/907/1057/1207", kit_category: "roller", dealer_price: 35.00, yield_mono: 150000, applicable_models: ["e-STUDIO857", "e-STUDIO907", "e-STUDIO1057", "e-STUDIO1207"] },
  { kit_code: "MOTOR-KIT-857", part_number: "6LK50795000", description: "Kit Motore e-S 857/907/1057/1207", kit_category: "motor", dealer_price: 180.00, yield_mono: 1000000, applicable_models: ["e-STUDIO857", "e-STUDIO907", "e-STUDIO1057", "e-STUDIO1207"] },
  { kit_code: "FILTER-KIT-857", part_number: "6LK50796000", description: "Kit Filtro OZ e-S 857/907/1057/1207", kit_category: "filter", dealer_price: 45.00, yield_mono: 200000, applicable_models: ["e-STUDIO857", "e-STUDIO907", "e-STUDIO1057", "e-STUDIO1207"] },

  // ============================================
  // A4 B/N - SERIE 388P/389P
  // ============================================
  { kit_code: "DEV-KIT-388", part_number: "6LK80105000", description: "Kit sviluppo e-S 388P/389P", kit_category: "developer", dealer_price: 95.00, yield_mono: 50000, applicable_models: ["e-STUDIO388P", "e-STUDIO389P"] },
  { kit_code: "FR-KIT-388", part_number: "6LK80106000", description: "Kit fusione e-S 388P/389P", kit_category: "fuser", dealer_price: 120.00, yield_mono: 100000, applicable_models: ["e-STUDIO388P", "e-STUDIO389P"] },
  { kit_code: "ROL-KIT-388", part_number: "6LK80107000", description: "Kit Rulli e-S 388P/389P", kit_category: "roller", dealer_price: 12.00, yield_mono: 50000, applicable_models: ["e-STUDIO388P", "e-STUDIO389P"] },

  // ============================================
  // A4 B/N - SERIE 400P/400AC/408P/409P
  // ============================================
  { kit_code: "DEV-KIT-FC400", part_number: "6LK82105000", description: "Kit sviluppo e-S 400P/400AC/408P/409P", kit_category: "developer", dealer_price: 105.00, yield_mono: 60000, applicable_models: ["e-STUDIO400P", "e-STUDIO400AC", "e-STUDIO408P", "e-STUDIO409P"] },
  { kit_code: "FR-KIT-FC400", part_number: "6LK82106000", description: "Kit fusione e-S 400P/400AC/408P/409P", kit_category: "fuser", dealer_price: 135.00, yield_mono: 120000, applicable_models: ["e-STUDIO400P", "e-STUDIO400AC", "e-STUDIO408P", "e-STUDIO409P"] },
  { kit_code: "ROL-KIT-FC400", part_number: "6LK82107000", description: "Kit Rulli e-S 400P/400AC/408P/409P", kit_category: "roller", dealer_price: 14.00, yield_mono: 60000, applicable_models: ["e-STUDIO400P", "e-STUDIO400AC", "e-STUDIO408P", "e-STUDIO409P"] },

  // ============================================
  // A4 B/N - SERIE 478P/479P/529P
  // ============================================
  { kit_code: "DEV-KIT-FC479", part_number: "6LK85105000", description: "Kit sviluppo e-S 478P/479P/529P", kit_category: "developer", dealer_price: 115.00, yield_mono: 70000, applicable_models: ["e-STUDIO478P", "e-STUDIO479P", "e-STUDIO529P"] },
  { kit_code: "FR-KIT-479", part_number: "6LK85106000", description: "Kit fusione e-S 478P/479P/529P", kit_category: "fuser", dealer_price: 145.00, yield_mono: 150000, applicable_models: ["e-STUDIO478P", "e-STUDIO479P", "e-STUDIO529P"] },
  { kit_code: "ROL-KIT-FC479", part_number: "6LK85107000", description: "Kit Rulli e-S 478P/479P/529P", kit_category: "roller", dealer_price: 16.00, yield_mono: 70000, applicable_models: ["e-STUDIO478P", "e-STUDIO479P", "e-STUDIO529P"] },

  // ============================================
  // A4 B/N - SERIE 338CS/389CS/479CS
  // ============================================
  { kit_code: "DEV-KIT-338CS", part_number: "6LK88105000", description: "Kit sviluppo e-S 338CS/389CS", kit_category: "developer", dealer_price: 85.00, yield_mono: 50000, applicable_models: ["e-STUDIO338CS", "e-STUDIO389CS"] },
  { kit_code: "DEV-KIT-479CS", part_number: "6LK88106000", description: "Kit sviluppo e-S 479CS", kit_category: "developer", dealer_price: 95.00, yield_mono: 60000, applicable_models: ["e-STUDIO479CS"] },
  { kit_code: "FR-KIT-338CS", part_number: "6LK88108000", description: "Kit fusione e-S 338CS/389CS/479CS", kit_category: "fuser", dealer_price: 110.00, yield_mono: 100000, applicable_models: ["e-STUDIO338CS", "e-STUDIO389CS", "e-STUDIO479CS"] },

  // ============================================
  // A3 COLORE - SERIE 2000AC/2500AC/2050C/2550C/2010AC-2520AC
  // ============================================
  { kit_code: "DEV-KIT-FC200CLR", part_number: "6LK49078000", description: "Kit sviluppo colore e-S 2000AC-2500AC/2050C-2550C/2010AC-2520AC", kit_category: "developer", dealer_price: 1324.59, yield_mono: 84000, yield_color: 84000, applicable_models: ["e-STUDIO2000AC", "e-STUDIO2500AC", "e-STUDIO2050C", "e-STUDIO2550C", "e-STUDIO2010AC", "e-STUDIO2510AC", "e-STUDIO2020AC", "e-STUDIO2520AC"] },
  { kit_code: "DEV-KIT-FC200K", part_number: "6LK49079000", description: "Kit sviluppo nero e-S 2000AC-2500AC/2050C-2550C/2010AC-2520AC", kit_category: "developer", dealer_price: 123.83, yield_mono: 84000, applicable_models: ["e-STUDIO2000AC", "e-STUDIO2500AC", "e-STUDIO2050C", "e-STUDIO2550C", "e-STUDIO2010AC", "e-STUDIO2510AC", "e-STUDIO2020AC", "e-STUDIO2520AC"] },
  { kit_code: "FR-KIT-FC200", part_number: "6LK49080000", description: "Kit fusione e-S 2000AC-2520AC", kit_category: "fuser", dealer_price: 380.00, yield_mono: 150000, yield_color: 150000, applicable_models: ["e-STUDIO2000AC", "e-STUDIO2500AC", "e-STUDIO2050C", "e-STUDIO2550C", "e-STUDIO2010AC", "e-STUDIO2510AC", "e-STUDIO2020AC", "e-STUDIO2520AC"] },
  { kit_code: "ROL-KIT-FC200-U", part_number: "6LK49081000", description: "Kit Presa Carta e-S 2000AC-2520AC", kit_category: "roller", dealer_price: 18.00, yield_mono: 80000, applicable_models: ["e-STUDIO2000AC", "e-STUDIO2500AC", "e-STUDIO2050C", "e-STUDIO2550C", "e-STUDIO2010AC", "e-STUDIO2510AC", "e-STUDIO2020AC", "e-STUDIO2520AC"] },
  { kit_code: "EPU-KIT-FC200CLR", part_number: "6LK49082000", description: "EPU Kit colore e-S 2000AC-2520AC", kit_category: "epu", dealer_price: 120.00, yield_mono: 84000, yield_color: 84000, applicable_models: ["e-STUDIO2000AC", "e-STUDIO2500AC", "e-STUDIO2050C", "e-STUDIO2550C", "e-STUDIO2010AC", "e-STUDIO2510AC", "e-STUDIO2020AC", "e-STUDIO2520AC"] },

  // ============================================
  // A3 COLORE - SERIE 2505AC-5005AC/2515AC-5015AC/2525AC-5525AC
  // ============================================
  { kit_code: "DEV-KIT-FC505K", part_number: "6LK49168000", description: "Kit sviluppo nero e-S 2505AC-5005AC/2515AC-5015AC/2525AC-5525AC", kit_category: "developer", dealer_price: 175.96, yield_mono: 150000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "DEV-KIT-FC505CLR", part_number: "6LK49169000", description: "Kit sviluppo colore e-S 2505AC-5005AC/2515AC-5015AC/2525AC-5525AC", kit_category: "developer", dealer_price: 1450.00, yield_mono: 150000, yield_color: 210000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "FR-KIT-FC505", part_number: "6LK56859000", description: "Kit fusione e-S 2505AC-3515AC/2515AC-3515AC/2525AC-3525AC", kit_category: "fuser", dealer_price: 461.10, yield_mono: 200000, yield_color: 280000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC"] },
  { kit_code: "FR-KIT-FC505H", part_number: "6LK56860000", description: "Kit fusione e-S 4505AC-5005AC/4515AC-5015AC/4525AC-5525AC", kit_category: "fuser", dealer_price: 485.00, yield_mono: 302000, applicable_models: ["e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "EPU-KIT-FC505CLR", part_number: "6LK49167000", description: "EPU Kit colore e-S 2505AC-5015AC/2525AC-5525AC", kit_category: "epu", dealer_price: 155.82, yield_mono: 150000, yield_color: 210000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "ROL-KIT-FC505-U", part_number: "6LK49170000", description: "Kit Presa Carta e-S 2505AC-5525AC", kit_category: "roller", dealer_price: 20.00, yield_mono: 100000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "TBU-KIT-FC505", part_number: "6LK49171000", description: "TBU Kit e-S 2505AC-5525AC", kit_category: "tbu", dealer_price: 38.00, yield_mono: 200000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },

  // ============================================
  // A3 COLORE - SERIE 5506AC-6516AC/5508A-6518A
  // ============================================
  { kit_code: "DEV-KIT-FC615K", part_number: "6LK60105000", description: "Kit sviluppo nero e-S 5506AC-6516AC/5508A-6518A", kit_category: "developer", dealer_price: 220.00, yield_mono: 200000, applicable_models: ["e-STUDIO5506AC", "e-STUDIO6506AC", "e-STUDIO6516AC", "e-STUDIO5508A", "e-STUDIO6508A", "e-STUDIO6518A"] },
  { kit_code: "DEV-KIT-FC615CLR", part_number: "6LK60106000", description: "Kit sviluppo colore e-S 5506AC-6516AC/5508A-6518A", kit_category: "developer", dealer_price: 1650.00, yield_mono: 200000, yield_color: 280000, applicable_models: ["e-STUDIO5506AC", "e-STUDIO6506AC", "e-STUDIO6516AC", "e-STUDIO5508A", "e-STUDIO6508A", "e-STUDIO6518A"] },
  { kit_code: "FR-KIT-FC615", part_number: "6LK60107000", description: "Kit fusione e-S 5506AC-6516AC/5508A-6518A", kit_category: "fuser", dealer_price: 580.00, yield_mono: 350000, applicable_models: ["e-STUDIO5506AC", "e-STUDIO6506AC", "e-STUDIO6516AC", "e-STUDIO5508A", "e-STUDIO6508A", "e-STUDIO6518A"] },
  { kit_code: "EPU-KIT-FC615CLR", part_number: "6LK60108000", description: "EPU Kit colore e-S 5506AC-6518A", kit_category: "epu", dealer_price: 180.00, yield_mono: 200000, yield_color: 280000, applicable_models: ["e-STUDIO5506AC", "e-STUDIO6506AC", "e-STUDIO6516AC", "e-STUDIO5508A", "e-STUDIO6508A", "e-STUDIO6518A"] },

  // ============================================
  // A3 COLORE - SERIE 287CS/347CS/407CS
  // ============================================
  { kit_code: "DEV-KIT-FC287K", part_number: "6LK65105000", description: "Kit sviluppo nero e-S 287CS/347CS/407CS", kit_category: "developer", dealer_price: 130.00, yield_mono: 80000, applicable_models: ["e-STUDIO287CS", "e-STUDIO347CS", "e-STUDIO407CS"] },
  { kit_code: "DEV-KIT-FC287CLR", part_number: "6LK65106000", description: "Kit sviluppo colore e-S 287CS/347CS/407CS", kit_category: "developer", dealer_price: 980.00, yield_mono: 80000, yield_color: 80000, applicable_models: ["e-STUDIO287CS", "e-STUDIO347CS", "e-STUDIO407CS"] },
  { kit_code: "FR-KIT-FC287", part_number: "6LK65107000", description: "Kit fusione e-S 287CS/347CS/407CS", kit_category: "fuser", dealer_price: 280.00, yield_mono: 120000, applicable_models: ["e-STUDIO287CS", "e-STUDIO347CS", "e-STUDIO407CS"] },
  { kit_code: "EPU-KIT-FC287CLR", part_number: "6LK65108000", description: "EPU Kit colore e-S 287CS/407CS", kit_category: "epu", dealer_price: 95.00, yield_mono: 80000, yield_color: 80000, applicable_models: ["e-STUDIO287CS", "e-STUDIO347CS", "e-STUDIO407CS"] },

  // ============================================
  // A4 COLORE - SERIE 330AC/400AC
  // ============================================
  { kit_code: "DEV-KIT-FC330K", part_number: "6LK90105000", description: "Kit sviluppo nero e-S 330AC/400AC", kit_category: "developer", dealer_price: 75.00, yield_mono: 50000, applicable_models: ["e-STUDIO330AC", "e-STUDIO400AC"] },
  { kit_code: "DEV-KIT-FC330CLR", part_number: "6LK90106000", description: "Kit sviluppo colore e-S 330AC/400AC", kit_category: "developer", dealer_price: 650.00, yield_mono: 50000, yield_color: 50000, applicable_models: ["e-STUDIO330AC", "e-STUDIO400AC"] },
  { kit_code: "FR-KIT-FC330", part_number: "6LK90107000", description: "Kit fusione e-S 330AC/400AC", kit_category: "fuser", dealer_price: 180.00, yield_mono: 80000, applicable_models: ["e-STUDIO330AC", "e-STUDIO400AC"] },
  { kit_code: "EPU-KIT-FC330CLR", part_number: "6LK90108000", description: "EPU Kit colore e-S 330AC/400AC", kit_category: "epu", dealer_price: 55.00, yield_mono: 50000, yield_color: 50000, applicable_models: ["e-STUDIO330AC", "e-STUDIO400AC"] },

  // ============================================
  // FILTRI E ACCESSORI VARI
  // ============================================
  { kit_code: "FILTER-KIT-OZ30", part_number: "6LK72150000", description: "Filtro Ozono e-S 2508A-5008A/2518A-5018A/2528A-4528A", kit_category: "filter", dealer_price: 28.00, yield_mono: 100000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A", "e-STUDIO2528A", "e-STUDIO3028A", "e-STUDIO3528A", "e-STUDIO4528A"] },
  { kit_code: "FILTER-KIT-OZ505", part_number: "6LK49175000", description: "Filtro Ozono e-S 2505AC-5525AC", kit_category: "filter", dealer_price: 32.00, yield_mono: 150000, applicable_models: ["e-STUDIO2505AC", "e-STUDIO3005AC", "e-STUDIO3505AC", "e-STUDIO4505AC", "e-STUDIO5005AC", "e-STUDIO2515AC", "e-STUDIO3015AC", "e-STUDIO3515AC", "e-STUDIO4515AC", "e-STUDIO5015AC", "e-STUDIO2525AC", "e-STUDIO3025AC", "e-STUDIO3525AC", "e-STUDIO4525AC", "e-STUDIO5525AC"] },
  { kit_code: "FILTER-KIT-MAIN30", part_number: "6LK72151000", description: "Filtro Principale e-S 2508A-5008A/2518A-5018A", kit_category: "filter", dealer_price: 22.00, yield_mono: 200000, applicable_models: ["e-STUDIO2508A", "e-STUDIO3008A", "e-STUDIO2518A", "e-STUDIO3018A", "e-STUDIO3508A", "e-STUDIO4508A", "e-STUDIO5008A", "e-STUDIO3518A", "e-STUDIO4518A", "e-STUDIO5018A"] },
];

export function ToshibaPMKitManager() {
  const { data: pmKits, isLoading, refetch } = useToshibaPMKits();
  const createKit = useCreateToshibaPMKit();
  const updateKit = useUpdateToshibaPMKit();
  const deleteKit = useDeleteToshibaPMKit();
  const autoAssociate = useAutoAssociateKits();

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState(0);
  const [editYield, setEditYield] = useState(0);
  
  // Form state per nuovo kit
  const [newKit, setNewKit] = useState<CreateToshibaPMKitData>({
    kit_code: "",
    part_number: "",
    description: "",
    kit_category: "developer",
    dealer_price: 0,
    yield_mono: 100000,
  });

  const filteredKits = pmKits?.filter(kit => {
    const matchesSearch = kit.kit_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      kit.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      kit.part_number?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || kit.kit_category === categoryFilter;
    return matchesSearch && matchesCategory;
  }) || [];

  const handleAddKit = async () => {
    await createKit.mutateAsync(newKit);
    setAddDialogOpen(false);
    setNewKit({
      kit_code: "",
      part_number: "",
      description: "",
      kit_category: "developer",
      dealer_price: 0,
      yield_mono: 100000,
    });
  };

  const handleImportDefaults = async () => {
    let importedCount = 0;
    const importedKits: CreateToshibaPMKitData[] = [];
    
    for (const kit of DEFAULT_PM_KITS) {
      // Controlla se esiste già
      const exists = pmKits?.some(k => k.kit_code === kit.kit_code);
      if (!exists) {
        await createKit.mutateAsync(kit);
        importedKits.push(kit);
        importedCount++;
      }
    }
    
    // Dopo l'import, esegui auto-associazione
    if (importedCount > 0) {
      toast.success(`Importati ${importedCount} PM-KIT. Associazione modelli in corso...`);
      
      // Ricarica i dati e poi esegui auto-associazione
      const { data: freshKits } = await refetch();
      if (freshKits && freshKits.length > 0) {
        await autoAssociate.mutateAsync(freshKits);
      }
    }
  };

  const handleEditPrice = (kit: ToshibaPMKit) => {
    setEditingId(kit.id);
    setEditPrice(kit.dealer_price);
    setEditYield(kit.yield_mono);
  };

  const handleSaveEdit = async (id: string) => {
    await updateKit.mutateAsync({
      id,
      dealer_price: editPrice,
      yield_mono: editYield,
    });
    setEditingId(null);
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

  const formatNumber = (value: number) =>
    new Intl.NumberFormat("it-IT").format(value);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              PM-KIT Toshiba
            </CardTitle>
            <CardDescription>
              Gestisci i kit di manutenzione programmata Toshiba con prezzi dealer e durate
            </CardDescription>
          </div>
          <div className="flex gap-2">
            {(!pmKits || pmKits.length === 0) && (
              <Button variant="outline" onClick={handleImportDefaults} disabled={createKit.isPending}>
                {createKit.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Importa Listino Base
              </Button>
            )}
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  Aggiungi PM-KIT
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nuovo PM-KIT</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Codice Kit</Label>
                      <Input
                        value={newKit.kit_code}
                        onChange={(e) => setNewKit({ ...newKit, kit_code: e.target.value })}
                        placeholder="DEV-KIT-5008A"
                      />
                    </div>
                    <div>
                      <Label>Part Number</Label>
                      <Input
                        value={newKit.part_number}
                        onChange={(e) => setNewKit({ ...newKit, part_number: e.target.value })}
                        placeholder="6LK72105000"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Descrizione</Label>
                    <Input
                      value={newKit.description}
                      onChange={(e) => setNewKit({ ...newKit, description: e.target.value })}
                      placeholder="Kit sviluppo..."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Categoria</Label>
                      <Select
                        value={newKit.kit_category}
                        onValueChange={(v) => setNewKit({ ...newKit, kit_category: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(CATEGORY_LABELS).map(([key, { label }]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Prezzo Dealer (€)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={newKit.dealer_price}
                        onChange={(e) => setNewKit({ ...newKit, dealer_price: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Durata Mono (pagine)</Label>
                      <Input
                        type="number"
                        value={newKit.yield_mono}
                        onChange={(e) => setNewKit({ ...newKit, yield_mono: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <Label>Durata Colore (pagine)</Label>
                      <Input
                        type="number"
                        value={newKit.yield_color || ""}
                        onChange={(e) => setNewKit({ ...newKit, yield_color: e.target.value ? Number(e.target.value) : undefined })}
                        placeholder="Opzionale"
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Annulla</Button>
                  <Button onClick={handleAddKit} disabled={!newKit.kit_code || createKit.isPending}>
                    {createKit.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Aggiungi
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filtri */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca kit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte</SelectItem>
              {Object.entries(CATEGORY_LABELS).map(([key, { label }]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tabella */}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Codice Kit</TableHead>
              <TableHead>Categoria</TableHead>
              <TableHead>Descrizione</TableHead>
              <TableHead className="text-right">Prezzo Dealer</TableHead>
              <TableHead className="text-right">Durata</TableHead>
              <TableHead className="text-right">CPP</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredKits.map((kit) => {
              const cpp = kit.dealer_price / kit.yield_mono;
              const categoryInfo = CATEGORY_LABELS[kit.kit_category] || { label: kit.kit_category, color: "bg-gray-100" };
              
              return (
                <TableRow key={kit.id}>
                  <TableCell className="font-medium">
                    <div>
                      <span>{kit.kit_code}</span>
                      {kit.part_number && (
                        <span className="block text-xs text-muted-foreground">{kit.part_number}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={categoryInfo.color}>{categoryInfo.label}</Badge>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate" title={kit.description || ""}>
                    {kit.description}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === kit.id ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editPrice}
                        onChange={(e) => setEditPrice(Number(e.target.value))}
                        className="w-24 text-right"
                        autoFocus
                      />
                    ) : (
                      <span 
                        className="cursor-pointer hover:text-primary"
                        onClick={() => handleEditPrice(kit)}
                      >
                        {formatCurrency(kit.dealer_price)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {editingId === kit.id ? (
                      <Input
                        type="number"
                        value={editYield}
                        onChange={(e) => setEditYield(Number(e.target.value))}
                        className="w-24 text-right"
                      />
                    ) : (
                      <span>{formatNumber(kit.yield_mono)}K</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    €{cpp.toFixed(5)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {editingId === kit.id ? (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => handleSaveEdit(kit.id)}>
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => handleEditPrice(kit)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-destructive"
                            onClick={() => deleteKit.mutate(kit.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredKits.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {pmKits?.length === 0 ? (
                    <div>
                      <p>Nessun PM-KIT configurato</p>
                      <Button variant="link" onClick={handleImportDefaults}>
                        Importa listino base Toshiba
                      </Button>
                    </div>
                  ) : (
                    "Nessun kit trovato con i filtri selezionati"
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
