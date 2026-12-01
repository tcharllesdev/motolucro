import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { BikeMaintenancePanel, BikeMaintenancePanelProps } from './BikeMaintenancePanel';
import { UnexpectedExpensesPanel, UnexpectedExpensesPanelProps } from './UnexpectedExpensesPanel';

export type CostsSubTab = 'imprevistos' | 'moto';

export interface CostsViewProps {
  subTab: CostsSubTab;
  onSubTabChange: (next: CostsSubTab) => void;
  unexpectedProps: UnexpectedExpensesPanelProps;
  bikeProps: BikeMaintenancePanelProps;
}

const COSTS_SEGMENTS = [
  { value: 'imprevistos', label: 'Imprevistos' },
  { value: 'moto', label: 'Moto & KM' },
] as const;

export function CostsView({
  subTab,
  onSubTabChange,
  unexpectedProps,
  bikeProps,
}: CostsViewProps) {
  return (
    <div className="space-y-4">
      <SegmentedControl
        options={COSTS_SEGMENTS}
        value={subTab}
        onChange={onSubTabChange}
        ariaLabel="Tipo de custo"
      />

      {subTab === 'imprevistos' ? (
        <UnexpectedExpensesPanel {...unexpectedProps} />
      ) : (
        <BikeMaintenancePanel {...bikeProps} />
      )}
    </div>
  );
}
