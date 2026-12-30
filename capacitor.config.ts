import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'bo.nutrifoto.app',
  appName: 'NutriFoto',
  webDir: 'dist/client',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0F7B52',
    },
  },
};

export default config;
