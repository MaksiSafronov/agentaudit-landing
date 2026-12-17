import { EmptyState } from './shared'
export default { title: 'EmptyState', component: EmptyState }

export const Initial = { args: { title: 'История пока пуста', description: 'Запустите первую проверку.' } }
export const Filtered = { args: {
  title: 'Прогоны не найдены', description: 'Измените запрос или сбросьте фильтры.',
  action: <button className="button secondary">Сбросить фильтры</button>,
} }
