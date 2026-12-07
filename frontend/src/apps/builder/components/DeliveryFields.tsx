import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

type DeliveryFieldsProps = {
  idPrefix: string
  month: string
  ready: boolean
  onMonthChange: (month: string) => void
  onReadyChange: (ready: boolean) => void
}

export function DeliveryFields({
  idPrefix,
  month,
  ready,
  onMonthChange,
  onReadyChange,
}: DeliveryFieldsProps) {
  const monthId = `${idPrefix}-delivery-month`
  const readyId = `${idPrefix}-ready-to-move`

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-2">
        <Label htmlFor={monthId}>Previsão de entrega</Label>
        <Input
          id={monthId}
          type="month"
          value={month}
          onChange={(event) => {
            const next = event.target.value
            onMonthChange(next)
            if (next === '' && ready) {
              onReadyChange(false)
            }
          }}
        />
        <p className="text-xs text-muted-foreground">Mês e ano. Pode ficar em branco.</p>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={readyId}>Pronto para morar</Label>
          <Switch
            id={readyId}
            checked={month !== '' && ready}
            disabled={month === ''}
            onCheckedChange={onReadyChange}
          />
        </div>
        {month === '' ? (
          <p className="text-xs text-muted-foreground">Informe o mês para marcar pronto para morar.</p>
        ) : null}
      </div>
    </div>
  )
}
