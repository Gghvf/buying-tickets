<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UiButton from '../components/UiButton.vue'
import { movies } from '../data'

const route = useRoute()
const router = useRouter()
const movie = movies.find((m) => m.id === Number(route.params.id))
if (!movie) router.push('/')

const adult = ref(false)
</script>

<template>
  <div v-if="movie" class="page">
    <UiButton variant="secondary" class="back" @click="router.back()">Назад</UiButton>
    <img :src="movie.hero || movie.poster" class="hero" />
    <h1>{{ movie.title }}</h1>
    <p class="meta">{{ movie.rating }} {{ movie.year }}, {{ movie.genres }}<br />{{ movie.country }}, {{ movie.duration }}, {{ movie.age }}</p>

    <div v-if="movie.age === '18+'" class="adult">
      <span class="badge">18+</span>
      <label class="adult-label">
        <input v-model="adult" type="checkbox" />
        <span>Ознакомлен, что фильм рейтинга 18+</span>
      </label>
    </div>

    <UiButton
      :disabled="movie.age === '18+' && !adult"
      @click="router.push(`/sessions/${movie.id}`)"
    >
      Купить билеты
    </UiButton>

    <p v-if="movie.premiere">Премьера: {{ movie.premiere }}</p>
    <p v-if="movie.cast">В главных ролях: {{ movie.cast }}</p>
    <p v-if="movie.description">{{ movie.description }}</p>
    <p class="meta">Прокат с {{ movie.rentalStart }} по {{ movie.rentalEnd }} · {{ movie.rentalDays }} дн.</p>
    <template v-if="movie.trailer">
      <h1>Трейлеры и тизеры</h1>
      <img :src="movie.trailer" class="trailer" />
    </template>
  </div>
</template>

<style scoped>
.back { align-self: flex-start; height: 33px; }
.hero { width: 100%; height: 263px; object-fit: cover; }
.trailer { width: 100%; height: 204px; object-fit: cover; border-radius: 12px; }
.adult {
  display: flex; align-items: center; gap: 12px;
  padding: 12px; border: 1px solid var(--gold); border-radius: 8px; background: var(--black);
}
.badge {
  flex-shrink: 0; padding: 4px 8px; border-radius: 6px;
  background: var(--gold); color: var(--bg); font-size: 14px;
}
.adult-label { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.adult-label input { width: 20px; height: 20px; accent-color: var(--gold); flex-shrink: 0; }
</style>