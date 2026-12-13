<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import UiButton from '../components/UiButton.vue'
import {
  movies, saveMovies, schedule, saveSchedule, statsSeed, chartColors, halls, userRole,
  isoDate, plusDaysISO, durationMinutes, endTime, minutesToTime, DAY_OPEN, DAY_CLOSE,
} from '../data'
import type { Movie, ScheduleItem, Ticket } from '../data'

const router = useRouter()
if (userRole.value !== 'admin') router.push('/login')

const tab = ref<'stats' | 'schedule' | 'movies'>('stats')
const snack = ref('')
let undo: (() => void) | null = null

function notify(text: string, restore: () => void) {
  snack.value = text
  undo = restore
}
function undoAction() {
  undo?.()
  undo = null
  snack.value = ''
}

/* ---------- статистика ---------- */
const liveTickets: Ticket[] = JSON.parse(sessionStorage.getItem('tickets') || '[]')

const stats = computed(() => {
  const rows = movies.map((m) => {
    const seed = statsSeed.find((s) => s.movieId === m.id)
    const bought = liveTickets.filter((t) => t.movieId === m.id && !t.refunded)
    const seats = bought.reduce((sum, t) => sum + t.seats.length, 0)
    return {
      movie: m,
      tickets: (seed?.tickets ?? 0) + seats,
      revenue: (seed?.revenue ?? 0) + bought.reduce((sum, t) => sum + t.total, 0),
    }
  })
  return rows.sort((a, b) => b.tickets - a.tickets)
})
const maxTickets = computed(() => Math.max(...stats.value.map((s) => s.tickets), 1))
const totalTickets = computed(() => stats.value.reduce((sum, s) => sum + s.tickets, 0))
const totalRevenue = computed(() => stats.value.reduce((sum, s) => sum + s.revenue, 0))
const avgCheck = computed(() => Math.round(totalRevenue.value / (totalTickets.value || 1)))
function color(id: number) {
  const i = movies.findIndex((m) => m.id === id)
  return chartColors[(i < 0 ? 0 : i) % chartColors.length]
}
function money(n: number) {
  return n.toLocaleString('ru-RU') + ' ₽'
}

/* ---------- расписание ---------- */
const day = ref(0)
const customDate = ref('')
const today = isoDate(new Date())
const horizon = plusDaysISO(365)
const activeDate = computed(() => (day.value === 2 ? customDate.value : plusDaysISO(day.value)))
const dayItems = computed(() => schedule.filter((s) => s.date === activeDate.value))

const SCALE = 0.8
const trackWidth = (DAY_CLOSE - DAY_OPEN) * SCALE
const hours = [10, 12, 14, 16, 18, 20, 22, 24]

function toMin(t: string) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
function movieOf(id: number) {
  return movies.find((m) => m.id === id)
}
function movieTitle(id: number) {
  return movieOf(id)?.title ?? '—'
}
function sessionEnd(s: ScheduleItem) {
  const m = movieOf(s.movieId)
  return m ? endTime(s.time, m.duration) : s.time
}
function blockStyle(s: ScheduleItem) {
  const m = movieOf(s.movieId)
  return {
    left: (toMin(s.time) - DAY_OPEN) * SCALE + 'px',
    width: Math.max(78, (m ? durationMinutes(m.duration) : 120) * SCALE) + 'px',
    background: color(s.movieId),
  }
}
function removeSession(s: ScheduleItem) {
  const i = schedule.findIndex((x) => x.id === s.id)
  schedule.splice(i, 1)
  saveSchedule()
  notify('Сеанс удалён', () => {
    schedule.splice(i, 0, s)
    saveSchedule()
  })
}

const newMovieId = ref(movies[0]?.id ?? 1)
const newHall = ref(halls[0])
const newTime = ref('10:00')
const sessionError = ref('')

const selectedMovie = computed(() => movieOf(newMovieId.value))
const newEnd = computed(() =>
  selectedMovie.value ? minutesToTime(toMin(newTime.value) + durationMinutes(selectedMovie.value.duration)) : '',
)

