import {
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  CarFront,
  Clapperboard,
  Coffee,
  CreditCard,
  Droplet,
  Dumbbell,
  Flame,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Hotel,
  House,
  Landmark,
  Laptop,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Receipt,
  Scissors,
  Shapes,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Stethoscope,
  Tag,
  Ticket,
  TreePalm,
  Tv,
  Users,
  Utensils,
  Wifi,
  Wine,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { t } from '../i18n/t'

/** One icon a Category may wear: the slug api-service stores and the Spanish name a screen reader says. */
export interface CategoryIcon {
  slug: string
  icon: LucideIcon
  label: string
}

/**
 * Every icon offered for a Category, in the order of the picker. api-service accepts exactly
 * these slugs (`categories/icons.py`); a new icon goes in both lists in the same change.
 */
export const CATEGORY_ICONS: CategoryIcon[] = [
  { slug: 'house', icon: House, label: t('Casa') },
  { slug: 'utensils', icon: Utensils, label: t('Cubiertos') },
  { slug: 'car', icon: CarFront, label: t('Auto') },
  { slug: 'zap', icon: Zap, label: t('Electricidad') },
  { slug: 'heart-pulse', icon: HeartPulse, label: t('Salud') },
  { slug: 'clapperboard', icon: Clapperboard, label: t('Cine') },
  { slug: 'graduation-cap', icon: GraduationCap, label: t('Estudios') },
  { slug: 'shapes', icon: Shapes, label: t('Figuras') },
  { slug: 'tag', icon: Tag, label: t('Etiqueta') },
  { slug: 'shopping-bag', icon: ShoppingBag, label: t('Bolsa de compras') },
  { slug: 'shopping-cart', icon: ShoppingCart, label: t('Carrito de supermercado') },
  { slug: 'shirt', icon: Shirt, label: t('Ropa') },
  { slug: 'paw-print', icon: PawPrint, label: t('Huella de mascota') },
  { slug: 'plane', icon: Plane, label: t('Avión') },
  { slug: 'sparkles', icon: Sparkles, label: t('Cuidado personal') },
  { slug: 'tv', icon: Tv, label: t('Televisor') },
  { slug: 'gift', icon: Gift, label: t('Regalo') },
  { slug: 'shield-check', icon: ShieldCheck, label: t('Escudo') },
  { slug: 'coffee', icon: Coffee, label: t('Café') },
  { slug: 'pizza', icon: Pizza, label: t('Pizza') },
  { slug: 'wine', icon: Wine, label: t('Copa de vino') },
  { slug: 'dumbbell', icon: Dumbbell, label: t('Gimnasio') },
  { slug: 'baby', icon: Baby, label: t('Bebé') },
  { slug: 'fuel', icon: Fuel, label: t('Combustible') },
  { slug: 'bus', icon: Bus, label: t('Autobús') },
  { slug: 'bike', icon: Bike, label: t('Bicicleta') },
  { slug: 'smartphone', icon: Smartphone, label: t('Teléfono') },
  { slug: 'wifi', icon: Wifi, label: t('Internet') },
  { slug: 'laptop', icon: Laptop, label: t('Computadora') },
  { slug: 'gamepad', icon: Gamepad2, label: t('Videojuegos') },
  { slug: 'music', icon: Music, label: t('Música') },
  { slug: 'book', icon: BookOpen, label: t('Libro') },
  { slug: 'pill', icon: Pill, label: t('Medicinas') },
  { slug: 'stethoscope', icon: Stethoscope, label: t('Médico') },
  { slug: 'scissors', icon: Scissors, label: t('Tijeras') },
  { slug: 'wrench', icon: Wrench, label: t('Reparaciones') },
  { slug: 'sofa', icon: Sofa, label: t('Muebles') },
  { slug: 'landmark', icon: Landmark, label: t('Banco') },
  { slug: 'credit-card', icon: CreditCard, label: t('Tarjeta') },
  { slug: 'piggy-bank', icon: PiggyBank, label: t('Alcancía') },
  { slug: 'briefcase', icon: Briefcase, label: t('Trabajo') },
  { slug: 'users', icon: Users, label: t('Familia') },
  { slug: 'heart', icon: Heart, label: t('Corazón') },
  { slug: 'palm-tree', icon: TreePalm, label: t('Vacaciones') },
  { slug: 'ticket', icon: Ticket, label: t('Boleto') },
  { slug: 'droplet', icon: Droplet, label: t('Agua') },
  { slug: 'flame', icon: Flame, label: t('Gas') },
  { slug: 'package', icon: Package, label: t('Paquete') },
  { slug: 'receipt', icon: Receipt, label: t('Recibo') },
  { slug: 'hotel', icon: Hotel, label: t('Hotel') },
]

/** The icon a new Category wears until the User picks another. */
export const DEFAULT_ICON = 'tag'

const bySlug = new Map(CATEGORY_ICONS.map((option) => [option.slug, option.icon]))

/** The icon of a slug; one this version does not know wears the generic tag instead of breaking the screen. */
export const iconBySlug = (slug: string | null | undefined): LucideIcon => (slug ? bySlug.get(slug) : undefined) ?? Tag
