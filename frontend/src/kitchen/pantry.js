// 只读投影。作物与成品的增减、计时和亲密度均由服务端决定。
export const pantryOf = (island) => island?.kitchen ?? island?.farm?.kitchen ?? {}
export const ingredientsOf = (island) => pantryOf(island).ingredients ?? {}
export const taskOf = (island) => pantryOf(island).job
export const shiftOf = (island) => pantryOf(island).restaurant?.shift
export const isWorking = (island) => !!island?.cooking || !!taskOf(island)
export const onTable = (island) => !!island?.table || !!pantryOf(island).table
export const hasCarrot = (island) => ingredientsOf(island).carrot > 0
export const recipes = ['carrotSoup', 'tomatoSoup', 'pumpkinSoup']
export const bowlsOf = (island, recipe) => {
  const dishes = pantryOf(island).dishes || {}
  return recipe ? dishes[recipe] || 0 : recipes.reduce((sum, key) => sum + (dishes[key] || 0), 0)
}

export function hasIngredients(island, recipe) {
  const required = island?.rules?.recipes?.[recipe]?.ingredients
  if (!required) return recipe === 'carrotSoup' && hasCarrot(island)
  const stock = ingredientsOf(island)
  return Object.entries(required).every(([key, amount]) => stock[key] >= amount)
}
export function defaultRecipe(island) {
  const pantry = pantryOf(island)
  if (pantry.job) return pantry.job.recipe
  if (pantry.lastRecipe && bowlsOf(island, pantry.lastRecipe)) return pantry.lastRecipe
  return (
    recipes.find((id) => bowlsOf(island, id)) ||
    recipes.find((id) => hasIngredients(island, id)) ||
    recipes[0]
  )
}