// свободные окна в выбранном зале на выбранную дату
const freeWindows = computed(() => {
  const m = selectedMovie.value
  if (!m || !activeDate.value) return []
  const need = durationMinutes(m.duration)
  const busy = dayItems.value
    .filter((s) => s.hall === newHall.value)
    .map((s) => {
      const start = toMin(s.time)
      const dur = durationMinutes(movieOf(s.movieId)?.duration ?? '2 ч 00 мин')
      return { start, end: start + dur }
    })
    .sort((a, b) => a.start - b.start)
  const out: string[] = []
  let cursor = DAY_OPEN
  for (const b of busy) {
    if (b.start - cursor >= need) out.push(minutesToTime(cursor))
    cursor = Math.max(cursor, b.end)
  }
  if (DAY_CLOSE - cursor >= need) out.push(minutesToTime(cursor))
  return out
})

function addSession() {
  sessionError.value = ''
  const m = selectedMovie.value
  if (!m) {
    sessionError.value = 'Выберите фильм'
    return
  }
  if (!activeDate.value) {
    sessionError.value = 'Выберите дату'
    return
  }
  if (activeDate.value < m.rentalStart || activeDate.value > m.rentalEnd) {
    sessionError.value = `Дата вне проката фильма: с ${m.rentalStart} по ${m.rentalEnd}`
    return
  }
  const start = toMin(newTime.value)
  const end = start + durationMinutes(m.duration)
  if (start < DAY_OPEN) {
    sessionError.value = 'Кинотеатр открывается в 10:00'
    return
  }
  if (end > DAY_CLOSE) {
    sessionError.value = `Сеанс закончится в ${minutesToTime(end % 1440)} — после закрытия (24:00)`
    return
  }
  const clash = dayItems.value.find((s) => {
    if (s.hall !== newHall.value) return false
    const sStart = toMin(s.time)
    const sEnd = sStart + durationMinutes(movieOf(s.movieId)?.duration ?? '2 ч 00 мин')
    return start < sEnd && sStart < end
  })
  if (clash) {
    sessionError.value = `Пересечение с «${movieTitle(clash.movieId)}» ${clash.time}–${sessionEnd(clash)} в ${newHall.value}`
    return
  }
  schedule.push({ id: Date.now(), movieId: m.id, date: activeDate.value, time: newTime.value, hall: newHall.value })
  saveSchedule()
}

function pickWindow(t: string) {
  newTime.value = t
  sessionError.value = ''
}

/* ---------- фильмы ---------- */
const search = ref('')
const sort = ref('rating')
const filmList = computed(() => {
  const q = search.value.toLowerCase()
  const list = movies.filter((m) => m.title.toLowerCase().includes(q))
  if (sort.value === 'rating') return [...list].sort((a, b) => Number(b.rating) - Number(a.rating))
  if (sort.value === 'title') return [...list].sort((a, b) => a.title.localeCompare(b.title))
  return [...list].sort((a, b) => a.rentalEnd.localeCompare(b.rentalEnd))
})
function removeMovie(m: Movie) {
  const i = movies.findIndex((x) => x.id === m.id)
  movies.splice(i, 1)
  saveMovies()
  notify(`«${m.title}» удалён`, () => {
    movies.splice(i, 0, m)
    saveMovies()
  })
}
</script>

