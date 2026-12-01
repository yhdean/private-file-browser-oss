<script setup lang="ts">
import { computed } from 'vue'
import { CodeXml, FileArchive, FileAudio, FileImage, FileText, File as FileIco, Folder, SquarePlay } from 'lucide-vue-next'
import { fileKind } from '@/utils/fileType'

const props = withDefaults(defineProps<{ name: string; directory?: boolean; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
const kind = computed(() => fileKind(props.name, props.directory))
const box = computed(() => ({ sm: 'h-6 w-6', md: 'h-7 w-7', lg: 'h-10 w-10' })[props.size])
const ico = computed(() => ({ sm: 'h-[18px] w-[18px]', md: 'h-5 w-5', lg: 'h-6 w-6' })[props.size])
const folderIco = computed(() => ({ sm: 'h-5 w-5', md: 'h-7 w-7', lg: 'h-9 w-9' })[props.size])
</script>

<template>
  <span class="inline-flex shrink-0 items-center justify-center" :class="box" aria-hidden="true">
    <Folder v-if="kind === 'folder'" :class="folderIco" class="text-folder" fill="currentColor" :stroke-width="1.2" />
    <span v-else-if="kind === 'code'" class="flex items-center justify-center rounded-md bg-brand-50 text-brand-600" :class="box">
      <CodeXml :class="ico" :stroke-width="2" />
    </span>
    <SquarePlay v-else-if="kind === 'video'" :class="ico" class="text-brand-600" :stroke-width="1.8" />
    <FileImage v-else-if="kind === 'image'" :class="ico" class="text-emerald-500" :stroke-width="1.6" />
    <FileAudio v-else-if="kind === 'audio'" :class="ico" class="text-violet-500" :stroke-width="1.6" />
    <FileArchive v-else-if="kind === 'archive'" :class="ico" class="text-ink-500" :stroke-width="1.6" />
    <FileText v-else-if="kind === 'pdf'" :class="ico" class="text-red-500" :stroke-width="1.6" />
    <FileText v-else-if="kind === 'text'" :class="ico" class="text-ink-500" :stroke-width="1.6" />
    <FileIco v-else :class="ico" class="text-ink-500" :stroke-width="1.6" />
  </span>
</template>
