import React, { useRef } from 'react';
import { AlertTriangle, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatBRL, formatPerKm } from '../../calculations';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { BikeSettings, MaintenanceItem } from '../../types';

export interface BikeMaintenancePanelProps {
  settings: BikeSettings;
  fuelCostPerKm: number;
  maintCostPerKm: number;
  totalFixedCostPerKm: number;
  fuelConsumptionInput: string;
  fuelPriceInput: string;
  hasUnsavedBikeDraft: boolean;
  settingsSavedToast: boolean;
  onBikeNameChange: (val: string) => void;
  onBikeNameBlur: () => void;
  onFuelConsumptionChange: (val: string) => void;
  onFuelConsumptionBlur: () => void;
  onFuelPriceChange: (val: string) => void;
  onFuelPriceBlur: () => void;
  onSaveBikeSettings: () => void;
  maintenanceItems: MaintenanceItem[];
  maintEditId: string | null;
  maintEditName: string;
  onMaintEditNameChange: (val: string) => void;
  maintEditCost: string;
  onMaintEditCostChange: (val: string) => void;
  maintEditDuration: string;
  onMaintEditDurationChange: (val: string) => void;
  maintEditError: string;
  onStartMaintEdit: (item: MaintenanceItem) => void;
  onCancelMaintEdit: () => void;
  onSaveMaintEdit: (e: React.FormEvent, original: MaintenanceItem) => void;
  confirmDeleteId: string | null;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDeleteMaint: (item: MaintenanceItem) => void;
  newMaintName: string;
  onNewMaintNameChange: (val: string) => void;
  newMaintCost: string;
  onNewMaintCostChange: (val: string) => void;
  newMaintDuration: string;
  onNewMaintDurationChange: (val: string) => void;
  maintFormError: string;
  onAddMaintenanceItem: (e: React.FormEvent) => void;
}

