// The phone and tablet apps (App Store and Google Play): the web version (npm run build:web → out/web) inside a
// native shell. `npm run app:sync` copies a fresh web build into android/ and ios/.
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.aawoodworking.studio',
  appName: 'A&A Woodworking',
  webDir: 'out/web',
  backgroundColor: '#fafaf9',
  android: { allowMixedContent: false }
}

export default config
