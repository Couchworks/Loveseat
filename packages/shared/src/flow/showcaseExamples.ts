export const previewShowcaseExample = {
  preview: 'https://loveseat-web-1--web.preview.example.com/',
  checks: [
    {
      title: 'The settings page offers dark mode',
      steps: ['Open /settings', 'Switch Theme to Dark'],
      expected: 'The page turns dark at once.',
      screenshot: 'https://artifacts.example.com/runs/12/dark-mode.png',
      video: null,
      result: 'pass',
      note: '',
    },
  ],
}

export const capturesShowcaseExample = {
  preview: null,
  checks: [
    {
      title: 'The pause menu offers dark mode',
      steps: ['Start the game', 'Press Esc', 'Switch Theme to Dark'],
      expected: 'The menu turns dark at once.',
      screenshot: 'https://artifacts.example.com/runs/12/dark-mode.png',
      video: 'https://artifacts.example.com/runs/12/dark-mode.mp4',
      result: 'pass',
      note: '',
    },
    {
      title: 'The choice is kept after a restart',
      steps: ['Switch Theme to Dark', 'Quit and start the game again'],
      expected: 'The menu is still dark.',
      screenshot: null,
      video: null,
      result: 'not_checked',
      note: 'The capture command starts the game once, so no capture shows a restart.',
    },
  ],
}