export function BikeMaintenancePanel({
  settings,
  fuelCostPerKm,
  maintCostPerKm,
  totalFixedCostPerKm,
  fuelConsumptionInput,
  fuelPriceInput,
  hasUnsavedBikeDraft,
  settingsSavedToast,
  onBikeNameChange,
  onBikeNameBlur,
  onFuelConsumptionChange,
  onFuelConsumptionBlur,
  onFuelPriceChange,
  onFuelPriceBlur,
  onSaveBikeSettings,
  maintenanceItems,
  maintEditId,
  maintEditName,
  onMaintEditNameChange,
  maintEditCost,
  onMaintEditCostChange,
  maintEditDuration,
  onMaintEditDurationChange,
  maintEditError,
  onStartMaintEdit,
  onCancelMaintEdit,
  onSaveMaintEdit,
  confirmDeleteId,
  onRequestDelete,
  onCancelDelete,
  onConfirmDeleteMaint,
  newMaintName,
  onNewMaintNameChange,
  newMaintCost,
  onNewMaintCostChange,
  newMaintDuration,
  onNewMaintDurationChange,
  maintFormError,
  onAddMaintenanceItem,
}: BikeMaintenancePanelProps) {
  const newMaintNameRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4">
      {/* Card Resumo: Seu custo por km */}
      <Card>
        <span className="text-xs font-semibold text-secondary block">Seu custo por km</span>
        <span className="text-[28px] font-extrabold leading-[1.15] text-primary tabular-nums block mt-0.5">
          {formatBRL(totalFixedCostPerKm)}/km
        </span>
        <p className="text-xs text-secondary tabular-nums mt-1.5">
          Gasolina <strong className="text-primary font-semibold">{formatPerKm(fuelCostPerKm)}/km</strong>
          {' + '}
          Peças <strong className="text-cost font-semibold">{formatPerKm(maintCostPerKm)}/km</strong>
        </p>
      </Card>

      {/* Bloco: Sua moto e gasolina */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <div>
            <h1 className="text-base font-bold text-primary">Sua moto e gasolina</h1>
            <p className="text-xs text-secondary">
              Calcula o gasto de combustível em cada km rodado.
            </p>
          </div>

          <div className="shrink-0">
            {hasUnsavedBikeDraft ? (
              <Button type="button" variant="primary" size="md" onClick={onSaveBikeSettings}>
                Salvar
              </Button>
            ) : settingsSavedToast ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-subtle border border-border-strong px-3 py-1.5 rounded-full animate-fade-soft"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Salvo
              </span>
            ) : (
              <span className="text-xs font-medium text-muted">✓ Salvo</span>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="bike-name" className="block text-xs font-semibold text-secondary mb-1.5">
              Apelido da moto
            </label>
            <input
              id="bike-name"
              name="bike-name"
              type="text"
              autoComplete="off"
              maxLength={100}
              value={settings.bike_name}
              onChange={(e) => onBikeNameChange(e.target.value)}
              onBlur={onBikeNameBlur}
              placeholder="Ex.: CG 160 Start"
              className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary placeholder:text-muted"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div data-onboarding-target="bike-fuel-consumption">
              <label
                htmlFor="bike-fuel-consumption"
                className="block text-xs font-semibold text-secondary mb-1.5"
              >
                Consumo (km/L)
              </label>
              <input
                id="bike-fuel-consumption"
                name="bike-fuel-consumption"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="Ex.: 35"
                value={fuelConsumptionInput}
                onChange={(e) => onFuelConsumptionChange(e.target.value)}
                onBlur={onFuelConsumptionBlur}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums"
              />
            </div>

            <div data-onboarding-target="bike-fuel-price">
              <label
                htmlFor="bike-fuel-price"
                className="block text-xs font-semibold text-secondary mb-1.5"
              >
                Gasolina (R$/L)
              </label>
              <input
                id="bike-fuel-price"
                name="bike-fuel-price"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={12}
                placeholder="Ex.: 6,00"
                value={fuelPriceInput}
                onChange={(e) => onFuelPriceChange(e.target.value)}
                onBlur={onFuelPriceBlur}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Bloco: Peças de desgaste */}
      <Card padding="none" className="overflow-hidden">
        <div
          data-onboarding-target="bike-parts"
          className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2"
        >
          <div>
            <h2 className="text-base font-bold text-primary">Peças de desgaste</h2>
            <p className="text-xs text-secondary">
              Valor dividido por quantos km cada peça dura.
            </p>
          </div>
          <span className="shrink-0 text-sm font-extrabold text-cost tabular-nums">
            {formatPerKm(maintCostPerKm)}/km
          </span>
        </div>

        {maintenanceItems.length === 0 ? (
          <div className="px-4 py-8 text-center space-y-3 border-b border-border">
            <p className="text-sm text-secondary">
              Nenhuma peça cadastrada. Sem elas, só a gasolina entra no custo por km.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => newMaintNameRef.current?.focus()}
            >
              Adicionar primeira peça
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {maintenanceItems.map((item) => {
              const perKm = item.duration_km > 0 ? item.cost / item.duration_km : 0;
              const isEditingThis = maintEditId === item.id;
              const isConfirmingDelete = confirmDeleteId === item.id;

              if (isEditingThis) {
                return (
                  <form
                    key={item.id}
                    onSubmit={(e) => onSaveMaintEdit(e, item)}
                    className="p-4 bg-subtle/60 space-y-3 border-l-2 border-cost"
                    noValidate
                  >
                    <div>
                      <label
                        htmlFor={`maint-edit-name-${item.id}`}
                        className="block text-xs font-semibold text-secondary mb-1"
                      >
                        Peça
                      </label>
                      <input
                        id={`maint-edit-name-${item.id}`}
                        name="maint-edit-name"
                        type="text"
                        autoComplete="off"
                        maxLength={120}
                        required
                        value={maintEditName}
                        onChange={(e) => onMaintEditNameChange(e.target.value)}
                        className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base text-primary"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`maint-edit-cost-${item.id}`}
                          className="block text-xs font-semibold text-secondary mb-1"
                        >
                          Valor (R$)
                        </label>
                        <input
                          id={`maint-edit-cost-${item.id}`}
                          name="maint-edit-cost"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          maxLength={15}
                          required
                          value={maintEditCost}
                          onChange={(e) => onMaintEditCostChange(e.target.value)}
                          className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base font-semibold text-primary tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`maint-edit-duration-${item.id}`}
                          className="block text-xs font-semibold text-secondary mb-1"
                        >
                          Dura (km)
                        </label>
                        <input
                          id={`maint-edit-duration-${item.id}`}
                          name="maint-edit-duration"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          maxLength={15}
                          required
                          value={maintEditDuration}
                          onChange={(e) => onMaintEditDurationChange(e.target.value)}
                          className="w-full h-11 bg-surface border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base font-semibold text-primary tabular-nums"
                        />
                      </div>
                    </div>

                    {maintEditError && (
                      <div role="alert" className="text-xs font-medium text-loss">
                        {maintEditError}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <Button type="submit" variant="cost" size="md">
                        Salvar peça
                      </Button>
                      <Button type="button" variant="secondary" size="md" onClick={onCancelMaintEdit}>
                        Cancelar
                      </Button>
                    </div>
                  </form>
                );
              }

              return (
                <div key={item.id} className="px-4 py-3 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-primary break-words min-w-0">
                      {item.name}
                    </span>
                    <span className="text-sm font-extrabold text-cost tabular-nums shrink-0">
                      {formatPerKm(perKm)}/km
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-secondary tabular-nums">
                      {formatBRL(item.cost)} • dura {item.duration_km.toLocaleString('pt-BR')} km
                    </span>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 bg-loss/10 border border-loss/35 px-2.5 py-1 rounded-xl">
                        <span className="text-xs font-semibold text-loss px-1">Excluir?</span>
                        <button
                          type="button"
                          onClick={() => onConfirmDeleteMaint(item)}
                          className="min-h-[44px] px-3 rounded-lg bg-loss text-white dark:text-[#111315] text-xs font-bold hover:brightness-110 transition-[filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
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
                          onClick={() => onStartMaintEdit(item)}
                          aria-label={`Editar peça ${item.name}`}
                          className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item.id)}
                          aria-label={`Excluir peça ${item.name}`}
                          title="Excluir peça"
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

        {/* Formulário: Adicionar peça */}
        <form onSubmit={onAddMaintenanceItem} className="p-4 space-y-3" noValidate>
          <h3 className="text-sm font-bold text-primary">Adicionar peça</h3>

          <div>
            <label htmlFor="new-maint-name" className="block text-xs font-semibold text-secondary mb-1.5">
              Peça
            </label>
            <input
              ref={newMaintNameRef}
              id="new-maint-name"
              name="new-maint-name"
              type="text"
              autoComplete="off"
              maxLength={120}
              required
              placeholder="Ex.: Óleo do motor, pneu traseiro…"
              value={newMaintName}
              onChange={(e) => onNewMaintNameChange(e.target.value)}
              className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary placeholder:text-muted"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-maint-cost" className="block text-xs font-semibold text-secondary mb-1.5">
                Valor (R$)
              </label>
              <input
                id="new-maint-cost"
                name="new-maint-cost"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={15}
                required
                placeholder="Ex.: 120,00"
                value={newMaintCost}
                onChange={(e) => onNewMaintCostChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="new-maint-duration"
                className="block text-xs font-semibold text-secondary mb-1.5"
              >
                Dura quantos km?
              </label>
              <input
                id="new-maint-duration"
                name="new-maint-duration"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={15}
                required
                placeholder="Ex.: 3000"
                value={newMaintDuration}
                onChange={(e) => onNewMaintDurationChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums"
              />
            </div>
          </div>

          {maintFormError && (
            <div
              role="alert"
              className="flex items-start gap-2 text-xs font-medium text-loss bg-loss/10 border border-loss/35 px-3 py-2.5 rounded-xl"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{maintFormError}</span>
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Adicionar peça</span>
          </Button>
        </form>
      </Card>
    </div>
  );
}
