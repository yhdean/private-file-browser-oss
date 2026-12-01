<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { Pencil, FolderPlus, FilePlus } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'

const props = defineProps<{
  title: string
  label: string
  initial?: string
  icon?: 'rename' | 'folder' | 'file'
  submit: (name: string) => Promise<void>
}>()
const emit = defineEmits<{ close: [] }>()

const name = ref(props.initial ?? '')
const error = ref('')
const busy = ref(false)
const input = ref<HTMLInputElement>()

onMounted(async () => {
  await nextTick()
  input.value?.focus()
  // 选中扩展名之前的部分
  const dot = name.value.lastIndexOf('.')
  input.value?.setSelectionRange(0, dot > 0 ? dot : name.value.length)
})

async function onSubmit() {
  const v = name.value.trim()
  if (!v) { error.value = '请输入名称'; return }
  busy.value = true
  error.value = ''
  try {
    await props.submit(v)
    emit('close')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <BaseModal :title="title" width="max-w-[380px]" body-class="px-6 pb-5" @close="emit('close')">
    <template #icon>
      <FolderPlus v-if="icon === 'folder'" class="h-[18px] w-[18px] text-ink-900" />
      <FilePlus v-else-if="icon === 'file'" class="h-[18px] w-[18px] text-ink-900" />
      <Pencil v-else class="h-[18px] w-[18px] text-ink-900" />
    </template>
    <form @submit.prevent="onSubmit">
      <label class="mb-2 block text-[13px] font-semibold text-ink-900" for="name-dialog-input">{{ label }}</label>
      <input
        id="name-dialog-input"
        ref="input"
        v-model="name"
        class="input"
        :class="error ? '!border-red-400 focus:!ring-red-100' : ''"
        maxlength="255"
        autocomplete="off"
        spellcheck="false"
        @input="error = ''"
      />
      <p v-if="error" class="mt-1.5 flex items-center gap-1 text-xs text-red-500">
        <span class="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">!</span>
        {{ error }}
      </p>
      <div class="mt-5 flex justify-end gap-3">
        <button type="button" class="btn-outline btn-sm min-w-[76px]" @click="emit('close')">取消</button>
        <button type="submit" class="btn-primary btn-sm min-w-[76px]" :disabled="busy">{{ busy ? '处理中…' : '确定' }}</button>
      </div>
    </form>
  </BaseModal>
</template>
