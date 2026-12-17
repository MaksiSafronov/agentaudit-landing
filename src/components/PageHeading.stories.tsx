import { PageHeading } from './shared'
export default { title: 'PageHeading', component: PageHeading }

export const Default = { args: { title: 'Новая проверка', description: 'Выберите сценарий.' } }
export const Action = { args: {
  title: 'История прогонов', description: 'Найдите нужную проверку.',
  action: <button className="button primary">Новая проверка</button>,
} }
