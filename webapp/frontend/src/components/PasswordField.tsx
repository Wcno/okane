import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { TextField } from './TextField'
import { t } from '../i18n/t'

type PasswordProps = Omit<ComponentProps<typeof TextField>, 'type' | 'endAction'>

export function PasswordField(props: PasswordProps) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      endAction={
        <button
          type="button"
          aria-controls={props.id}
          className="absolute inset-y-0 right-0 grid size-[44px] place-items-center rounded-xl text-ink-2 hover:text-ink focus-visible:-outline-offset-4"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setVisible((shown) => !shown)}
        >
          <Icon size={19} aria-hidden="true" />
          <span className="sr-only">{visible ? t('Ocultar contraseña') : t('Mostrar contraseña')}</span>
        </button>
      }
    />
  )
}
