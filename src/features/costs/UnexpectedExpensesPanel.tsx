import React from 'react';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR } from '../../calculations';
import { DateInput } from '../../components/DateInput';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { UnexpectedExpense } from '../../types';

export interface UnexpectedExpensesPanelProps {
  expenses: UnexpectedExpense[];
  unexpDate: string;
  onUnexpDateChange: (val: string) => void;
  unexpDesc: string;
  onUnexpDescChange: (val: string) => void;
  unexpAmount: string;
  onUnexpAmountChange: (val: string) => void;
  unexpFormError: string;
  onAddUnexpected: (e: React.FormEvent) => void;
  unexpEditId: string | null;
  unexpEditDate: string;
  onUnexpEditDateChange: (val: string) => void;
  unexpEditDesc: string;
  onUnexpEditDescChange: (val: string) => void;
  unexpEditAmount: string;
  onUnexpEditAmountChange: (val: string) => void;
  unexpEditError: string;
  onStartEdit: (exp: UnexpectedExpense) => void;
  onCancelEdit: () => void;
  onSaveEdit: (e: React.FormEvent, original: UnexpectedExpense) => void;
  confirmDeleteId: string | null;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (exp: UnexpectedExpense) => void;
}

export function UnexpectedExpensesPanel({
  expenses,
  unexpDate,
  onUnexpDateChange,
  unexpDesc,
  onUnexpDescChange,
  unexpAmount,
  onUnexpAmountChange,
  unexpFormError,
  onAddUnexpected,
  unexpEditId,
  unexpEditDate,
  onUnexpEditDateChange,
  unexpEditDesc,
  onUnexpEditDescChange,
  unexpEditAmount,
  onUnexpEditAmountChange,
  unexpEditError,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  confirmDeleteId,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: UnexpectedExpensesPanelProps) {
  const totalUnexpected = expenses.reduce((acc, item) => acc + item.amount, 0);

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-primary">Imprevistos</h1>
            <p className="text-xs text-secondary mt-0.5">
              Furou pneu, quebrou peça ou teve gasto fora do previsto? Anote aqui para descontar do lucro.
            </p>
          </div>
          {expenses.length > 0 && (
            <span className="shrink-0 text-xs font-bold text-loss tabular-nums bg-loss/10 border border-loss/25 px-2.5 py-1 rounded-full">
              -{formatBRL(totalUnexpected)}
            </span>
          )}
        </div>

        <form onSubmit={onAddUnexpected} className="space-y-3" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="unexp-date" className="block text-xs font-semibold text-secondary mb-1.5">
                Data
              </label>
              <DateInput
                id="unexp-date"
                name="unexp-date"
                required
                value={unexpDate}
                onChange={(e) => onUnexpDateChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="unexp-amount" className="block text-xs font-semibold text-secondary mb-1.5">
                Valor (R$)
              </label>
              <input
                id="unexp-amount"
                name="unexp-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={15}
                required
                placeholder="Ex.: 45,00"
                value={unexpAmount}
                onChange={(e) => onUnexpAmountChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="unexp-desc" className="block text-xs font-semibold text-secondary mb-1.5">
              O que aconteceu?
            </label>
            <input
              id="unexp-desc"
              name="unexp-desc"
              type="text"
              autoComplete="off"
              maxLength={200}
              required
              placeholder="Ex.: Pneu furado, cabo de embreagem…"
              value={unexpDesc}
              onChange={(e) => onUnexpDescChange(e.target.value)}
              className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary placeholder:text-muted"
            />
          </div>

          {unexpFormError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-loss bg-loss/10 border border-loss/35 px-3 py-2.5 rounded-xl"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{unexpFormError}</span>
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth>
            Registrar imprevisto
          </Button>
        </form>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-primary">Registrados</h2>
          <span className="text-xs font-medium text-secondary tabular-nums">
            {expenses.length} {expenses.length === 1 ? 'item' : 'itens'}
          </span>
        </div>

        {expenses.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-secondary">
            Nenhum imprevisto registrado. Tomara que siga assim!
          </div>
        ) : (
          <div className="divide-y divide-border">
            {expenses.map((u) => {
              const isEditingThis = unexpEditId === u.id;
              const isConfirmingDelete = confirmDeleteId === u.id;

              if (isEditingThis) {
                return (
                  <form
                    key={u.id}
                    onSubmit={(e) => onSaveEdit(e, u)}
                    className="p-4 bg-subtle/60 space-y-3 border-l-2 border-cost"
                    noValidate
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`unexp-edit-date-${u.id}`}
                          className="block text-xs font-semibold text-secondary mb-1"
                        >
                          Data
                        </label>
                        <DateInput
                          id={`unexp-edit-date-${u.id}`}
                          name="unexp-edit-date"
                          required
                          value={unexpEditDate}
                          onChange={(e) => onUnexpEditDateChange(e.target.value)}
                          className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base text-primary tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`unexp-edit-amount-${u.id}`}
                          className="block text-xs font-semibold text-secondary mb-1"
                        >
                          Valor (R$)
                        </label>
                        <input
                          id={`unexp-edit-amount-${u.id}`}
                          name="unexp-edit-amount"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          maxLength={15}
                          required
                          value={unexpEditAmount}
                          onChange={(e) => onUnexpEditAmountChange(e.target.value)}
                          className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base font-semibold text-primary tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`unexp-edit-desc-${u.id}`}
                        className="block text-xs font-semibold text-secondary mb-1"
                      >
                        Descrição
                      </label>
                      <input
                        id={`unexp-edit-desc-${u.id}`}
                        name="unexp-edit-desc"
                        type="text"
                        autoComplete="off"
                        maxLength={200}
                        required
                        value={unexpEditDesc}
                        onChange={(e) => onUnexpEditDescChange(e.target.value)}
                        className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base text-primary"
                      />
                    </div>

                    {unexpEditError && (
                      <div role="alert" className="text-xs font-medium text-loss">
                        {unexpEditError}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <Button type="submit" variant="cost" size="md">
                        Salvar alterações
                      </Button>
                      <Button type="button" variant="secondary" size="md" onClick={onCancelEdit}>
                        Cancelar
                      </Button>
                    </div>
                  </form>
                );
              }

              return (
                <div key={u.id} className="px-4 py-3 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-primary break-words min-w-0">
                      {u.description}
                    </span>
                    <span className="text-base font-extrabold text-loss tabular-nums shrink-0">
                      -{formatBRL(u.amount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-secondary tabular-nums">
                      {formatDateBR(u.expense_date)}
                    </span>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 bg-loss/10 border border-loss/35 px-2.5 py-1 rounded-xl">
                        <span className="text-xs font-semibold text-loss px-1">Excluir?</span>
                        <button
                          type="button"
                          onClick={() => onConfirmDelete(u)}
                          className="min-h-[44px] px-3 rounded-lg bg-loss text-white dark:text-[#0E0F11] text-xs font-bold hover:brightness-110 transition-[filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={onCancelDelete}
                          className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 -mr-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartEdit(u)}
                          aria-label={`Editar imprevisto ${u.description}`}
                          className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(u.id)}
                          aria-label={`Excluir imprevisto ${u.description}`}
                          title="Excluir imprevisto"
                          className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-muted hover:text-loss hover:bg-loss/10 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
