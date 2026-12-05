import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

export type PlotLandDraft = {
  areaM2: string
  frontageM: string
  rearM: string
  leftSideM: string
  rightSideM: string
}

export function PlotLandFields({
  lotKey,
  lot,
  disabled,
  onChange,
}: {
  lotKey: string
  lot: PlotLandDraft
  disabled: boolean
  onChange: (patch: Partial<PlotLandDraft>) => void
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${lotKey}-area`}>Área total (m²)</FieldLabel>
        <Input
          id={`${lotKey}-area`}
          value={lot.areaM2}
          disabled={disabled}
          onChange={(event) => onChange({ areaM2: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${lotKey}-frontage`}>Testada (frente) (m)</FieldLabel>
        <Input
          id={`${lotKey}-frontage`}
          value={lot.frontageM}
          disabled={disabled}
          onChange={(event) => onChange({ frontageM: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${lotKey}-rear`}>Fundos (m)</FieldLabel>
        <Input
          id={`${lotKey}-rear`}
          value={lot.rearM}
          disabled={disabled}
          onChange={(event) => onChange({ rearM: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${lotKey}-left`}>Lateral esquerda (m)</FieldLabel>
        <Input
          id={`${lotKey}-left`}
          value={lot.leftSideM}
          disabled={disabled}
          onChange={(event) => onChange({ leftSideM: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${lotKey}-right`}>Lateral direita (m)</FieldLabel>
        <Input
          id={`${lotKey}-right`}
          value={lot.rightSideM}
          disabled={disabled}
          onChange={(event) => onChange({ rightSideM: event.target.value })}
        />
      </Field>
    </>
  )
}
