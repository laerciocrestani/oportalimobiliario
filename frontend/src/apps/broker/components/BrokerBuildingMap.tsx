import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui/spinner'
import type { BuildingWithUnits } from '@/apps/broker/lib/group-units-by-building'
import { ApiRequestError, brokerApi, type BuildingMapPoint } from '@/lib/api'

function mapEmbedUrl(point: BuildingMapPoint): string {
  const delta = 0.008
  const west = point.longitude - delta
  const south = point.latitude - delta
  const east = point.longitude + delta
  const north = point.latitude + delta

  return `https://www.openstreetmap.org/export/embed.html?bbox=${west}%2C${south}%2C${east}%2C${north}&layer=mapnik&marker=${point.latitude}%2C${point.longitude}`
}

export function BrokerBuildingMap({ building }: { building: BuildingWithUnits }) {
  const [point, setPoint] = useState<BuildingMapPoint | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const buildingId = String(building.id)

  useEffect(() => {
    let cancelled = false

    void Promise.resolve()
      .then(() => brokerApi.buildingMap(buildingId))
      .then((next) => {
        if (!cancelled) {
          setPoint(next)
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }

        setMessage(
          error instanceof ApiRequestError
            ? error.message
            : 'Não foi possível abrir o mapa.',
        )
      })

    return () => {
      cancelled = true
    }
  }, [buildingId])

  if (message) {
    return <p className="text-sm text-muted-foreground">{message}</p>
  }

  if (!point) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Spinner aria-hidden={false} aria-label="Carregando localização" />
        Carregando localização
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{point.label}</p>
      <iframe
        title={`Mapa de ${building.name}`}
        src={mapEmbedUrl(point)}
        className="h-80 w-full rounded-lg border"
        loading="lazy"
      />
      <a
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        href={`https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=16/${point.latitude}/${point.longitude}`}
        target="_blank"
        rel="noreferrer"
      >
        Abrir no OpenStreetMap
      </a>
    </div>
  )
}
