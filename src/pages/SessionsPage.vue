<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UiButton from '../components/UiButton.vue'
import { movies, sessions, seatPrices, isoDate, plusDaysISO, endTime } from '../data'
import { validateDateWithinRental } from '../validation'

const route = useRoute()
const router = useRouter()
const movie = movies.find((m) => m.id === Number(route.params.id))
if (!movie) router.push('/')

const today = isoDate(new Date())
const minDate = computed(() => {
  const start = movie?.rentalStart ?? today
  return start > today ? start : today
})
const maxDate = computed(() => movie?.rentalEnd ?? today)
const rentalOver = computed(() => maxDate.value < minDate.value)

function dayAvailable(offset: number) {
  const d = plusDaysISO(offset)
  return !rentalOver.value && d >= minDate.value && d <= maxDate.value
}

const day = ref(dayAvailable(0) ? 0 : dayAvailable(1) ? 1 : 2)
const customDate = ref(day.value === 2 && !rentalOver.value ? minDate.value : '')

const movieSessions = computed(() =>
  sessions.map((s) => ({ start: s.start, end: movie ? endTime(s.start, movie.duration) : s.end })),
)

const dateError = computed(() =>
  day.value === 2 && customDate.value
    ? validateDateWithinRental(customDate.value, minDate.value, maxDate.value)
    : null,
)

const dateLabel = computed(() => {
  if (day.value === 2) {
    return customDate.value && !dateError.value
      ? new Date(customDate.value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'выберите дату'
  }
  return new Date(Date.now() + day.value * 86400000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
})

const canPick = computed(() => !rentalOver.value && (day.value !== 2 || (!!customDate.value && !dateError.value)))

function choose(time: string) {
  if (!movie || !canPick.value) return
  sessionStorage.setItem('order', JSON.stringify({ movieId: movie.id, date: dateLabel.value, time, seats: [], email: '', phone: '' }))
  router.push('/seats')
}
</script>

<template>
  <div v-if="movie" class="page">
    <UiButton variant="secondary" class="back" @click="router.back()">Назад</UiButton>
    <h1 class="center">{{ movie.title }}</h1>
    <img :src="movie.poster" class="poster" />
    <p class="meta center">{{ movie.rating }} {{ movie.year }}, {{ movie.genres }}<br />{{ movie.country }}, {{ movie.duration }}, {{ movie.age }}</p>

    <p v-if="rentalOver" class="meta center">Прокат фильма завершён {{ maxDate }}</p>
    <template v-else>
      <div class="days">
        <button
          v-for="(label, i) in ['сегодня', 'завтра', 'дата']"
          :key="label"
          :class="{ active: day === i }"
          :disabled="i < 2 && !dayAvailable(i)"
          @click="day = i"
        >
          {{ label }}
        </button>
      </div>
      <template v-if="day === 2">
        <input v-model="customDate" type="date" class="date" :min="minDate" :max="maxDate" />
        <p class="meta">Прокат с {{ movie.rentalStart }} по {{ movie.rentalEnd }}</p>
        <span v-if="dateError" class="field-error">{{ dateError }}</span>
      </template>
      <div class="sessions">
        <button
          v-for="s in movieSessions"
          :key="s.start"
          class="session"
          :disabled="!canPick"
          @click="choose(s.start)"
        >
          <span class="price">от {{ seatPrices.comfort }}р</span>
          <span class="time">{{ s.start }} → {{ s.end }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.back { align-self: flex-start; height: 33px; }
.center { text-align: center; }
.poster { width: 100%; height: 207px; object-fit: cover; }
.days { display: flex; gap: 8px; overflow-x: auto; }
.days button {
  min-width: 176px; height: 62px; border: 1px solid transparent; border-radius: 8px;
  background: var(--black); color: var(--white); font-size: 20px; cursor: pointer;
}
.days button.active { border-color: var(--gold); }
.days button:disabled { opacity: 0.4; cursor: default; }
.date { height: 47px; padding: 0 16px; border: none; border-radius: 8px; background: var(--white); color: var(--black); }
.sessions { display: flex; gap: 10px; overflow-x: auto; }
.session {
  min-width: 183px; height: 100px; padding: 7px 12px; border: none; border-radius: 8px;
  background: var(--black); color: var(--white); cursor: pointer;
  display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start;
}
.session:disabled { opacity: 0.5; cursor: default; }
.price { font-size: 14px; }
.time { font-size: 20px; }
</style>