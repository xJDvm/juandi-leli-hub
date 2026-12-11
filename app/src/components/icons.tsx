/**
 * Íconos de la app: todos vienen de Phosphor (https://phosphoricons.com), una sola familia.
 * Cada ícono tiene variante de contorno ("regular") y rellena ("fill"); la barra inferior usa la
 * rellena para la sección activa, como las apps nativas. Aquí solo se les da nombre según su uso,
 * para cambiar un ícono en un único lugar.
 */
import {
  Airplane,
  ArrowSquareOut,
  Bell,
  BookOpenText,
  CalendarDots,
  Camera,
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  Clock,
  Coffee,
  DiceFive,
  DotsThreeOutline,
  FilmSlate,
  ForkKnife,
  GitCommit,
  Gift,
  Heart,
  House,
  Key,
  ListChecks,
  MagnifyingGlass,
  MapPin,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  Quotes,
  Shuffle,
  Sparkle,
  SquaresFour,
  Star,
  Tree,
  User,
  Wallet,
  Wine,
  X,
  type Icon as PhosphorIcon,
  type IconWeight,
} from '@phosphor-icons/react'

export type IconProps = { weight?: IconWeight }

const icon = (Icon: PhosphorIcon, fallback: IconWeight = 'regular') => {
  const C = ({ weight }: IconProps = {}) => <Icon aria-hidden="true" weight={weight ?? fallback} />
  C.displayName = Icon.displayName
  return C
}

export const IconFilm = icon(FilmSlate)
export const IconDice = icon(DiceFive)
export const IconChart = icon(ChartBar)
export const IconQuote = icon(Quotes)
export const IconPlus = icon(Plus, 'bold')
export const IconClose = icon(X, 'bold')
export const IconKey = icon(Key)
/** Corazón relleno (marca de la app). */
export const IconHeart = icon(Heart, 'fill')
export const IconHeartLine = icon(Heart)
export const IconEdit = icon(PencilSimple)
export const IconHome = icon(House)
export const IconSpark = icon(Sparkle, 'fill')
export const IconBack = icon(CaretLeft, 'bold')
export const IconCalendar = icon(CalendarDots)
export const IconPin = icon(MapPin)
export const IconFork = icon(ForkKnife)
export const IconCup = icon(Coffee)
export const IconGlass = icon(Wine)
export const IconTree = icon(Tree)
export const IconPlane = icon(Airplane)
export const IconGift = icon(Gift)
export const IconExternal = icon(ArrowSquareOut)
export const IconSearch = icon(MagnifyingGlass)
export const IconStar = icon(Star)
export const IconUser = icon(User)
export const IconList = icon(ListChecks)
export const IconCheck = icon(Check, 'bold')
export const IconCamera = icon(Camera)
export const IconWallet = icon(Wallet)
export const IconBook = icon(BookOpenText)
export const IconSend = icon(PaperPlaneTilt)
export const IconBell = icon(Bell)
export const IconChevronLeft = icon(CaretLeft, 'bold')
export const IconChevronRight = icon(CaretRight, 'bold')
export const IconShuffle = icon(Shuffle)
export const IconGrid = icon(SquaresFour)
export const IconTimeline = icon(GitCommit)
export const IconClock = icon(Clock)
export const IconMore = icon(DotsThreeOutline, 'fill')
