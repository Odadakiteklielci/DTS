import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.karabuk.dts',
  appName: 'Dolmuş Takip Sistemi',
  webDir: 'dist',
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
      webClientId: '806706560228-ttbegh2prejavalpva821r7ncdibgd19.apps.googleusercontent.com',
    },
  },
};

export default config;
