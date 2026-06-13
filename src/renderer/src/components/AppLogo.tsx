import logoImg from '../assets/logo.png'

export default function AppLogo({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={logoImg}
      alt="Umer's Invoice Manager"
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: 'contain'
      }}
    />
  )
}
