import { BarChart3, History, PlusCircle, Wrench } from 'lucide-react';

export type MainTabType = 'lancar' | 'painel' | 'historico' | 'custos';

export interface BottomNavProps {
  activeTab: MainTabType | null;
  onSelectTab: (tab: MainTabType) => void;
}

export const MAIN_NAV_ITEMS: ReadonlyArray<{
  id: MainTabType;
  label: string;
  Icon: typeof PlusCircle;
}> = [
  { id: 'lancar', label: 'Lançar', Icon: PlusCircle },
  { id: 'painel', label: 'Painel', Icon: BarChart3 },
  { id: 'historico', label: 'Histórico', Icon: History },
  { id: 'custos', label: 'Custos', Icon: Wrench },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Navegação principal"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-xl mx-auto grid grid-cols-4">
        {MAIN_NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              data-onboarding-target={id === 'painel' ? 'nav-painel' : undefined}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(id)}
              className={[
                'relative min-h-[56px] flex flex-col items-center justify-center gap-1 py-2 text-xs',
                'transition-colors duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action-primary',
                isActive ? 'text-action-primary font-bold' : 'text-secondary hover:text-primary font-medium',
              ].join(' ')}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-action-primary"
                />
              )}
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
