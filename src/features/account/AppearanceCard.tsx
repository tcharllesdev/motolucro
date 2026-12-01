import { Card } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ThemePreference } from '../../hooks/useTheme';

export interface AppearanceCardProps {
  theme: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
}

const THEME_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
] as const;

export function AppearanceCard({ theme, onThemeChange }: AppearanceCardProps) {
  return (
    <Card className="space-y-3">
      <div>
        <h2 className="text-base font-bold text-primary">Aparência</h2>
        <p className="text-xs text-secondary mt-0.5">
          Claro para enxergar fácil no sol, escuro para descansar a vista à noite.
        </p>
      </div>

      <SegmentedControl
        options={THEME_OPTIONS}
        value={theme}
        onChange={onThemeChange}
        ariaLabel="Tema de aparência"
      />
    </Card>
  );
}