<template>
  <div class="page">
    <h1>Панель администратора</h1>
    <div class="tabs">
      <button :class="{ active: tab === 'stats' }" @click="tab = 'stats'">статистика</button>
      <button :class="{ active: tab === 'schedule' }" @click="tab = 'schedule'">расписание</button>
      <button :class="{ active: tab === 'movies' }" @click="tab = 'movies'">фильмы</button>
    </div>

    <template v-if="tab === 'stats'">
      <div class="cards">
        <div class="card"><span class="meta">Выручка</span><b>{{ money(totalRevenue) }}</b></div>
        <div class="card"><span class="meta">Билетов</span><b>{{ totalTickets }}</b></div>
        <div class="card"><span class="meta">Средний чек</span><b>{{ money(avgCheck) }}</b></div>
      </div>
      <div class="panel">
        <h2>Лидер проката</h2>
        <p class="leader">{{ stats[0]?.movie.title }}</p>
        <p class="meta">{{ stats[0]?.tickets }} билетов · {{ money(stats[0]?.revenue ?? 0) }}</p>
      </div>
      <div class="panel">
        <h2>Популярность фильмов</h2>
        <div v-for="s in stats" :key="s.movie.id" class="bar-row">
          <span class="bar-title">{{ s.movie.title }}</span>
          <div class="bar-track">
            <div class="bar" :style="{ width: (s.tickets / maxTickets) * 100 + '%', background: color(s.movie.id) }"></div>
          </div>
          <span class="bar-value">{{ s.tickets }}</span>
        </div>
      </div>
    </template>

    <template v-else-if="tab === 'schedule'">
      <div class="days">
        <button v-for="(label, i) in ['сегодня', 'завтра', 'дата']" :key="label" :class="{ active: day === i }" @click="day = i">
          {{ label }}
        </button>
      </div>
      <input v-if="day === 2" v-model="customDate" type="date" class="field" :min="today" :max="horizon" />

      <div class="timeline">
        <div class="hours">
          <span v-for="h in hours" :key="h" :style="{ left: (h * 60 - DAY_OPEN) * SCALE + 'px' }">{{ h }}:00</span>
        </div>
        <div v-for="hall in halls" :key="hall" class="hall-row">
          <span class="hall-name">{{ hall }}</span>
          <div class="track" :style="{ width: trackWidth + 'px' }">
            <button
              v-for="s in dayItems.filter((x) => x.hall === hall)"
              :key="s.id"
              class="block"
              :style="blockStyle(s)"
              :title="movieTitle(s.movieId) + ' · ' + s.time + '–' + sessionEnd(s)"
              @click="removeSession(s)"
            >
              <b>{{ s.time }}–{{ sessionEnd(s) }}</b>
              <span>{{ movieTitle(s.movieId) }}</span>
            </button>
          </div>
        </div>
      </div>
      <p class="meta">Длина блока = хронометраж фильма. Клик по сеансу удаляет его.</p>

      <div class="panel">
        <h2>Добавить сеанс</h2>
        <select v-model="newMovieId" class="field">
          <option v-for="m in movies" :key="m.id" :value="m.id">{{ m.title }} · {{ m.duration }}</option>
        </select>
        <p v-if="selectedMovie" class="meta">
          Прокат: {{ selectedMovie.rentalStart }} — {{ selectedMovie.rentalEnd }} · конец сеанса {{ newEnd }}
        </p>
        <div class="two">
          <select v-model="newHall" class="field">
            <option v-for="h in halls" :key="h">{{ h }}</option>
          </select>
          <input v-model="newTime" type="time" class="field" />
        </div>
        <div v-if="freeWindows.length" class="windows">
          <span class="meta">Свободно:</span>
          <button v-for="t in freeWindows" :key="t" class="chip" @click="pickWindow(t)">{{ t }}</button>
        </div>
        <p v-else class="meta">В этом зале на выбранную дату нет окна под хронометраж фильма.</p>
        <span v-if="sessionError" class="field-error">{{ sessionError }}</span>
        <UiButton @click="addSession">Добавить</UiButton>
      </div>
    </template>

    <template v-else>
      <UiButton @click="router.push('/admin/movie')">Добавить фильм</UiButton>
      <div class="two">
        <input v-model="search" class="field" placeholder="Поиск по названию" />
        <select v-model="sort" class="field">
          <option value="rating">По рейтингу</option>
          <option value="title">По названию</option>
          <option value="rental">По концу проката</option>
        </select>
      </div>
      <div v-for="m in filmList" :key="m.id" class="film">
        <img :src="m.poster" class="thumb" />
        <div class="film-info">
          <b>{{ m.title }}</b>
          <span class="meta">{{ m.rating }} · {{ m.age }} · {{ m.duration }}</span>
          <span class="meta">Прокат: {{ m.rentalStart }} — {{ m.rentalEnd }} · {{ m.rentalDays }} дн.</span>
          <div class="two">
            <UiButton variant="secondary" class="mini" @click="router.push(`/admin/movie?id=${m.id}`)">Изменить</UiButton>
            <UiButton variant="secondary" class="mini" @click="removeMovie(m)">Удалить</UiButton>
          </div>
        </div>
      </div>
      <p v-if="!filmList.length" class="meta">Ничего не найдено</p>
    </template>

    <div v-if="snack" class="snackbar">
      <span>{{ snack }}</span>
      <button @click="undoAction">Вернуть</button>
    </div>
  </div>
