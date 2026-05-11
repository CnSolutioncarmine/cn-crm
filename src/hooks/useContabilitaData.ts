import { useCustomerLedger, useAgingAnalysis, usePaymentsReceived, usePaymentReminders, useCreateLedgerEntry, useCreatePayment, useCreateReminder, useUpdateLedgerEntry } from './useCustomerLedger';

export function useContabilitaData(clientId?: string, status?: string) {
  const ledgerQuery = useCustomerLedger(clientId, status);
  const agingQuery = useAgingAnalysis();
  const paymentsQuery = usePaymentsReceived(clientId);
  const remindersQuery = usePaymentReminders(clientId);
  const createLedgerMutation = useCreateLedgerEntry();
  const createPaymentMutation = useCreatePayment();
  const createReminderMutation = useCreateReminder();
  const updateLedgerMutation = useUpdateLedgerEntry();

  const ledgerEntries = ledgerQuery.data || [];
  const payments = paymentsQuery.data || [];
  const agingData = agingQuery.data || [];

  const stats = {
    totalReceivables: ledgerEntries.reduce((sum, e) => sum + e.balance, 0),
    overdueAmount: ledgerEntries.filter(e => new Date(e.due_date) < new Date()).reduce((sum, e) => sum + e.balance, 0),
    totalEntries: ledgerEntries.length,
    overdueCount: ledgerEntries.filter(e => new Date(e.due_date) < new Date() && e.status !== 'chiuso').length,
  };

  const paymentStats = {
    totalPayments: payments.length,
    totalReceived: payments.reduce((sum, p) => sum + p.amount, 0),
    monthlyPayments: payments.filter(p => {
      const paymentDate = new Date(p.payment_date);
      const now = new Date();
      return paymentDate.getMonth() === now.getMonth() && paymentDate.getFullYear() === now.getFullYear();
    }).length,
  };

  return {
    ledgerEntries,
    payments,
    agingData,
    reminders: remindersQuery.data || [],
    stats,
    paymentStats,
    isLoading: ledgerQuery.isLoading || agingQuery.isLoading || paymentsQuery.isLoading,
    createLedgerEntry: createLedgerMutation.mutate,
    createPayment: createPaymentMutation.mutate,
    createReminder: createReminderMutation.mutate,
    updateLedgerEntry: updateLedgerMutation.mutate,
    isCreatingPayment: createPaymentMutation.isPending,
    isCreatingLedger: createLedgerMutation.isPending,
  };
}
