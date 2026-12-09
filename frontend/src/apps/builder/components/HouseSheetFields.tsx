import type { HouseSheetDraft } from '@/apps/builder/lib/house-sheet'
import {
  CEILING_OPTIONS,
  FLOORING_OPTIONS,
  OPENING_OPTIONS,
  SOLAR_OPTIONS,
  SUN_PERIOD_OPTIONS,
} from '@/apps/builder/lib/unit-spec'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

function Choice({
  id,
  label,
  value,
  options,
  disabled,
  allowEmpty,
  onChange,
}: {
  id: string
  label: string
  value: string
  options: ReadonlyArray<{ value: string; label: string }>
  disabled?: boolean
  allowEmpty?: boolean
  onChange: (value: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {allowEmpty ? <option value="">Não informado</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function HouseSheetFields({
  idPrefix,
  house,
  disabled,
  onChange,
}: {
  idPrefix: string
  house: HouseSheetDraft
  disabled: boolean
  onChange: (patch: Partial<HouseSheetDraft>) => void
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-built`}>Área construída (m²)</FieldLabel>
        <Input
          id={`${idPrefix}-built`}
          value={house.builtAreaM2}
          disabled={disabled}
          onChange={(event) => onChange({ builtAreaM2: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-bedrooms`}>Quartos</FieldLabel>
        <Input
          id={`${idPrefix}-bedrooms`}
          value={house.bedrooms}
          disabled={disabled}
          onChange={(event) => onChange({ bedrooms: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-suites`}>Suítes</FieldLabel>
        <Input
          id={`${idPrefix}-suites`}
          value={house.suites}
          disabled={disabled}
          onChange={(event) => onChange({ suites: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-bathrooms`}>Banheiros</FieldLabel>
        <Input
          id={`${idPrefix}-bathrooms`}
          value={house.bathrooms}
          disabled={disabled}
          onChange={(event) => onChange({ bathrooms: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-powder`}>Lavabos</FieldLabel>
        <Input
          id={`${idPrefix}-powder`}
          value={house.powderRooms}
          disabled={disabled}
          onChange={(event) => onChange({ powderRooms: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-balconies`}>Sacadas</FieldLabel>
        <Input
          id={`${idPrefix}-balconies`}
          value={house.balconies}
          disabled={disabled}
          onChange={(event) => onChange({ balconies: event.target.value })}
        />
      </Field>
      <Choice
        id={`${idPrefix}-parking`}
        label="Vagas"
        value={house.parkingSpaces}
        disabled={disabled}
        options={[
          { value: '1', label: '1' },
          { value: '2', label: '2' },
        ]}
        onChange={(value) => onChange({ parkingSpaces: value })}
      />
      <Choice
        id={`${idPrefix}-solar`}
        label="Posição solar"
        value={house.solar}
        options={SOLAR_OPTIONS}
        allowEmpty
        disabled={disabled}
        onChange={(value) => onChange({ solar: value })}
      />
      <Choice
        id={`${idPrefix}-sun`}
        label="Sol"
        value={house.sun}
        options={SUN_PERIOD_OPTIONS}
        allowEmpty
        disabled={disabled}
        onChange={(value) => onChange({ sun: value })}
      />
      <Choice
        id={`${idPrefix}-ceiling`}
        label="Forro"
        value={house.ceiling}
        options={CEILING_OPTIONS}
        allowEmpty
        disabled={disabled}
        onChange={(value) => onChange({ ceiling: value })}
      />
      <Choice
        id={`${idPrefix}-opening`}
        label="Abertura"
        value={house.opening}
        options={OPENING_OPTIONS}
        allowEmpty
        disabled={disabled}
        onChange={(value) => onChange({ opening: value })}
      />
      <Choice
        id={`${idPrefix}-flooring`}
        label="Piso"
        value={house.flooring}
        options={FLOORING_OPTIONS}
        allowEmpty
        disabled={disabled}
        onChange={(value) => onChange({ flooring: value })}
      />
    </>
  )
}
