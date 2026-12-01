import { Download } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export interface BackupCardProps {
  onExportBackup: () => void;
}

export function BackupCard({ onExportBackup }: BackupCardProps) {
  return (
    <Card className="space-y-3">
      <div>
        <h2 className="text-base font-bold text-primary">Cópia de segurança</h2>
        <p className="text-xs text-secondary mt-0.5">
          Salve um arquivo com todos os seus fechamentos, peças e imprevistos neste aparelho.
        </p>
      </div>

      <Button type="button" variant="secondary" size="lg" fullWidth onClick={onExportBackup}>
        <Download className="w-4 h-4" aria-hidden="true" />
        <span>Baixar backup (.json)</span>
      </Button>
    </Card>
  );
}
