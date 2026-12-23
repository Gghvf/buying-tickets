import { reactive, ref } from 'vue'

export interface Movie {
  id: number
  title: string
  rating: string
  year: number
  genres: string
  country: string
  duration: string
  age: string
  poster: string
  hero?: string
  trailer?: string
  premiere?: string
  cast?: string
  description?: string
  rentalStart: string
  rentalEnd: string
  rentalDays: number
}

export interface Seat {
  row: number
  num: number
  type: 'place' | 'comfort'
  price: number
  tariff: string
}

export interface Order {
  movieId: number
  date: string
  time: string
  seats: Seat[]
  email: string
  phone: string
}

export interface Ticket extends Order {
  id: number
  total: number
  hall?: string
  refunded?: boolean
}

export interface Account {
  name: string
  phone: string
  password: string
  role?: 'admin'
}

export interface Filters {
  genres: string[]
  ages: string[]
  durations: string[]
  countries: string[]
  ratings: string[]
}

export interface ScheduleItem {
  id: number
  movieId: number
  date: string
  time: string
  hall: string
}

export interface StatItem {
  movieId: number
  tickets: number
  revenue: number
}

export function asset(path: string) {
  return import.meta.env.BASE_URL + path.slice(1)
}

export function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function plusDaysISO(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return isoDate(d)
}

export function daysBetween(start: string, end: string) {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1
}

export function durationMinutes(duration: string) {
  const parts = duration.match(/\d+/g)
  return parts ? Number(parts[0]) * 60 + Number(parts[1] ?? 0) : 120
}

