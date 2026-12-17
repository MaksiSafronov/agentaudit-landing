import { MemoryRouter } from 'react-router'
import type { Preview } from '@storybook/react-vite'
import '../src/workspace.css'

const preview: Preview = {
  decorators: [Story => <MemoryRouter><Story /></MemoryRouter>],
  parameters: { layout: 'padded' },
}
export default preview
