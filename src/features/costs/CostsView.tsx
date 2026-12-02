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
    <div className="space-y-4 lg:space-y-0">
      {/* No mobile: alterna entre Imprevistos e Moto & KM via segmented control */}
      <div className="lg:hidden">
        <SegmentedControl
          options={COSTS_SEGMENTS}
          value={subTab}
          onChange={onSubTabChange}
          ariaLabel="Tipo de custo"
        />
      </div>

      {/* No desktop: exibe ambos os painéis lado a lado sem duplicar IDs no DOM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className={subTab === 'imprevistos' ? 'lg:col-span-5' : 'hidden lg:block lg:col-span-5'}>
          <UnexpectedExpensesPanel {...unexpectedProps} />
        </div>

        <div className={subTab === 'moto' ? 'lg:col-span-7' : 'hidden lg:block lg:col-span-7'}>
          <BikeMaintenancePanel {...bikeProps} />
        </div>
      </div>
    </div>
  );
}