export function minutesToTime(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

export function endTime(start: string, duration: string) {
  const [h, m] = start.split(':').map(Number)
  return minutesToTime((h * 60 + m + durationMinutes(duration)) % 1440)
}

export const MAX_RENTAL_DAYS = 31
export const DAY_OPEN = 600
export const DAY_CLOSE = 1440
export const CLEAN_GAP = 20

export const emptyFilters: Filters = { genres: [], ages: [], durations: [], countries: [], ratings: [] }

export const defaultUser: Account = { name: 'User123', phone: '+7 900 123-45-67', password: '12345678' }
export const defaultAdmin: Account = { name: 'Admin', phone: '8(000)000-00-00', password: 'admin123', role: 'admin' }

export const accounts = ref<Account[]>(
  JSON.parse(sessionStorage.getItem('accounts') || 'null') ?? [defaultUser, defaultAdmin],
)
export const user = ref<string | null>(sessionStorage.getItem('userName'))
export const userRole = ref<string | null>(sessionStorage.getItem('userRole'))

export function findAccount(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return accounts.value.find((a: Account) => a.phone.replace(/\D/g, '') === digits)
}

export function signIn(account: Account) {
  user.value = account.name
  userRole.value = account.role ?? 'user'
  sessionStorage.setItem('userName', account.name)
  sessionStorage.setItem('userRole', userRole.value)
}

export function signOut() {
  user.value = null
  userRole.value = null
  sessionStorage.removeItem('userName')
  sessionStorage.removeItem('userRole')
}

export function saveAccounts() {
  sessionStorage.setItem('accounts', JSON.stringify(accounts.value))
}

export const cinemaAddress = 'Владимир, просп. Ленина, 29'
export const seatPrices = { place: 400, comfort: 470 }
export const halls = ['Зал 1', 'Зал 2', 'Зал 3', 'Зал 4']

export const hallRows = [
  'pppppppppppppp',
  'pppppppppppppp',
  'pppppppppppppp',
  'ppccccccccccpp',
  'ppccccccccccpp',
  'ppccccccccccpp',
  'ppccccccccccpppp',
  'ppccccccccccpppp',
  'ppppccccccccccppppppp',
]
export const takenSeats = ['6-7', '6-8', '7-15', '7-16', '9-9', '9-10']

export const sessions = [
  { start: '12:40', end: '15:04' },
  { start: '15:30', end: '17:54' },
  { start: '18:20', end: '20:44' },
  { start: '21:10', end: '23:34' },
]

export function saveTicket(order: Order) {
  const tickets: Ticket[] = JSON.parse(sessionStorage.getItem('tickets') || '[]')
  tickets.push({ ...order, id: Date.now(), total: order.seats.reduce((sum, s) => sum + s.price, 0), hall: 'Зал 4' })
  sessionStorage.setItem('tickets', JSON.stringify(tickets))
  sessionStorage.removeItem('order')
}

export const pastTickets: Ticket[] = [
  {
    id: 1, movieId: 2, date: '20 октября 2026', time: '15:50', hall: 'Зал 7',
    seats: [{ row: 5, num: 6, type: 'comfort', price: 470, tariff: 'Взрослый' }],
    email: 'user@mail.ru', phone: '+7 900 123-45-67', total: 470,
  },
  {
    id: 2, movieId: 4, date: '12 октября 2026', time: '18:20', hall: 'Зал 2',
    seats: [{ row: 3, num: 8, type: 'place', price: 400, tariff: 'Взрослый' }],
    email: 'user@mail.ru', phone: '+7 900 123-45-67', total: 400,
  },
  {
    id: 3, movieId: 1, date: '05 октября 2026', time: '12:40', hall: 'Зал 4',
    seats: [
      { row: 4, num: 11, type: 'comfort', price: 470, tariff: 'Взрослый' },
      { row: 4, num: 12, type: 'comfort', price: 470, tariff: 'Взрослый' },
    ],
    email: 'user@mail.ru', phone: '+7 900 123-45-67', total: 940,
  },
]

const defaultMovies: Movie[] = [
  {
    id: 1,
    title: 'Битва моторов',
    rating: '8.0',
    year: 2026,
    genres: 'приключения, драма',
    country: 'Россия',
    duration: '2 ч 24 мин',
    age: '12+',
    poster: asset('/img/bitva-poster.png'),
    hero: asset('/img/bitva-hero.png'),
    trailer: asset('/img/bitva-trailer.png'),
    premiere: '08 октября 2026',
    cast: 'Иван Янковский, Юра Борисов, Паулина Андреева, Алексей Гуськов',
    description: 'Они мечтали создать первый российский серийный автомобиль. Чтобы спасти «Руссо-Балт», его создатели решаются на отчаянный шаг — покорить легендарное Ралли Монако.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 2,
    title: 'Проект «Конец света»',
    rating: '8.4',
    year: 2026,
    genres: 'фантастика, драма, комедия, приключения',
    country: 'США',
    duration: '2 ч 36 мин',
    age: '16+',
    poster: asset('/img/konec-poster.png'),
    description: 'Астронавт Райленд Грейс просыпается на корабле в другой звёздной системе без памяти о миссии. Чтобы спасти Землю от угасания Солнца, ему предстоит восстановить события и найти союзника в самых неожиданных обстоятельствах.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 3,
    title: 'Однажды на ближнем востоке',
    rating: '8.1',
    year: 2026,
    genres: 'комедия, драма',
    country: 'США',
    duration: '2 ч 10 мин',
    age: '16+',
    poster: asset('/img/film3-poster.png'),
    description: 'Двое незадачливых друзей волею судеб оказываются посреди чужой страны и пытаются вернуться домой, попадая из одной нелепой ситуации в другую.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 4,
    title: 'Холоп 3',
    rating: '7.8',
    year: 2026,
    genres: 'комедия',
    country: 'Россия',
    duration: '2 ч 00 мин',
    age: '12+',
    poster: asset('/img/comedy-1.png'),
    premiere: '22 октября 2026',
    cast: 'Милош Бикович, Аглая Тарасова, Иван Охлобыстин',
    description: 'Избалованный мажор Гриша снова проваливается в «прошлое»: на этот раз перевоспитание забрасывает его в эпоху Петра I, где ни деньги, ни связи не спасают от тяжёлой работы и настоящей дружбы.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 5,
    title: 'Очень страшное кино',
    rating: '7.0',
    year: 2026,
    genres: 'комедия',
    country: 'США',
    duration: '1 ч 35 мин',
    age: '18+',
    poster: asset('/img/comedy-2.png'),
    premiere: '12 июня 2026',
    cast: 'Марлон Уайанс, Шон Уайанс, Анна Фэрис, Реджина Холл',
    description: 'Синди и компания возвращаются: новая волна пародий на главные хиты кино и сериалов — от слэшеров до супергероики, с фирменным абсурдом и чёрным юмором.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 6,
    title: 'Человек-паук: Новый день',
    rating: '8.2',
    year: 2026,
    genres: 'фантастика, боевик, приключения',
    country: 'США',
    duration: '2 ч 15 мин',
    age: '12+',
    poster: asset('/img/fant-2.png'),
    premiere: '31 июля 2026',
    cast: 'Том Холланд, Зендея, Сэди Синк, Джон Бернтал',
    description: 'Питер Паркер начинает жизнь с чистого листа: мир забыл, кто скрывается под маской, но Нью-Йорк снова нуждается в герое — и у Человека-паука появляются неожиданные союзники.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
  {
    id: 7,
    title: 'Бэтмен 2',
    rating: '8.5',
    year: 2026,
    genres: 'фантастика, боевик, криминал, детектив',
    country: 'США',
    duration: '2 ч 30 мин',
    age: '16+',
    poster: asset('/img/novinki.png'),
    hero: asset('/img/novinki.png'),
    premiere: '02 октября 2026',
    cast: 'Роберт Паттинсон, Зои Кравиц, Джеффри Райт, Колин Фаррелл',
    description: 'Брюс Уэйн продолжает очищать Готэм от коррупции, но город погружается в хаос: после потопа на улицы выходит новый враг, который знает тайну семьи Уэйнов.',
    rentalStart: plusDaysISO(0),
    rentalEnd: plusDaysISO(30),
    rentalDays: 31,
  },
]

function loadMovies(): Movie[] {
  const stored = JSON.parse(sessionStorage.getItem('movies') || 'null') as Movie[] | null
  if (!stored) return defaultMovies
  return stored.map((m) => ({
    ...m,
    rentalStart: m.rentalStart ?? plusDaysISO(0),
    rentalEnd: m.rentalEnd ?? plusDaysISO(30),
    rentalDays: m.rentalDays ?? 31,
  }))
}

export const movies = reactive<Movie[]>(loadMovies())

export function saveMovies() {
  sessionStorage.setItem('movies', JSON.stringify(movies))
}

export const posterOptions = [
  '/img/bitva-poster.png',
  '/img/bitva-hero.png',
  '/img/bitva-trailer.png',
  '/img/konec-poster.png',
  '/img/film3-poster.png',
  '/img/comedy-1.png',
  '/img/comedy-2.png',
  '/img/fant-1.png',
  '/img/fant-2.png',
  '/img/novinki.png',
].map(asset)

// сетка только на сегодня, «завтра» пустое; между сеансами 20 минут перерыва
function seedSchedule(): ScheduleItem[] {
  const out: ScheduleItem[] = []
  let id = 1
  const cursor: Record<string, number> = {}
  halls.forEach((h, i) => (cursor[h] = DAY_OPEN + i * 10))
  for (let round = 0; round < 2; round++) {
    for (const m of movies) {
      const hall = halls.reduce((a, b) => (cursor[a] <= cursor[b] ? a : b))
      const start = cursor[hall]
      const end = start + durationMinutes(m.duration)
      if (end > DAY_CLOSE) {
        cursor[hall] = 99999
        continue
      }
      out.push({ id: id++, movieId: m.id, date: plusDaysISO(0), time: minutesToTime(start), hall })
      cursor[hall] = end + CLEAN_GAP
    }
  }
  return out
}

export const schedule = reactive<ScheduleItem[]>(
  JSON.parse(sessionStorage.getItem('schedule3') || 'null') ?? seedSchedule(),
)

export function saveSchedule() {
  sessionStorage.setItem('schedule3', JSON.stringify(schedule))
}

export const statsSeed: StatItem[] = [
  { movieId: 1, tickets: 412, revenue: 193640 },
  { movieId: 2, tickets: 356, revenue: 167320 },
  { movieId: 7, tickets: 298, revenue: 140060 },
  { movieId: 6, tickets: 241, revenue: 113270 },
  { movieId: 4, tickets: 187, revenue: 74800 },
  { movieId: 5, tickets: 143, revenue: 67210 },
  { movieId: 3, tickets: 96, revenue: 45120 },
]

export const chartColors = ['#e3bb7d', '#bd257f', '#c9b6d2', '#4cc9f0', '#80ed99', '#f4a261', '#e76f51']

export const mainBanner = { img: asset('/img/bitva-poster.png'), movieId: 1 }
export const mainRows = [
  {
    title: 'Комедии',
    items: [
      { img: asset('/img/comedy-1.png'), movieId: 4 },
      { img: asset('/img/comedy-2.png'), movieId: 5 },
    ],
  },
  {
    title: 'Фантастика',
    items: [
      { img: asset('/img/fant-1.png'), movieId: 7 },
      { img: asset('/img/fant-2.png'), movieId: 6 },
      { img: asset('/img/konec-poster.png'), movieId: 2 },
    ],
  },
]