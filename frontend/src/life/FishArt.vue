<script setup>
import { fishTypes } from '../lifeCatalog.js'
defineProps({ id: String })
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 88 70" class="fish-art" :style="{ color: fishTypes[id]?.color }">
    <g v-if="id === 'jelly'">
      <path
        v-for="i in [0, 1, 2]"
        :key="i"
        :transform="'translate(' + 14 * i + ' 0)'"
        d="M28 35q6 8 0 15t0 13"
        stroke="currentColor"
        stroke-width="5"
        stroke-linecap="round"
        fill="none"
      />
      <path d="M16 36a28 28 0 0 1 56 0q-6 11-14 4-8 7-15 0-6 7-14 0-7 7-13-4" fill="currentColor" />
      <path d="M26 25q4-9 13-10" fill="none" stroke="#fffc" stroke-width="4" stroke-linecap="round" />
      <path d="M35 30v3m15-3v3" stroke="#39265a" stroke-width="4" stroke-linecap="round" />
      <path d="M73 5l3 7 7 2-7 3-3 8-3-8-7-3 7-2Z" fill="#ffc442" />
    </g>
    <g v-else>
      <path d="M25 25Q35 2 53 10l-5 16m0 18q-10 26-21 14l-2-14" fill="currentColor" />
      <path d="M57 34Q82 8 82 18l-4 19 4 17q-1 7-25-13" fill="currentColor" />
      <ellipse cx="38" cy="36" rx="30" :ry="id === 'puffer' ? 27 : 20" fill="currentColor" />
      <path
        v-if="id === 'clown'"
        d="M30 17q7 19 0 37m21-35q-5 16 0 34m16-24v14"
        stroke="#fff1d9"
        stroke-width="7"
        fill="none"
      />
      <g v-if="id === 'rainfish'" fill="none" stroke-width="6">
        <path d="M30 25h26" stroke="#73e0e0" />
        <path d="M31 31h32" stroke="#f9f397" />
        <path d="M29 37h34" stroke="#a897fd" />
      </g>
      <path v-if="id === 'lantern'" d="M43 21Q29-3 12 11" stroke="currentColor" fill="none" stroke-width="3" />
      <circle v-if="id === 'lantern'" cx="12" cy="11" r="6" fill="#ffe35a" />
      <path v-if="id === 'puffer'" d="M14 43Q42 54 62 42q-22 37-48 1" fill="#fff4ce" />
      <path
        v-if="id === 'snowfish'"
        d="M38 21V44m-9-16 18 10m0-10L29 38"
        stroke="white"
        stroke-width="4"
        stroke-linecap="round"
      />
      <path v-if="id === 'koi'" d="M30 20q13-6 20 4t13 4q-5 13-20 3t-13-11" fill="#fff" />
      <path d="M12 41q22 10 55-6-3 19-29 21T12 41" fill="#fff" opacity=".35" />
      <path d="M37 35q-4 12 14 10c6-1-5-8-14-10" fill="currentColor" stroke="#20294344" stroke-width="2" />
      <path d="M15 28q6-7 14-7" stroke="#fff9" stroke-linecap="round" stroke-width="3" fill="none" />
      <circle cx="22" cy="34" r="5" fill="#1e2940" />
      <circle cx="20" cy="32" r="1.7" fill="#fff" />
      <ellipse cx="23" cy="42" rx="4.2" ry="2.1" fill="#fa7c67" />
    </g>
  </svg>
</template>

<style scoped>
.fish-art { width:44px; height:40px; filter:drop-shadow(0 2px 1px #17345323) }
</style>
