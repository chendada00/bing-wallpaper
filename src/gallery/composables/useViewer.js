import { reactive } from 'vue'

const state = reactive({
  open: false,
  items: [],
  startIndex: 0
})

export function useViewer() {
  function open(items, index = 0) {
    if (!items?.length) return
    state.items = items
    state.startIndex = index
    state.open = true
  }

  function close() {
    state.open = false
  }

  return { state, open, close }
}
