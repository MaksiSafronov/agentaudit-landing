import { StatusBadge } from './shared'
export default { title: 'StatusBadge', component: StatusBadge }

export const Running = { args: { status: 'running' } }
export const Completed = { args: { status: 'completed' } }
export const Failed = { args: { status: 'failed' } }
