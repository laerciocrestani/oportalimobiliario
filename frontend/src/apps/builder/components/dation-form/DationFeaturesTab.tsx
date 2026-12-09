import { useEffect, useState } from 'react'
import { useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { builderApi, type Amenity, type DationTopography } from '@/lib/api'

const selectClassName = 'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none'

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode="decimal"
        min={0}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function DationFeaturesTab() {
  const { state, actions } = useDationForm()
  const { kind } = state.fields
  const { features } = state
  const [amenities, setAmenities] = useState<Amenity[]>([])

  useEffect(() => {
    let active = true

    void builderApi.listAmenities()
      .then((items) => {
        if (active) {
          setAmenities(items)
        }
      })
      .catch(() => {
        if (active) {
          setAmenities([])
        }
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Características</h2>
        <p className="text-sm text-muted-foreground">
          Os números seguem o tipo. Os adicionais são os do catálogo, sem filtro.
        </p>
      </div>
      <FieldGroup>
        {kind === '' ? (
          <p className="text-sm text-muted-foreground">Escolha o tipo na aba Geral para editar os números.</p>
        ) : null}
        {kind === 'land' ? (
          <>
            <NumberField
              id="dation-land-area"
              label="Área total"
              value={features.land_area_m2}
              onChange={(value) => actions.updateFeature('land_area_m2', value)}
            />
            <Field>
              <FieldLabel htmlFor="dation-topography">Topografia</FieldLabel>
              <select
                id="dation-topography"
                className={selectClassName}
                value={features.topography}
                onChange={(event) => actions.updateFeature('topography', event.target.value as DationTopography | '')}
              >
                <option value="">Não informada</option>
                <option value="flat">Plano</option>
                <option value="uphill">Aclive</option>
                <option value="downhill">Declive</option>
              </select>
            </Field>
            <Field>
              <FieldLabel htmlFor="dation-walled">Murado</FieldLabel>
              <select
                id="dation-walled"
                className={selectClassName}
                value={features.walled}
                onChange={(event) => actions.updateFeature('walled', event.target.value as typeof features.walled)}
              >
                <option value="">Não informado</option>
                <option value="yes">Sim</option>
                <option value="no">Não</option>
              </select>
            </Field>
          </>
        ) : null}
        {kind === 'house' ? (
          <>
            <NumberField
              id="dation-house-land-area"
              label="Área do terreno"
              value={features.land_area_m2}
              onChange={(value) => actions.updateFeature('land_area_m2', value)}
            />
            <NumberField
              id="dation-built-area"
              label="Área construída"
              value={features.built_area_m2}
              onChange={(value) => actions.updateFeature('built_area_m2', value)}
            />
          </>
        ) : null}
        {kind === 'apartment' ? (
          <NumberField
            id="dation-private-area"
            label="Área privativa"
            value={features.private_area_m2}
            onChange={(value) => actions.updateFeature('private_area_m2', value)}
          />
        ) : null}
        {kind === 'house' || kind === 'apartment' ? (
          <>
            <NumberField
              id="dation-bedrooms"
              label="Dormitórios"
              value={features.bedrooms}
              onChange={(value) => actions.updateFeature('bedrooms', value)}
            />
            <NumberField
              id="dation-suites"
              label="Suítes"
              value={features.suites}
              onChange={(value) => actions.updateFeature('suites', value)}
            />
            <NumberField
              id="dation-bathrooms"
              label="Banheiros"
              value={features.bathrooms}
              onChange={(value) => actions.updateFeature('bathrooms', value)}
            />
            <NumberField
              id="dation-parking"
              label="Vagas"
              value={features.parking_spaces}
              onChange={(value) => actions.updateFeature('parking_spaces', value)}
            />
          </>
        ) : null}
        {kind === 'apartment' ? (
          <>
            <NumberField
              id="dation-floor"
              label="Andar"
              value={features.floor_number}
              onChange={(value) => actions.updateFeature('floor_number', value)}
            />
            <Field>
              <FieldLabel htmlFor="dation-condominium">Condomínio</FieldLabel>
              <Input
                id="dation-condominium"
                value={features.condominium_name}
                onChange={(event) => actions.updateFeature('condominium_name', event.target.value)}
              />
            </Field>
          </>
        ) : null}
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-medium">Adicionais</legend>
          {amenities.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum adicional no catálogo.</p>
          ) : (
            amenities.map((amenity) => (
              <label key={amenity.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={features.amenity_ids.includes(amenity.id)}
                  onChange={(event) => actions.toggleAmenity(amenity.id, event.target.checked)}
                />
                {amenity.name}
              </label>
            ))
          )}
        </fieldset>
      </FieldGroup>
    </div>
  )
}
