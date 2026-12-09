import { formatZip, zipDigits } from '@/apps/builder/components/BuildingWizardIdentityStep'
import { useDationForm } from '@/apps/builder/components/dation-form/DationFormProvider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const selectClassName = 'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none'

export function DationGeneralTab() {
  const { state, actions } = useDationForm()
  const { fields, lookingUpCep, cepHint } = state

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Geral</h2>
        <p className="text-sm text-muted-foreground">
          Tipo, valor, endereço e patrimônio. Um rascunho incompleto já pode ser salvo.
        </p>
      </div>
      <FieldGroup className="gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Ficha</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="dation-kind">Tipo</FieldLabel>
                <select
                  id="dation-kind"
                  className={selectClassName}
                  value={fields.kind}
                  onChange={(event) => actions.updateField('kind', event.target.value as typeof fields.kind)}
                >
                  <option value="">Sem tipo</option>
                  <option value="land">Terreno</option>
                  <option value="house">Casa</option>
                  <option value="apartment">Apartamento</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="dation-price">Valor</FieldLabel>
                <Input
                  id="dation-price"
                  inputMode="decimal"
                  min={0}
                  placeholder="0,00"
                  value={fields.price_brl}
                  onChange={(event) => actions.updateField('price_brl', event.target.value)}
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Endereço</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <div className="flex flex-wrap items-end gap-4">
                <Field className="w-52">
                  <FieldLabel htmlFor="dation-zip">CEP</FieldLabel>
                  <Input
                    id="dation-zip"
                    inputMode="numeric"
                    placeholder="00000-000"
                    value={formatZip(fields.zip)}
                    onChange={(event) => actions.updateField('zip', zipDigits(event.target.value))}
                  />
                </Field>
                <Button
                  type="button"
                  variant="outline"
                  onClick={actions.lookupCep}
                  disabled={lookingUpCep || fields.zip.length !== 8}
                >
                  {lookingUpCep ? 'Buscando...' : 'Buscar CEP'}
                </Button>
              </div>
              {cepHint ? <p className="text-sm text-muted-foreground">{cepHint}</p> : null}
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <Field>
                  <FieldLabel htmlFor="dation-street">Logradouro</FieldLabel>
                  <Input
                    id="dation-street"
                    value={fields.street}
                    onChange={(event) => actions.updateField('street', event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="dation-number">Número</FieldLabel>
                  <Input
                    id="dation-number"
                    value={fields.number}
                    onChange={(event) => actions.updateField('number', event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="dation-complement">Complemento</FieldLabel>
                <Input
                  id="dation-complement"
                  value={fields.complement}
                  onChange={(event) => actions.updateField('complement', event.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem]">
                <Field>
                  <FieldLabel htmlFor="dation-neighborhood">Bairro</FieldLabel>
                  <Input
                    id="dation-neighborhood"
                    value={fields.neighborhood}
                    onChange={(event) => actions.updateField('neighborhood', event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="dation-city">Cidade</FieldLabel>
                  <Input
                    id="dation-city"
                    value={fields.city}
                    onChange={(event) => actions.updateField('city', event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="dation-state">UF</FieldLabel>
                  <Input
                    id="dation-state"
                    value={fields.state}
                    maxLength={2}
                    placeholder="SP"
                    onChange={(event) => actions.updateField('state', event.target.value.toUpperCase())}
                  />
                </Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Patrimônio</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="dation-occupancy">Ocupação</FieldLabel>
                <select
                  id="dation-occupancy"
                  className={selectClassName}
                  value={fields.occupancy}
                  onChange={(event) => actions.updateField('occupancy', event.target.value as typeof fields.occupancy)}
                >
                  <option value="">Não informada</option>
                  <option value="vacant">Vago</option>
                  <option value="occupied">Ocupado</option>
                  <option value="rented">Alugado</option>
                </select>
              </Field>
              <Field>
                <FieldLabel htmlFor="dation-encumbrance">Ônus</FieldLabel>
                <select
                  id="dation-encumbrance"
                  className={selectClassName}
                  value={fields.encumbrance}
                  onChange={(event) => actions.updateField('encumbrance', event.target.value as typeof fields.encumbrance)}
                >
                  <option value="">Não informado</option>
                  <option value="clear">Sem ônus</option>
                  <option value="encumbered">Com ônus</option>
                </select>
              </Field>
              {fields.encumbrance === 'encumbered' ? (
                <Field>
                  <FieldLabel htmlFor="dation-encumbrance-notes">Texto do ônus</FieldLabel>
                  <Input
                    id="dation-encumbrance-notes"
                    value={fields.encumbrance_notes}
                    onChange={(event) => actions.updateField('encumbrance_notes', event.target.value)}
                  />
                </Field>
              ) : null}
              <Field>
                <FieldLabel htmlFor="dation-registry">Matrícula</FieldLabel>
                <Input
                  id="dation-registry"
                  value={fields.registry_number}
                  onChange={(event) => actions.updateField('registry_number', event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dation-owner">Nome do antigo proprietário</FieldLabel>
                <Input
                  id="dation-owner"
                  value={fields.previous_owner_name}
                  onChange={(event) => actions.updateField('previous_owner_name', event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="dation-cpf">CPF do antigo proprietário</FieldLabel>
                <Input
                  id="dation-cpf"
                  inputMode="numeric"
                  value={fields.previous_owner_cpf}
                  onChange={(event) => actions.updateField('previous_owner_cpf', event.target.value)}
                />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      </FieldGroup>
    </div>
  )
}
