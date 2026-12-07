import { useEffect, useRef, useState } from 'react'
import master from '../../Assets/banner.png'

const width = 1914
const height = 822
const frameInterval = 1000 / 60
const clamp = (value: number) => Math.max(0, Math.min(1, value))

function surface(alpha = true) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha })
  if (!context) throw new Error('Canvas unavailable')
  return context
}

function separate(image: HTMLImageElement) {
  const source = surface()
  source.drawImage(image, 0, 0)
  const pixels = source.getImageData(0, 0, width, height).data
  const layers = [surface(false), surface(), surface(), surface()]
  const [base, rain, arc, foreground] = layers.map(layer => layer.createImageData(width, height))

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      // Keep the frame, title, underline, and the flare's surrounding bloom together.
      const frame = clamp(Math.min(x - 238, 1703 - x, y - 264, 526 - y) / 12)
      const flare = clamp(1 - Math.hypot((x - 957) / 320, (y - 510) / 55))
      const front = Math.max(frame, flare)
      const horizon = 865 - 129 * ((x - 957) / 957) ** 2
      const glow = clamp((85 - Math.abs(y - horizon)) / 55)
      let rainAlpha = 0
      let arcAlpha = 0
      let foregroundAlpha = 0

      for (let channel = 0; channel < 3; channel++) {
        const value = pixels[i + channel]
        const fixed = Math.round(value * front)
        const light = Math.round((value - fixed) * glow)
        const remaining = value - fixed - light
        // Estimate the smooth background from pixels on both sides of the glyph track.
        const left = (y * width + Math.max(0, x - 27)) * 4 + channel
        const right = (y * width + Math.min(width - 1, x + 27)) * 4 + channel
        const dark = Math.min(remaining, pixels[left], pixels[right])

        base.data[i + channel] = dark
        rain.data[i + channel] = remaining - dark
        arc.data[i + channel] = light
        foreground.data[i + channel] = fixed
        rainAlpha = Math.max(rainAlpha, remaining - dark)
        arcAlpha = Math.max(arcAlpha, light)
        foregroundAlpha = Math.max(foregroundAlpha, fixed)
      }

      base.data[i + 3] = 255
      // Normalize to straight alpha. Additive compositing reconstructs the original RGB.
      for (const [layer, alpha] of [[rain, rainAlpha], [arc, arcAlpha], [foreground, foregroundAlpha]] as const) {
        layer.data[i + 3] = alpha
        if (alpha) {
          for (let channel = 0; channel < 3; channel++) {
            layer.data[i + channel] = Math.round(layer.data[i + channel] * 255 / alpha)
          }
        }
      }
    }
  }

  layers.forEach((layer, index) => layer.putImageData([base, rain, arc, foreground][index], 0, 0))
  return layers.map(layer => layer.canvas)
}

// Strip boundaries fall between the prominent original glyph tracks.
const boundaries = [0, 63, 137, 245, 305, 375, 480, 582, 690, 808, 904, 1005, 1085, 1176, 1281, 1378, 1468, 1576, 1730, 1810, width]
const sliceEdges = [0, 314, 350, 399, 446, 498, 523, height]
const bursts = [1.7, 5.1, 9.6, 12.4]

export default function LandingArtwork() {
  const imageRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const image = imageRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (!image || !canvas || !context) return

    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const freeze = import.meta.env.DEV && new URLSearchParams(location.search).has('freeze')
    let layers: HTMLCanvasElement[] | undefined
    let frame = 0
    let previous = 0
    let next = 0
    let elapsed = 0
    let disposed = false

    const draw = (time: number) => {
      if (!layers) return
      const [base, rain, arc, foreground] = layers
      context.globalCompositeOperation = 'copy'
      context.drawImage(base, 0, 0)
      context.globalCompositeOperation = 'lighter'

      context.save()
      if (time) {
        context.beginPath()
        context.rect(0, 0, width, height)
        context.rect(250, 278, 1440, 232)
        context.clip('evenodd')
      }
      for (let column = 0; column < boundaries.length - 1; column++) {
        const x = boundaries[column]
        const size = boundaries[column + 1] - x
        const phase = (time * (19 + (column * 13) % 29) + (time ? column * 83 : 0)) % (height + 100)
        const wrap = phase - height - 100
        context.drawImage(rain, x, 0, size, height, x, phase, size, height)
        if (wrap > -height) context.drawImage(rain, x, 0, size, height, x, wrap, size, height)
      }

      context.restore()
      context.globalAlpha = 1 - .18 * (1 - Math.cos(time * Math.PI / 3)) / 2
      context.drawImage(arc, 0, 0)
      context.globalAlpha = 1

      const cycle = time % 16
      const burst = bursts.find(start => cycle >= start && cycle < start + .14)
      if (burst === undefined) {
        context.drawImage(foreground, 0, 0)
      } else {
        const step = Math.floor((cycle - burst) / .035)
        for (let slice = 0; slice < sliceEdges.length - 1; slice++) {
          const y = sliceEdges[slice]
          const size = sliceEdges[slice + 1] - y
          const shift = ((slice * 3 + step * 5) % 11) - 5
          context.drawImage(foreground, 0, y, width, size, shift, y, width, size)
        }
      }
    }

    const tick = (now: number) => {
      if (!next) next = now
      if (now >= next - .75) {
        elapsed += previous ? Math.min(now - previous, 100) : 0
        draw(.001 + elapsed / 1000)
        previous = now
        next += frameInterval
        if (now - next > frameInterval) next = now + frameInterval
      }
      frame = requestAnimationFrame(tick)
    }

    const sync = () => {
      cancelAnimationFrame(frame)
      previous = next = 0
      if (!layers || preference.matches || document.hidden) return
      if (freeze) draw(0)
      else frame = requestAnimationFrame(tick)
    }

    const prepare = async () => {
      try {
        await image.decode()
        if (disposed || preference.matches || layers) return
        layers = separate(image)
        draw(0)
        setReady(true)
        sync()
      } catch {
        // The original artwork remains visible when decoding or canvas setup fails.
      }
    }

    const resize = () => {
      const targetWidth = freeze ? width : Math.min(width, Math.round(canvas.clientWidth))
      if (!targetWidth || canvas.width === targetWidth) return
      canvas.width = targetWidth
      canvas.height = Math.max(1, Math.round(targetWidth * height / width))
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
      draw(freeze ? 0 : .001 + elapsed / 1000)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    const onPreference = () => {
      sync()
      if (!preference.matches) void prepare()
    }
    void prepare()
    preference.addEventListener('change', onPreference)
    document.addEventListener('visibilitychange', sync)
    return () => {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      preference.removeEventListener('change', onPreference)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return <>
    <img ref={imageRef} className="landing-artwork" src={master} width={width} height={height} alt="" draggable={false} />
    <canvas ref={canvasRef} className="landing-composite" width={width} height={height} hidden={!ready} aria-hidden="true" />
  </>
}
