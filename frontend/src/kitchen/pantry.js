// 只读投影。作物与成品的增减、计时和亲密度均由服务端决定。
export const pantryOf = (island) => island?.kitchen ?? island?.farm?.kitchen ?? {}
export const ingredientsOf = (island) => pantryOf(island).ingredients ?? {}
export const taskOf = (island) => pantryOf(island).job
export const isWorking = (island) => !!island?.cooking || !!taskOf(island)
export const bowlsOf = (island) => pantryOf(island).dishes?.carrotSoup || 0
export const onTable = (island) => !!island?.table || !!pantryOf(island).table
export const hasCarrot = (island) => ingredientsOf(island).carrot > 0
