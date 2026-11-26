import React, { useEffect, useRef } from 'react'

interface DeliveryMapPickerProps {
  lat: number
  lng: number
  onChangeCoords: (lat: number, lng: number) => void
  hasLocation?: boolean
  disabled?: boolean
}

export const DeliveryMapPicker: React.FC<DeliveryMapPickerProps> = ({
  lat,
  lng,
  onChangeCoords,
  disabled = false,
  hasLocation = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<any>(null)
  const markerInstanceRef = useRef<any>(null)

  const latest=useRef({lat,lng,disabled,hasLocation,onChangeCoords})
  latest.current={lat,lng,disabled,hasLocation,onChangeCoords}

  useEffect(() => {
    let isMounted = true

    // Garante que o Leaflet CSS e JS estejam carregados
    const loadLeaflet = async () => {
      try {
        if (!(window as any).L) {
          if (!document.getElementById('leaflet-css')) {
            const link = document.createElement('link')
            link.id = 'leaflet-css'
            link.rel = 'stylesheet'
            link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
            document.head.appendChild(link)
          }

          await new Promise<void>((resolve, reject) => {
            const existingScript = document.getElementById('leaflet-js')
            if (existingScript) {
              let attempts = 0
              const checkInterval = setInterval(() => {
                attempts++
                if ((window as any).L) {
                  clearInterval(checkInterval)
                  resolve()
                } else if (attempts > 60) {
                  clearInterval(checkInterval)
                  reject(new Error('Leaflet load timeout'))
                }
              }, 50)
              return
            }
            const script = document.createElement('script')
            script.id = 'leaflet-js'
            script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
            script.onload = () => resolve()
            script.onerror = reject
            document.body.appendChild(script)
          })
        }

        if (!isMounted || !mapContainerRef.current) return

        const L = (window as any).L
        if (!L || typeof L.map !== 'function') return

        // Inicializa mapa se ainda não existir
        if (!mapInstanceRef.current) {
          const map = L.map(mapContainerRef.current, {
            center: [latest.current.lat, latest.current.lng],
            zoom: 15,
            zoomControl: true,
          })

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap',
            maxZoom: 19,
          }).addTo(map)

          // Ícone customizado vermelho para entrega Loyola's
          const customIcon = L.divIcon({
            className: 'custom-map-pin',
            html: `<div style="background-color: #E10600; width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2px solid #FFFFFF; box-shadow: 0 4px 10px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center;">
                  <div style="width: 10px; height: 10px; background-color: #FFFFFF; border-radius: 50%;"></div>
                 </div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 28],
          })

          const marker = L.marker([latest.current.lat, latest.current.lng], {
            draggable: !latest.current.disabled,
            opacity:latest.current.hasLocation?1:0,
            icon: customIcon,
          }).addTo(map)

          marker.on('dragend', () => {
            const pos = marker.getLatLng()
            if(!latest.current.disabled)latest.current.onChangeCoords(pos.lat, pos.lng)
          })

          map.on('click', (e: any) => {
            if (latest.current.disabled) return
            marker.setLatLng(e.latlng)
            latest.current.onChangeCoords(e.latlng.lat, e.latlng.lng)
          })

          mapInstanceRef.current = map
          markerInstanceRef.current = marker
        }
      } catch (err) {
        console.warn('Não foi possível inicializar o Leaflet Map:', err)
      }
    }

    loadLeaflet().catch(console.error)

    return () => {
      isMounted = false
      mapInstanceRef.current?.remove()
      mapInstanceRef.current=null
      markerInstanceRef.current=null
    }
  }, [])

  useEffect(()=>{
    const marker=markerInstanceRef.current,map=mapInstanceRef.current
    if(!marker||!map)return
    marker.setOpacity(hasLocation?1:0)
    const current=marker.getLatLng()
    if(hasLocation&&(current.lat!==lat||current.lng!==lng)){marker.setLatLng([lat,lng]);map.panTo([lat,lng])}
    if(disabled)marker.dragging?.disable();else marker.dragging?.enable()
  },[lat,lng,disabled,hasLocation])

  return (
    <div aria-label="Mapa do endereço de entrega" data-delivery-lat={hasLocation?lat:undefined} data-delivery-lng={hasLocation?lng:undefined} className="relative w-full rounded-xl overflow-hidden border border-[#27272A] bg-zinc-950 shadow-inner">
      <div ref={mapContainerRef} className="w-full h-48 sm:h-56 z-0" />
      <div className="absolute top-2 left-2 z-10 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded text-[11px] text-zinc-300 border border-white/10 pointer-events-none">
        {hasLocation?'Arraste o pino para refinar seu local exato':'Preencha o endereço ou clique no local da entrega'}
      </div>
    </div>
  )
}

