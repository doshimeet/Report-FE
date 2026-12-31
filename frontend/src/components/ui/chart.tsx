/**
 * Local changes to the shadcn `chart` component (keep when re-running `shadcn add --overwrite`):
 * 1. R-25: `ChartStyle` used dangerouslySetInnerHTML. Removed. Series colours are now set as
 *    CSS variables (`--color-<key>`) through the container's `style` prop.
 * 2. R-01: the default tooltip row used `toLocaleString()`. It now renders through `ClaimValue`.
 * 3. The `theme` (light/dark) option is removed from `ChartConfig`: FOUNDATIONS defines no dark theme.
 * 4. Removed "use client" (Pages Router).
 * 5. R-21: the chart svg is keyboard focusable (Recharts accessibilityLayer) but the default hid its
 *    outline. A focus-visible outline is restored on `.recharts-surface`.
 * 6. The chart's size comes from `useBoxSize`, not from Recharts, which measures the zoomed size of the box first
 *    and drew each chart twice on the canvas and beside the chat (owner request 2026-12-28).
 * 7. The tooltip is drawn over the page, not in the chart. In the chart it was placed by its zoomed size, stuck out
 *    of the widget and gave it a scrollbar, which made the chart smaller, moved the tooltip back and took the
 *    scrollbar away again: it flickered for as long as the mouse was there (owner report 2026-12-31).
 * This file is the chart wrapper that R-28 allows to import Recharts.
 */
import * as React from "react"
import { cn } from "cn"
import * as RechartsPrimitive from "recharts"
import type { TooltipValueType } from "recharts"

import { ClaimValue } from "@/components/ui/claim-value"
import { useBoxSize } from "@/components/ui/use-box-size"

type TooltipNameType = number | string

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    icon?: React.ComponentType
    color?: string
  }
>

