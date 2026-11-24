"use client"
import { m, useInView } from "framer-motion"
import { useRef } from "react"
import { cn } from "@/lib/utils"

interface TimelineContentProps {
  children: React.ReactNode
  animationNum: number
  timelineRef?: React.RefObject<HTMLDivElement | null>
  customVariants?: {
    visible: (i: number) => Record<string, unknown>
    hidden: Record<string, unknown>
  }
  className?: string
  as?: "div" | "p" | "span" | "article"
}

export function TimelineContent({
  children,
  animationNum,
  customVariants,
  className,
  as: Tag = "div",
}: TimelineContentProps) {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { margin: "-100px 0px -100px 0px" })

  const defaultVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.15,
        duration: 0.6,
      },
    }),
  }

  const variants = customVariants || defaultVariants

  return (
    <Tag
      ref={ref}
      className={cn(className)}
    >
      <m.div
        custom={animationNum}
        initial="hidden"
        animate={isInView ? "visible" : "hidden"}
        variants={variants as any}
      >
        {children}
      </m.div>
    </Tag>
  )
}
