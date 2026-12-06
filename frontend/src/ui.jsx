import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CircleCheck, Info, LoaderCircle, TriangleAlert } from 'lucide-react'
import { statusLabels } from './navigation'

export function useResource(load) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  useEffect(() => {
    let active = true
    setState({ data: null, error: null, loading: true })
    if (load) {
      load().then(
        data => active && setState({ data, error: null, loading: false }),
        error => active && setState({ data: null, error, loading: false }),
      )
    }
    return () => { active = false }
  }, [load])
  return state
}

export function useAction() {
  const [state, setState] = useState({ pending: false, error: null, data: null })
  const running = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const run = async (task, onSuccess) => {
    if (running.current) return
    running.current = true
    setState(previous => ({ ...previous, pending: true, error: null }))
    try {
      const data = await task()
      if (!mounted.current) return
      onSuccess?.(data)
      setState({ pending: false, data, error: null })
    } catch (error) {
      if (mounted.current) setState({ pending: false, data: null, error })
    } finally {
      running.current = false
    }
  }
  const clear = () => {
    if (!running.current) setState({ pending: false, error: null, data: null })
  }
  return { ...state, run, clear }
}

export function Badge({ status }) {
  return <span className={`badge ${status}`}><span className="badge-dot" />{statusLabels[status]}</span>
}

export function IconTile({ icon: Icon, tone = 'amber' }) {
  return <span className={`icon-tile ${tone}`}><Icon size={19} aria-hidden="true" /></span>
}

export function PageHead({ title, status, description, icon, tone }) {
  return <header className="page-head">
    {icon && <IconTile icon={icon} tone={tone} />}
    <div><h1>{title}</h1><p>{description}</p></div>
    <Badge status={status} />
  </header>
}

export function Panel({ title, description, action, children, className = '', ...props }) {
  return <section className={`panel ${className}`} {...props}>
    {(title || action) && <div className="panel-head">
      <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}
    </div>}
    {children}
  </section>
}

export function Notice({ tone = 'info', title, children }) {
  const Icon = { info: Info, warn: TriangleAlert, danger: AlertTriangle, success: CircleCheck }[tone]
  return <div className={`notice ${tone}`} role={tone === 'danger' ? 'alert' : undefined}>
    <Icon size={18} aria-hidden="true" />
    <div>{title && <strong>{title}</strong>}{children && <div>{children}</div>}</div>
  </div>
}

export function Loading({ children = 'Loading…' }) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={17} aria-hidden="true" />{children}</div>
}

export function ActionError({ error, fieldNames = [] }) {
  if (!error) return null
  const extra = Object.entries(error.fields || {}).filter(([field]) => !fieldNames.includes(field))
  return <Notice tone="danger" title={error.message}>
    {extra.map(([key, message]) => <div key={key}>{message}</div>)}
  </Notice>
}

export function Field({ name, label, help, error, options, as, ...props }) {
  const describedBy = [help && `${name}-help`, error && `${name}-error`].filter(Boolean).join(' ')
  const inputProps = { id: name, name, 'aria-describedby': describedBy || undefined, 'aria-invalid': error ? true : undefined, ...props }
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    {options ? <select {...inputProps}><option value="">Choose an option</option>
      {options.map(option => {
        const [value, text] = Array.isArray(option) ? option : [option, option]
        return <option key={value} value={value}>{text}</option>
      })}
    </select> : as === 'textarea' ? <textarea {...inputProps} /> : <input {...inputProps} />}
    {help && <small id={`${name}-help`}>{help}</small>}
    {error && <small className="field-error" id={`${name}-error`}>{error}</small>}
  </div>
}

export function List({ items }) {
  return <ul className="item-list">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
}

export function SampleButtons({ items, onSelect, label = 'Fictional samples', disabled }) {
  return <div className="samples"><span>{label}</span><div>
    {items.map(item => <button className="btn btn-soft btn-small" type="button" disabled={disabled}
      key={item.label} onClick={() => onSelect(item)}>{item.label}</button>)}
  </div></div>
}

export function FormButton({ pending, busyText = 'Working…', icon: Icon, children, ...props }) {
  return <button type="submit" className="btn btn-primary" disabled={pending} {...props}>
    {pending ? <LoaderCircle className="spin" size={17} /> : Icon && <Icon size={17} aria-hidden="true" />}
    {pending ? busyText : children}
  </button>
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