</template>

<style scoped>
.tabs { display: flex; gap: 8px; overflow-x: auto; }
.tabs button {
  min-width: max-content; height: 40px; padding: 0 14px; border: 1px solid transparent; border-radius: 8px;
  background: var(--black); color: var(--white); font-size: 14px; cursor: pointer;
}
.tabs button.active { border-color: var(--gold); color: var(--gold); }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.card { background: var(--black); border-radius: 4px; padding: 12px; display: flex; flex-direction: column; gap: 4px; }
.card b { font-size: 15px; color: var(--gold); font-weight: 400; }
.panel { background: var(--black); border-radius: 4px; padding: 15px; display: flex; flex-direction: column; gap: 10px; }
.leader { font-size: 20px; color: var(--gold); }
.bar-row { display: grid; grid-template-columns: 96px 1fr 40px; align-items: center; gap: 8px; font-size: 12px; }
.bar-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar-track { height: 12px; background: var(--bg); border-radius: 6px; overflow: hidden; }
.bar { height: 100%; border-radius: 6px; transition: width 0.3s ease; }
.bar-value { text-align: right; color: var(--gray); }
.days { display: flex; gap: 8px; }
.days button {
  flex: 1; height: 40px; border: 1px solid transparent; border-radius: 8px;
  background: var(--black); color: var(--white); cursor: pointer;
}
.days button.active { border-color: var(--gold); color: var(--gold); }
.field {
  height: 44px; padding: 0 12px; border: none; border-radius: 8px;
  background: var(--white); color: var(--black); font-size: 14px; outline: none; width: 100%;
}
.two { display: flex; gap: 8px; }
.two > * { flex: 1; }
.windows { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.chip {
  border: 1px solid var(--gold); background: none; color: var(--gold);
  border-radius: 6px; padding: 4px 10px; font-size: 13px; cursor: pointer;
}
.timeline { overflow-x: auto; padding-bottom: 6px; }
.hours { position: relative; height: 18px; margin-left: 56px; font-size: 10px; color: var(--gray); }
.hours span { position: absolute; }
.hall-row { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
.hall-name { width: 50px; font-size: 12px; color: var(--gray); flex-shrink: 0; }
.track { position: relative; height: 46px; background: var(--black); border-radius: 4px; flex-shrink: 0; }
.block {
  position: absolute; top: 4px; height: 38px; border: none; border-radius: 4px;
  color: var(--bg); font-size: 9px; cursor: pointer; overflow: hidden;
  display: flex; flex-direction: column; align-items: flex-start; justify-content: center; padding: 0 6px;
}
.block b { font-size: 10px; font-weight: 400; }
.block span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.film { display: flex; gap: 10px; background: var(--black); border-radius: 4px; padding: 12px; }
.thumb { width: 72px; height: 96px; object-fit: cover; border-radius: 4px; flex-shrink: 0; }
.film-info { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0; }
.mini { height: 32px; font-size: 13px; padding: 0 10px; }
.snackbar {
  position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
  width: 340px; max-width: calc(100% - 32px);
  background: var(--gold); color: var(--bg); border-radius: 8px; padding: 12px 14px;
  display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px;
}
.snackbar button { border: none; background: var(--bg); color: var(--gold); border-radius: 6px; padding: 6px 12px; cursor: pointer; }
</style>