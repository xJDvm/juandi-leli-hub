/**
 * Íconos de la app: todos vienen de lucide-react (https://lucide.dev), una sola familia con el
 * mismo grosor y estilo. Aquí solo se les da nombre según su uso, para cambiar un ícono en un
 * único lugar.
 */
import {
  Bell,
  BookHeart,
  CalendarDays,
  Camera,
  ChartColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Dices,
  Ellipsis,
  ExternalLink,
  Film,
  Gift,
  GitCommitVertical,
  Heart,
  House,
  KeyRound,
  LayoutGrid,
  ListChecks,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Quote,
  Search,
  Send,
  Shuffle,
  Sparkles,
  Star,
  Trees,
  User,
  UtensilsCrossed,
  Wallet,
  Wine,
  X,
  type LucideIcon,
} from 'lucide-react'

const icon = (Icon: LucideIcon, props: { fill?: string; strokeWidth?: number } = {}) => {
  const C = () => <Icon aria-hidden="true" strokeWidth={props.strokeWidth ?? 1.9} fill={props.fill ?? 'none'} />
  C.displayName = Icon.displayName
  return C
}

export const IconFilm = icon(Film)
export const IconDice = icon(Dices)
export const IconChart = icon(ChartColumn)
export const IconQuote = icon(Quote)
export const IconPlus = icon(Plus, { strokeWidth: 2.2 })
export const IconClose = icon(X)
export const IconKey = icon(KeyRound)
/** Corazón relleno (marca de la app). */
export const IconHeart = icon(Heart, { fill: 'currentColor', strokeWidth: 0 })
export const IconHeartLine = icon(Heart)
export const IconEdit = icon(Pencil)
export const IconHome = icon(House)
export const IconSpark = icon(Sparkles)
export const IconBack = icon(ChevronLeft, { strokeWidth: 2.2 })
export const IconCalendar = icon(CalendarDays)
export const IconPin = icon(MapPin)
export const IconFork = icon(UtensilsCrossed)
export const IconCup = icon(Coffee)
export const IconGlass = icon(Wine)
export const IconTree = icon(Trees)
export const IconPlane = icon(Plane)
export const IconGift = icon(Gift)
export const IconExternal = icon(ExternalLink)
export const IconSearch = icon(Search)
export const IconStar = icon(Star)
export const IconUser = icon(User)
export const IconList = icon(ListChecks)
export const IconCheck = icon(Check, { strokeWidth: 3 })
export const IconCamera = icon(Camera)
export const IconWallet = icon(Wallet)
export const IconBook = icon(BookHeart)
export const IconSend = icon(Send)
export const IconBell = icon(Bell)
export const IconChevronLeft = icon(ChevronLeft, { strokeWidth: 2.2 })
export const IconChevronRight = icon(ChevronRight, { strokeWidth: 2.2 })
export const IconShuffle = icon(Shuffle)
export const IconGrid = icon(LayoutGrid)
export const IconTimeline = icon(GitCommitVertical)
export const IconClock = icon(Clock)
export const IconMore = icon(Ellipsis, { strokeWidth: 2.4 })
