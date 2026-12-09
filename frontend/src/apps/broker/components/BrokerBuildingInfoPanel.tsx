import { FileTextIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { commercialFormLabel } from '@/apps/builder/lib/building-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { BuildingWithUnits } from '@/apps/broker/lib/group-units-by-building'
import {
  CEILING_OPTIONS,
  FLOORING_OPTIONS,
  OPENING_OPTIONS,
  SOLAR_OPTIONS,
  SUN_PERIOD_OPTIONS,
  optionLabel,
} from '@/apps/builder/lib/unit-spec'
import { brokerApi, type BuildingMedia } from '@/lib/api'

const CATEGORY_LABEL = {
  residential: 'Residencial',
  commercial: 'Comercial',
  mixed: 'Misto',
} as const

function isPdf(media: BuildingMedia): boolean {
  return media.mime_type === 'application/pdf' || media.original_name.toLowerCase().endsWith('.pdf')
}

function isImage(media: BuildingMedia): boolean {
  return media.mime_type.startsWith('image/')
}

function addressLines(building: BuildingWithUnits): string[] {
  const street = [building.street, building.number].filter(Boolean).join(', ')
  const city = [building.city, building.state].filter(Boolean).join(' / ')

  return [street, building.neighborhood, city, building.zip].filter(
    (line): line is string => typeof line === 'string' && line.trim() !== '',
  )
}

function MediaImage({ buildingId, media }: { buildingId: string; media: BuildingMedia }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null

    void brokerApi.fetchBuildingMediaBlob(buildingId, media.id).then((blob) => {
      if (cancelled || typeof URL.createObjectURL !== 'function') {
        return
      }

      objectUrl = URL.createObjectURL(blob)
      setPreviewUrl(objectUrl)
    })

    return () => {
      cancelled = true
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [buildingId, media.id])

  if (!previewUrl) {
    return <div className="aspect-video animate-pulse rounded-lg bg-muted" />
  }

  return (
    <img
      src={previewUrl}
      alt={media.original_name}
      className="aspect-video w-full rounded-lg object-cover"
    />
  )
}

export function BrokerBuildingInfoPanel({ building }: { building: BuildingWithUnits }) {
  const [media, setMedia] = useState<BuildingMedia[] | null>(null)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const buildingId = String(building.id)
  const lines = addressLines(building)
  const characteristics = [
    ['Forro', optionLabel(CEILING_OPTIONS, building.ceiling_type)],
    ['Esquadrias', optionLabel(OPENING_OPTIONS, building.opening_type)],
    ['Piso', optionLabel(FLOORING_OPTIONS, building.flooring_type)],
    ['Posição solar', optionLabel(SOLAR_OPTIONS, building.solar_position)],
    ['Sol', optionLabel(SUN_PERIOD_OPTIONS, building.sun_period)],
  ].filter((entry): entry is [string, string] => entry[1] != null)
  const images = (media ?? []).filter(isImage)
  const catalogs = (media ?? []).filter(isPdf)

  useEffect(() => {
    let cancelled = false

    void Promise.resolve()
      .then(() => brokerApi.listBuildingMedia(buildingId))
      .then((items) => {
        if (!cancelled) {
          setMedia(items)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMediaError('Não foi possível carregar as imagens e os catálogos.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [buildingId])

  async function openCatalog(item: BuildingMedia) {
    const blob = await brokerApi.fetchBuildingMediaBlob(buildingId, item.id)
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener')
  }

  if (media === null && mediaError === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Spinner aria-hidden={false} aria-label="Carregando informações" />
        Carregando informações
      </div>
    )
  }

  const formLabel = commercialFormLabel(building.form)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Informações</h3>
        {formLabel ? <p className="text-sm text-muted-foreground">{formLabel}</p> : null}
        {building.category ? (
          <p className="text-sm text-muted-foreground">{CATEGORY_LABEL[building.category]}</p>
        ) : null}
        {building.delivery_label ? <p className="text-sm">{building.delivery_label}</p> : null}
        <p className="text-sm">
          {building.description?.trim() || 'Sem descrição cadastrada.'}
        </p>
        {lines.length > 0 ? (
          <p className="text-sm text-muted-foreground">{lines.join(' · ')}</p>
        ) : null}
        {building.amenities && building.amenities.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {building.amenities.map((amenity) => (
              <Badge key={amenity.id} variant="secondary">
                {amenity.name}
              </Badge>
            ))}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Características</h3>
        {characteristics.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma característica cadastrada.</p>
        ) : (
          <dl className="grid gap-2 sm:grid-cols-2">
            {characteristics.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Imagens</h3>
        {mediaError ? <p className="text-sm text-destructive">{mediaError}</p> : null}
        {media !== null && images.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma imagem cadastrada.</p>
        ) : null}
        {images.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {images.map((item) => (
              <MediaImage key={item.id} buildingId={buildingId} media={item} />
            ))}
          </div>
        ) : null}
      </section>

      {catalogs.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Catálogos</h3>
          <ul className="flex flex-col gap-2">
            {catalogs.map((item) => (
              <li key={item.id}>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    void openCatalog(item)
                  }}
                >
                  <FileTextIcon />
                  {item.original_name}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
