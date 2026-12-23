<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import UiButton from '../components/UiButton.vue'
import {
  movies, saveMovies, schedule, saveSchedule, statsSeed, chartColors, halls, userRole,
  isoDate, plusDaysISO, durationMinutes, minutesToTime, DAY_OPEN, DAY_CLOSE, CLEAN_GAP,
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
function spanOf(s: ScheduleItem) {
  const start = toMin(s.time)
  return { start, end: start + durationMinutes(movieOf(s.movieId)?.duration ?? '2 ч 00 мин') }
}
function hallItems(hall: string) {
  return dayItems.value.filter((s) => s.hall === hall)
}
function blockStyle(s: ScheduleItem) {
  const { start, end } = spanOf(s)
  return {
    left: (start - DAY_OPEN) * SCALE + 'px',
    width: Math.max(78, (end - start) * SCALE) + 'px',
    background: color(s.movieId),
  }
}
function gapStyle(s: ScheduleItem) {
  const { end } = spanOf(s)
  return { left: (end - DAY_OPEN) * SCALE + 'px', width: CLEAN_GAP * SCALE + 'px' }
}

/* одинарный клик — облачко с информацией, двойной — удаление */
const info = ref<ScheduleItem | null>(null)
let clickTimer: number | null = null
let infoTimer: number | null = null

const infoView = computed(() => {
  const s = info.value
  if (!s) return null
  const m = movieOf(s.movieId)
  if (!m) return null
  const { start, end } = spanOf(s)
  return {
    id: s.id,
    title: m.title,
    hall: s.hall,
    date: s.date,
    start: minutesToTime(start),
    end: minutesToTime(end % 1440),
    duration: m.duration,
    minutes: end - start,
    next: end + CLEAN_GAP <= DAY_CLOSE ? minutesToTime(end + CLEAN_GAP) : 'уже завтра',
  }
})

function showInfo(s: ScheduleItem) {
  info.value = s
  if (infoTimer) clearTimeout(infoTimer)
  infoTimer = window.setTimeout(() => {
    info.value = null
    infoTimer = null
  }, 5000)
}
function onBlockClick(s: ScheduleItem) {
  if (clickTimer) clearTimeout(clickTimer)
  clickTimer = window.setTimeout(() => {
    clickTimer = null
    showInfo(s)
  }, 220)
}
function onBlockDblClick(s: ScheduleItem) {
  if (clickTimer) {
    clearTimeout(clickTimer)
    clickTimer = null
  }
  removeSession(s)
}
function closeInfo() {
  if (infoTimer) clearTimeout(infoTimer)
  infoTimer = null
  info.value = null
}
onUnmounted(() => {
  if (clickTimer) clearTimeout(clickTimer)
  if (infoTimer) clearTimeout(infoTimer)
})

function removeSession(s: ScheduleItem) {
  const i = schedule.findIndex((x) => x.id === s.id)
  if (i < 0) return
  schedule.splice(i, 1)
  saveSchedule()
  if (info.value?.id === s.id) closeInfo()
  notify(`Сеанс «${movieTitle(s.movieId)}» ${s.time} удалён`, () => {
    schedule.splice(i, 0, s)
    saveSchedule()
  })
}

const newMovieId = ref(movies[0]?.id ?? 1)
const newHall = ref(halls[0])
const newTime = ref('10:00')
const sessionError = ref('')

const selectedMovie = computed(() => movieOf(newMovieId.value))
const newSpan = computed(() => {
  const m = selectedMovie.value
  if (!m) return null
  const start = toMin(newTime.value)
  return { start, end: start + durationMinutes(m.duration) }
})
const newEnd = computed(() => (newSpan.value ? minutesToTime(newSpan.value.end % 1440) : ''))
const newNext = computed(() =>
  newSpan.value && newSpan.value.end + CLEAN_GAP <= DAY_CLOSE ? minutesToTime(newSpan.value.end + CLEAN_GAP) : 'уже завтра',
)

// свободные окна с учётом 20-минутного перерыва с обеих сторон
const freeWindows = computed(() => {
  const m = selectedMovie.value
  if (!m || !activeDate.value) return []
  const need = durationMinutes(m.duration)
  const busy = hallItems(newHall.value).map(spanOf).sort((a, b) => a.start - b.start)
  const out: string[] = []
  let cursor = DAY_OPEN
  for (const b of busy) {
    if (b.start - CLEAN_GAP - cursor >= need) out.push(minutesToTime(cursor))
    cursor = Math.max(cursor, b.end + CLEAN_GAP)
  }
  if (DAY_CLOSE - cursor >= need) out.push(minutesToTime(cursor))
  return out
})

function addSession() {
  sessionError.value = ''
  const m = selectedMovie.value
  const span = newSpan.value
  if (!m || !span) {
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
  if (span.start < DAY_OPEN) {
    sessionError.value = 'Кинотеатр открывается в 10:00'
    return
  }
  if (span.end > DAY_CLOSE) {
    sessionError.value = `Сеанс закончится в ${minutesToTime(span.end % 1440)} — позже закрытия (24:00)`
    return
  }
  const clash = hallItems(newHall.value).find((s) => {
    const b = spanOf(s)
    return span.start < b.end + CLEAN_GAP && b.start < span.end + CLEAN_GAP
  })
  if (clash) {
    const b = spanOf(clash)
    sessionError.value =
      `Мешает «${movieTitle(clash.movieId)}» ${minutesToTime(b.start)}–${minutesToTime(b.end % 1440)}: ` +
      `нужен перерыв ${CLEAN_GAP} мин, ближайший старт ${minutesToTime(b.end + CLEAN_GAP)}`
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
      <div class="hint">
        <p><b>Перерыв в зале — {{ CLEAN_GAP }} минут.</b> После окончания сеанса это время занято уборкой: если фильм закончился в 15:40, следующий можно поставить только с 16:00. Заштрихованные участки на схеме ставить нельзя.</p>
        <p><b>Один клик</b> по сеансу — облачко с названием, длительностью, началом и концом. Оно само исчезнет через 5 секунд.</p>
        <p><b>Двойной клик</b> — удалить сеанс из расписания на выбранный день. Кнопка «Вернуть» отменяет удаление.</p>
      </div>

      <div class="days">
        <button v-for="(label, i) in ['сегодня', 'завтра', 'дата']" :key="label" :class="{ active: day === i }" @click="day = i">
          {{ label }}
        </button>
      </div>
      <input v-if="day === 2" v-model="customDate" type="date" class="field" :min="today" :max="horizon" />

      <div class="legend">
        <span class="lg"><i class="sw sw-session"></i>Сеанс</span>
        <span class="lg"><i class="sw sw-gap"></i>Перерыв {{ CLEAN_GAP }} мин</span>
      </div>

      <div class="timeline">
        <div class="hours">
          <span v-for="h in hours" :key="h" :style="{ left: (h * 60 - DAY_OPEN) * SCALE + 'px' }">{{ h }}:00</span>
        </div>
        <div v-for="hall in halls" :key="hall" class="hall-row">
          <span class="hall-name">{{ hall }}</span>
          <div class="track" :style="{ width: trackWidth + 'px' }">
            <div v-for="s in hallItems(hall)" :key="'gap-' + s.id" class="gapzone" :style="gapStyle(s)"></div>
            <button
              v-for="s in hallItems(hall)"
              :key="s.id"
              class="block"
              :class="{ picked: info?.id === s.id }"
              :style="blockStyle(s)"
              @click="onBlockClick(s)"
              @dblclick="onBlockDblClick(s)"
            >
              <b>{{ s.time }}–{{ minutesToTime(spanOf(s).end % 1440) }}</b>
              <span>{{ movieTitle(s.movieId) }}</span>
            </button>
          </div>
        </div>
      </div>
      <p v-if="!dayItems.length" class="meta">На выбранную дату сеансов нет — все залы свободны с 10:00 до 24:00.</p>
      <p v-else class="meta">Длина блока = хронометраж фильма.</p>

      <div class="panel">
        <h2>Добавить сеанс</h2>
        <select v-model="newMovieId" class="field">
          <option v-for="m in movies" :key="m.id" :value="m.id">{{ m.title }} · {{ m.duration }}</option>
        </select>
        <p v-if="selectedMovie" class="meta">
          Прокат: {{ selectedMovie.rentalStart }} — {{ selectedMovie.rentalEnd }} · сеанс {{ newTime }}–{{ newEnd }} ·
          следующий не раньше {{ newNext }}
        </p>
        <div class="two">
          <select v-model="newHall" class="field">
            <option v-for="h in halls" :key="h">{{ h }}</option>
          </select>
          <input v-model="newTime" type="time" class="field" />
        </div>
        <div v-if="freeWindows.length" class="windows">
          <span class="meta">Свободно с:</span>
          <button v-for="t in freeWindows" :key="t" class="chip" @click="pickWindow(t)">{{ t }}</button>
        </div>
        <p v-else class="meta">В этом зале на выбранную дату нет окна под хронометраж с учётом перерыва.</p>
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

    <div v-if="infoView" :key="infoView.id" class="bubble" :style="{ bottom: snack ? '78px' : '16px' }">
      <div class="bubble-head">
        <b>{{ infoView.title }}</b>
        <button class="bubble-close" @click="closeInfo">✕</button>
      </div>
      <div class="bubble-grid">
        <span>Начало</span><b>{{ infoView.start }}</b>
        <span>Конец</span><b>{{ infoView.end }}</b>
        <span>Длительность</span><b>{{ infoView.duration }} · {{ infoView.minutes }} мин</b>
        <span>Зал и дата</span><b>{{ infoView.hall }} · {{ infoView.date }}</b>
        <span>Следующий сеанс</span><b>не раньше {{ infoView.next }}</b>
      </div>
      <p class="bubble-hint">Двойной клик по блоку — удалить сеанс</p>
      <div class="bubble-timer"></div>
    </div>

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
.hint {
  border: 1px solid var(--gold); border-radius: 8px; background: var(--panel);
  padding: 12px; display: flex; flex-direction: column; gap: 8px; font-size: 13px; line-height: 1.45;
}
.hint b { color: var(--gold); font-weight: 400; }
.days { display: flex; gap: 8px; }
.days button {
  flex: 1; height: 40px; border: 1px solid transparent; border-radius: 8px;
  background: var(--black); color: var(--white); cursor: pointer;
}
.days button.active { border-color: var(--gold); color: var(--gold); }
.legend { display: flex; gap: 14px; font-size: 12px; color: var(--gray); }
.lg { display: flex; align-items: center; gap: 6px; }
.sw { width: 18px; height: 12px; border-radius: 3px; display: inline-block; }
.sw-session { background: var(--gold); }
.sw-gap { background: repeating-linear-gradient(45deg, #e76f51 0 4px, #7a2f1e 4px 8px); }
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
.track {
  position: relative; height: 46px; background: var(--black);
  border-radius: 4px; flex-shrink: 0; overflow: hidden;
}
.gapzone {
  position: absolute; top: 4px; height: 38px; border-radius: 3px; pointer-events: none;
  background: repeating-linear-gradient(45deg, #e76f51 0 4px, #7a2f1e 4px 8px); opacity: 0.75;
}
.block {
  position: absolute; top: 4px; height: 38px; border: none; border-radius: 4px;
  color: var(--bg); font-size: 9px; cursor: pointer; overflow: hidden; user-select: none;
  display: flex; flex-direction: column; align-items: flex-start; justify-content: center; padding: 0 6px;
  transition: box-shadow 0.15s ease, transform 0.15s ease;
}
.block b { font-size: 10px; font-weight: 400; }
.block span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.block:hover { transform: translateY(-1px); }
.block.picked { box-shadow: 0 0 0 2px var(--white); }
.film { display: flex; gap: 10px; background: var(--black); border-radius: 4px; padding: 12px; }
.thumb { width: 72px; height: 96px; object-fit: cover; border-radius: 4px; flex-shrink: 0; }
.film-info { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0; }
.mini { height: 32px; font-size: 13px; padding: 0 10px; }
.bubble {
  position: fixed; left: 50%; transform: translateX(-50%);
  width: 340px; max-width: calc(100% - 32px);
  background: var(--panel); border: 1px solid var(--gold); border-radius: 10px;
  padding: 12px 14px 0; display: flex; flex-direction: column; gap: 8px; overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
}
.bubble::after {
  content: ''; position: absolute; bottom: -7px; left: 50%; margin-left: -7px;
  width: 12px; height: 12px; background: var(--panel);
  border-right: 1px solid var(--gold); border-bottom: 1px solid var(--gold); transform: rotate(45deg);
}
.bubble-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--gold); }
.bubble-close { border: none; background: none; color: var(--gray); cursor: pointer; font-size: 14px; }
.bubble-grid { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; font-size: 13px; }
.bubble-grid span { color: var(--gray); }
.bubble-grid b { font-weight: 400; text-align: right; }
.bubble-hint { font-size: 11px; color: var(--gray); padding-bottom: 10px; }
.bubble-timer { height: 3px; background: var(--gold); margin: 0 -14px; animation: bubble-shrink 5s linear forwards; }
@keyframes bubble-shrink { from { width: 100%; } to { width: 0; } }
.snackbar {
  position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
  width: 340px; max-width: calc(100% - 32px);
  background: var(--gold); color: var(--bg); border-radius: 8px; padding: 12px 14px;
  display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px;
}
.snackbar button { border: none; background: var(--bg); color: var(--gold); border-radius: 6px; padding: 6px 12px; cursor: pointer; }
</style>