import { useId, type ReactNode } from 'react'

/**
 * A label above its control. The label sits beside the control rather than
 * around it, so a select's options don't become part of its name.
 */
export function Field({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: (id: string) => ReactNode
}) {
  const id = useId()
  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  )
}
