<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UiButton from '../components/UiButton.vue'
import UiInput from '../components/UiInput.vue'
import { movies, saveMovies, posterOptions, userRole, plusDaysISO, daysBetween, MAX_RENTAL_DAYS } from '../data'
import {
  validateTitle, validateRating, validateYear, validateDuration,
  validateRequired, validateRentalRange,
} from '../validation'

const route = useRoute()
const router = useRouter()
if (userRole.value !== 'admin') router.push('/login')

const editing = movies.find((m) => m.id === Number(route.query.id))

const title = ref(editing?.title ?? '')
const rating = ref(editing?.rating ?? '')
const year = ref(String(editing?.year ?? new Date().getFullYear()))
const genres = ref(editing?.genres ?? '')
const country = ref(editing?.country ?? '')
const duration = ref(editing?.duration ?? '')
const age = ref(editing?.age ?? '12+')
const poster = ref(editing?.poster ?? posterOptions[0])
const hero = ref(editing?.hero ?? '')
const trailer = ref(editing?.trailer ?? '')
const premiere = ref(editing?.premiere ?? '')
const cast = ref(editing?.cast ?? '')
const description = ref(editing?.description ?? '')
const rentalStart = ref(editing?.rentalStart ?? plusDaysISO(0))
const rentalEnd = ref(editing?.rentalEnd ?? plusDaysISO(MAX_RENTAL_DAYS - 1))
const tried = ref(false)

const errors = computed(() => ({
  title: validateTitle(title.value),
  rating: validateRating(rating.value),
  year: validateYear(Number(year.value)),
  genres: validateRequired(genres.value, 'Жанры'),
  country: validateRequired(country.value, 'Страна'),
  duration: validateDuration(duration.value),
  description: validateRequired(description.value, 'Описание'),
  rental: validateRentalRange(rentalStart.value, rentalEnd.value),
}))
const canSave = computed(() => Object.values(errors.value).every((e) => e === null))
const spanDays = computed(() =>
  rentalStart.value && rentalEnd.value && rentalEnd.value >= rentalStart.value
    ? daysBetween(rentalStart.value, rentalEnd.value)
    : 0,
)

function save() {
  tried.value = true
  if (!canSave.value) return
  const data = {
    title: title.value.trim(),
    rating: rating.value.replace(',', '.'),
    year: Number(year.value),
    genres: genres.value.trim(),
    country: country.value.trim(),
    duration: duration.value.trim(),
    age: age.value,
    poster: poster.value,
    hero: hero.value || undefined,
    trailer: trailer.value || undefined,
    premiere: premiere.value.trim() || undefined,
    cast: cast.value.trim() || undefined,
    description: description.value.trim(),
    rentalStart: rentalStart.value,
    rentalEnd: rentalEnd.value,
    rentalDays: daysBetween(rentalStart.value, rentalEnd.value),
  }
  if (editing) {
    Object.assign(editing, data)
  } else {
    movies.push({ id: Date.now(), ...data })
  }
  saveMovies()
  router.push('/admin')
}
</script>

<template>
  <div class="page">
    <UiButton variant="secondary" class="back" @click="router.back()">Назад</UiButton>
    <h1>{{ editing ? 'Редактирование фильма' : 'Новый фильм' }}</h1>

    <div class="input-wrap">
      <UiInput v-model="title" placeholder="Название" :error="tried ? errors.title : null" />
      <span v-if="tried && errors.title" class="field-error">{{ errors.title }}</span>
    </div>

    <div class="two">
      <div class="input-wrap">
        <UiInput v-model="rating" placeholder="Рейтинг (8.4)" :error="tried ? errors.rating : null" />
        <span v-if="tried && errors.rating" class="field-error">{{ errors.rating }}</span>
      </div>
      <div class="input-wrap">
        <UiInput v-model="year" placeholder="Год" :error="tried ? errors.year : null" />
        <span v-if="tried && errors.year" class="field-error">{{ errors.year }}</span>
      </div>
    </div>

    <div class="input-wrap">
      <UiInput v-model="genres" placeholder="Жанры через запятую" :error="tried ? errors.genres : null" />
      <span v-if="tried && errors.genres" class="field-error">{{ errors.genres }}</span>
    </div>

    <div class="two">
      <div class="input-wrap">
        <UiInput v-model="country" placeholder="Страна" :error="tried ? errors.country : null" />
        <span v-if="tried && errors.country" class="field-error">{{ errors.country }}</span>
      </div>
      <div class="input-wrap">
        <UiInput v-model="duration" placeholder="2 ч 24 мин" :error="tried ? errors.duration : null" />
        <span v-if="tried && errors.duration" class="field-error">{{ errors.duration }}</span>
      </div>
    </div>

    <label class="lbl">Возрастной рейтинг</label>
    <select v-model="age" class="field">
      <option>0+</option>
      <option>6+</option>
      <option>12+</option>
      <option>16+</option>
      <option>18+</option>
    </select>
    <p v-if="age === '18+'" class="meta">Плашка с подтверждением 18+ будет показана зрителю на странице фильма.</p>

    <label class="lbl">Постер</label>
    <select v-model="poster" class="field">
      <option v-for="p in posterOptions" :key="p" :value="p">{{ p.split('/').pop() }}</option>
    </select>
    <img :src="poster" class="preview" />

    <label class="lbl">Обложка страницы фильма (необязательно)</label>
    <select v-model="hero" class="field">
      <option value="">Как постер</option>
      <option v-for="p in posterOptions" :key="p" :value="p">{{ p.split('/').pop() }}</option>
    </select>

    <label class="lbl">Трейлер (необязательно)</label>
    <select v-model="trailer" class="field">
      <option value="">Без трейлера</option>
      <option v-for="p in posterOptions" :key="p" :value="p">{{ p.split('/').pop() }}</option>
    </select>

    <UiInput v-model="premiere" placeholder="Премьера: 08 октября 2026" />
    <UiInput v-model="cast" placeholder="В главных ролях" />

    <div class="input-wrap">
      <textarea v-model="description" placeholder="Описание фильма"></textarea>
      <span v-if="tried && errors.description" class="field-error">{{ errors.description }}</span>
    </div>

    <label class="lbl">Период проката (максимум 31 день)</label>
    <div class="two">
      <div class="input-wrap">
        <span class="sub">С</span>
        <input v-model="rentalStart" type="date" class="field" />
      </div>
      <div class="input-wrap">
        <span class="sub">По</span>
        <input v-model="rentalEnd" type="date" class="field" :min="rentalStart" />
      </div>
    </div>
    <p class="meta">Длительность проката: {{ spanDays }} дн.</p>
    <span v-if="tried && errors.rental" class="field-error">{{ errors.rental }}</span>

    <UiButton :disabled="tried && !canSave" @click="save">
      {{ editing ? 'Сохранить изменения' : 'Создать фильм' }}
    </UiButton>
  </div>
</template>

<style scoped>
.back { align-self: flex-start; height: 33px; }
.two { display: flex; gap: 8px; }
.two > * { flex: 1; }
.lbl { font-size: 14px; color: var(--gray); }
.sub { font-size: 12px; color: var(--gray); }
.field {
  height: 47px; padding: 0 12px; border: none; border-radius: 8px;
  background: var(--white); color: var(--black); font-size: 16px; outline: none; width: 100%;
}
.preview { width: 100%; height: 180px; object-fit: cover; border-radius: 8px; }
textarea {
  min-height: 100px; padding: 12px; border: none; border-radius: 8px;
  background: var(--white); color: var(--black); font: inherit; resize: vertical; outline: none; width: 100%;
}
</style>