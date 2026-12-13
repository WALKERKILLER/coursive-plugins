export function activate(coursive) {
  coursive.action('quote', async ({ selection, title }) => ({
    notification: { text: (selection?.quote ?? title ?? '').slice(0, 400) },
  }));
}

export default function extension() {}