type ChartContextProps = {
  config: ChartConfig
  colorVars: React.CSSProperties
  box: React.RefObject<HTMLDivElement | null>
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

function ChartContainer({
  id,
  className,
  children,
  config,
  style,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ComponentProps<
    typeof RechartsPrimitive.ResponsiveContainer
  >["children"]
}) {
  const box = React.useRef<HTMLDivElement>(null)
  const size = useBoxSize(box)
  const uniqueId = React.useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`
  const colorVars = Object.fromEntries(
    Object.entries(config).flatMap(([key, item]) =>
      item.color ? [[`--color-${key}`, item.color]] : []
    )
  ) as React.CSSProperties

  return (
    <ChartContext.Provider value={{ config, colorVars, box }}>
      <div
        style={{ ...colorVars, ...style }}
        data-slot="chart"
        data-chart={chartId}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden [&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-solid [&_.recharts-surface:focus-visible]:outline-offset-2 [&_.recharts-surface:focus-visible]:outline-ring",
          className
        )}
        {...props}
      >
        <div ref={box} className="h-full w-full min-w-0">
          {/* No size of its own, so the chart never holds its box open. */}
          <div className="h-0 w-0 overflow-visible">
            {size ? (
              <RechartsPrimitive.ResponsiveContainer width={size.width} height={size.height}>
                {children}
              </RechartsPrimitive.ResponsiveContainer>
            ) : null}
          </div>
        </div>
      </div>
    </ChartContext.Provider>
  )
}

const TOOLTIP_GAP = 10

// Beside the pointer, on the side where the window has room, at its own size at any zoom of the canvas.
function OverPage({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  const { box, colorVars } = useChart()
  const own = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const tip = own.current
    const chart = box.current
    if (!tip || !chart) return
    const place = chart.getBoundingClientRect()
    const zoom = chart.offsetWidth ? place.width / chart.offsetWidth : 1
    const at = { x: place.left + x * zoom, y: place.top + y * zoom }
    const beside = at.x + TOOLTIP_GAP + tip.offsetWidth
    const left = beside > window.innerWidth ? at.x - TOOLTIP_GAP - tip.offsetWidth : at.x + TOOLTIP_GAP
    const top = Math.min(at.y + TOOLTIP_GAP, window.innerHeight - tip.offsetHeight)
    tip.style.left = `${Math.max(0, left)}px`
    tip.style.top = `${Math.max(0, top)}px`
  })
  return (
    <div ref={own} data-chart-tooltip style={colorVars} className="pointer-events-none fixed top-0 left-0 z-50 w-max max-w-80">
      {children}
    </div>
  )
}

function ChartTooltip({
  content,
  ...props
}: Omit<React.ComponentProps<typeof RechartsPrimitive.Tooltip>, "content" | "portal"> & {
  content: React.ReactElement<React.ComponentProps<typeof ChartTooltipContent>>
}) {
  return (
    <RechartsPrimitive.Tooltip
      {...props}
      portal={document.body}
      content={(shown) =>
        shown.active && shown.payload?.length ? (
          <OverPage x={shown.coordinate?.x ?? 0} y={shown.coordinate?.y ?? 0}>
            {React.cloneElement(content, shown as React.ComponentProps<typeof ChartTooltipContent>)}
          </OverPage>
        ) : null
      }
    />
  )
}

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = "dot",
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  color,
  nameKey,
  labelKey,
}: React.ComponentProps<typeof RechartsPrimitive.Tooltip> &
  React.ComponentProps<"div"> & {
    hideLabel?: boolean
    hideIndicator?: boolean
    indicator?: "line" | "dot" | "dashed"
    nameKey?: string
    labelKey?: string
  } & Omit<
    RechartsPrimitive.DefaultTooltipContentProps<
      TooltipValueType,
      TooltipNameType
    >,
    "accessibilityLayer"
  >) {
  const { config } = useChart()

  const tooltipLabel = React.useMemo(() => {
    if (hideLabel || !payload?.length) {
      return null
    }

    const [item] = payload
    const key = `${labelKey ?? item?.dataKey ?? item?.name ?? "value"}`
    const itemConfig = getPayloadConfigFromPayload(config, item, key)
    const value =
      !labelKey && typeof label === "string"
        ? (config[label]?.label ?? label)
        : itemConfig?.label

    if (labelFormatter) {
      return (
        <div className={cn("font-medium", labelClassName)}>
          {labelFormatter(value, payload)}
        </div>
      )
    }

    if (!value) {
      return null
    }

    return <div className={cn("font-medium", labelClassName)}>{value}</div>
  }, [
    label,
    labelFormatter,
    payload,
    hideLabel,
    labelClassName,
    config,
    labelKey,
  ])

  if (!active || !payload?.length) {
    return null
  }

  const nestLabel = payload.length === 1 && indicator !== "dot"

  return (
    <div
      className={cn(
        "grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl",
        className
      )}
    >
      {!nestLabel ? tooltipLabel : null}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== "none")
          .map((item, index) => {
            const key = `${nameKey ?? item.name ?? item.dataKey ?? "value"}`
            const itemConfig = getPayloadConfigFromPayload(config, item, key)
            const indicatorColor = color ?? item.payload?.fill ?? item.color

            return (
              <div
                key={index}
                className={cn(
                  "flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground",
                  indicator === "dot" && "items-center"
                )}
              >
                {formatter && item?.value !== undefined && item.name ? (
                  formatter(item.value, item.name, item, index, item.payload)
                ) : (
                  <>
                    {itemConfig?.icon ? (
                      <itemConfig.icon />
                    ) : (
                      !hideIndicator && (
                        <div
                          className={cn(
                            "shrink-0 rounded-[2px] border-(--color-border) bg-(--color-bg)",
                            {
                              "h-2.5 w-2.5": indicator === "dot",
                              "w-1": indicator === "line",
                              "w-0 border-[1.5px] border-dashed bg-transparent":
                                indicator === "dashed",
                              "my-0.5": nestLabel && indicator === "dashed",
                            }
                          )}
                          style={
                            {
                              "--color-bg": indicatorColor,
                              "--color-border": indicatorColor,
                            } as React.CSSProperties
                          }
                        />
                      )
                    )}
                    <div
                      className={cn(
                        "flex flex-1 justify-between leading-none",
                        nestLabel ? "items-end" : "items-center"
                      )}
                    >
                      <div className="grid gap-1.5">
                        {nestLabel ? tooltipLabel : null}
                        <span className="text-muted-foreground">
                          {itemConfig?.label ?? item.name}
                        </span>
                      </div>
                      {item.value != null && (
                        <span className="font-mono font-medium text-foreground tabular-nums">
                          {typeof item.value === "number" ? (
                            <ClaimValue value={item.value} />
                          ) : (
                            String(item.value)
                          )}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}

const ChartLegend = RechartsPrimitive.Legend

function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = "bottom",
  nameKey,
}: React.ComponentProps<"div"> & {
  hideIcon?: boolean
  nameKey?: string
} & RechartsPrimitive.DefaultLegendContentProps) {
  const { config } = useChart()

  if (!payload?.length) {
    return null
  }

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-4 gap-y-1",
        verticalAlign === "top" ? "pb-3" : "pt-3",
        className
      )}
    >
      {payload
        .filter((item) => item.type !== "none")
        .map((item, index) => {
          const key = `${nameKey ?? item.dataKey ?? "value"}`
          const itemConfig = getPayloadConfigFromPayload(config, item, key)

          return (
            <div
              key={index}
              className={cn(
                "flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground"
              )}
            >
              {itemConfig?.icon && !hideIcon ? (
                <itemConfig.icon />
              ) : (
                <div
                  className="h-2 w-2 shrink-0 rounded-[2px]"
                  style={{
                    backgroundColor: item.color,
                  }}
                />
              )}
              {itemConfig?.label}
            </div>
          )
        })}
    </div>
  )
}

function getPayloadConfigFromPayload(
  config: ChartConfig,
  payload: unknown,
  key: string
) {
  if (typeof payload !== "object" || payload === null) {
    return undefined
  }

  const payloadPayload =
    "payload" in payload &&
    typeof payload.payload === "object" &&
    payload.payload !== null
      ? payload.payload
      : undefined

  let configLabelKey: string = key

  if (
    key in payload &&
    typeof payload[key as keyof typeof payload] === "string"
  ) {
    configLabelKey = payload[key as keyof typeof payload] as string
  } else if (
    payloadPayload &&
    key in payloadPayload &&
    typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
  ) {
    configLabelKey = payloadPayload[
      key as keyof typeof payloadPayload
    ] as string
  }

  return configLabelKey in config ? config[configLabelKey] : config[key]
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
}
